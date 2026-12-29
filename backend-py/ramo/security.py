"""A portaria: tudo que toda requisição atravessa antes de chegar a uma rota.

Ordem: cabeçalhos de segurança, CORS, limite por IP, token, limite por conta, autorização.
"""

import ipaddress
import re

from starlette.datastructures import Headers, MutableHeaders
from starlette.requests import Request
from starlette.responses import Response

from . import tokens
from .config import Config
from .errors import malformed, problem, too_many_requests, unauthorized

_FIXOS = {
    "vary": "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
    "x-content-type-options": "nosniff",
    "x-xss-protection": "0",
    "x-frame-options": "DENY",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    "referrer-policy": "no-referrer",
    "permissions-policy": "camera=(), microphone=(), geolocation=()",
}
_SEM_CACHE = {
    "cache-control": "no-cache, no-store, max-age=0, must-revalidate",
    "pragma": "no-cache",
    "expires": "0",
}
_METODOS = "GET,POST,PUT,PATCH,DELETE,OPTIONS"
_CABECALHOS_ACEITOS = ("authorization", "content-type")
_BEARER = re.compile(r"Bearer ([A-Za-z0-9\-._~+/]+=*) *", re.IGNORECASE)
# Caminhos ambíguos: proxy e aplicação poderiam entender rotas diferentes.
_CAMINHO_SUSPEITO = re.compile(rb"//|;|\\|%2f|%5c|%25|%00|%0a|%0d|%3b|/\.{1,2}(?:/|$)|/%2e", re.IGNORECASE)


_REDES_PRIVADAS = [
    ipaddress.ip_network(rede)
    for rede in """10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 127.0.0.0/8 169.254.0.0/16 100.64.0.0/10
                   ::1/128 fe80::/10 fc00::/7""".split()
]


def _privado(ip: str) -> bool:
    try:
        endereco = ipaddress.ip_address(ip)
    except ValueError:
        return False
    return any(endereco in rede for rede in _REDES_PRIVADAS)


def client_ip(peer: str, headers: Headers, cfg: Config) -> str:
    """IP do visitante. Cabeçalho de encaminhamento só vale se a conexão veio de um proxy confiável."""
    if cfg.trust_forwarded_headers and peer in cfg.trusted_proxies:
        confiavel = cfg.trusted_proxies.__contains__
    elif cfg.behind_private_proxy and _privado(peer):
        confiavel = _privado
    else:
        return peer
    saltos = [s.strip() for linha in headers.getlist("x-forwarded-for") for s in linha.split(",") if s.strip()]
    # Da direita para a esquerda: só o que os nossos proxies anotaram é confiável.
    for salto in reversed(saltos):
        if not confiavel(salto):
            return salto
    if cfg.trust_forwarded_headers:
        return (headers.get("x-real-ip") or "").strip() or peer
    return saltos[0] if saltos else peer


def is_public(method: str, path: str) -> bool:
    if method == "OPTIONS" or path.startswith(("/api/v1/auth/", "/api/v1/public/")):
        return True
    return method == "GET" and (path == "/actuator/health" or path.startswith(("/actuator/health/", "/arquivos/")))


def _origem_recusada() -> Response:
    return Response("Invalid CORS request", 403)


class Gate:
    """Middleware ASGI. Deixa em `request.state` o IP do visitante e o `sub` do token."""

    def __init__(self, app, core):
        self.app, self.core = app, core
        self.origens = frozenset(core.cfg.cors_origins)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        headers = Headers(scope=scope)
        peer = (scope.get("client") or ("unknown",))[0]
        cfg = self.core.cfg
        seguro = scope["scheme"] == "https" or (
            cfg.behind_private_proxy
            and _privado(peer)
            and headers.get("x-forwarded-proto", "").split(",")[0].strip().lower() == "https"
        )
        origem = headers.get("origin")
        cors_ok = origem in self.origens

        async def enviar(message):
            if message["type"] == "http.response.start":
                saida = MutableHeaders(scope=message)
                for nome, valor in _FIXOS.items():
                    saida[nome] = valor
                if "cache-control" not in saida:
                    saida.update(_SEM_CACHE)
                if seguro:
                    saida["strict-transport-security"] = "max-age=31536000 ; includeSubDomains"
                if cors_ok:
                    saida["access-control-allow-origin"] = origem
                    saida["access-control-allow-credentials"] = "true"
                    saida["access-control-expose-headers"] = "Content-Disposition"
            await send(message)

        scope.setdefault("state", {})
        scope["state"]["ip"] = client_ip(peer, headers, cfg)
        esquema = "https" if seguro else "http"
        mesma_origem = origem in (None, f"{esquema}://{headers.get('host', '')}")
        barrado = self._barrar(scope, headers, mesma_origem, cors_ok)
        await (barrado or self.app)(scope, receive, enviar)

    def _barrar(self, scope, headers: Headers, mesma_origem: bool, cors_ok: bool) -> Response | None:
        """Resposta que encerra a requisição aqui mesmo, ou None para seguir."""
        method, path, limites = scope["method"], scope["path"], self.core.limits
        url = Request(scope).url.path

        if _CAMINHO_SUSPEITO.search(scope.get("raw_path") or path.encode()):
            return problem(malformed(), url)
        # Um domínio de cliente chama a API pela própria origem: não é CORS e não está na lista.
        if not mesma_origem:
            if not cors_ok:
                return _origem_recusada()
            if method == "OPTIONS" and "access-control-request-method" in headers:
                return self._preflight(headers)

        limite = limites.for_visitor(method, path)
        if limite is not None and not limite.allow(scope["state"]["ip"]):
            return problem(too_many_requests(), url)

        sub = None
        autorizacao = headers.get("authorization", "")
        if autorizacao[:6].lower() == "bearer":
            m = _BEARER.fullmatch(autorizacao)
            sub = tokens.read_access(self.core.cfg.jwt_secret, m[1]) if m else None
            if sub is None:
                # Token ruim é recusado até em rota pública: o painel precisa saber que ele venceu.
                return problem(unauthorized(), url)
            if sub in self.core.blocked:
                return problem(unauthorized("Esta conta está bloqueada."), url)
        scope["state"]["sub"] = sub

        if sub and method in ("POST", "PUT", "PATCH", "DELETE") and path.startswith(("/api/v1/my/", "/api/v1/admin/")):
            if not limites.user_write.allow(sub):
                return problem(too_many_requests(), url)
        if sub is None and not is_public(method, path):
            return problem(unauthorized(), url)
        return None

    @staticmethod
    def _preflight(headers: Headers) -> Response:
        if headers["access-control-request-method"] not in _METODOS.split(","):
            return _origem_recusada()
        pedidos = [h.strip() for h in headers.get("access-control-request-headers", "").split(",") if h.strip()]
        aceitos = [h for h in pedidos if h.lower() in _CABECALHOS_ACEITOS]
        if pedidos and not aceitos:
            return _origem_recusada()
        extras = {"access-control-allow-methods": _METODOS, "access-control-max-age": "3600"}
        if aceitos:
            extras["access-control-allow-headers"] = ", ".join(aceitos)
        return Response(status_code=200, headers=extras)
