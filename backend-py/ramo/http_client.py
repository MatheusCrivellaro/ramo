"""Cliente HTTP mínimo e assíncrono, usado pelo guardião e pelo Mercado Pago.

Nunca segue redirecionamento. Com `ip`, conecta exatamente naquele endereço (o nome do site continua
valendo no Host e no certificado): é o que impede um DNS malicioso de trocar o destino depois da checagem.
"""

import asyncio
import ssl
from dataclasses import dataclass, field
from urllib.parse import quote, urlsplit

import h11

_tls: ssl.SSLContext | None = None


def _contexto_tls() -> ssl.SSLContext:
    global _tls
    if _tls is None:
        _tls = ssl.create_default_context()
    return _tls


@dataclass
class HttpResponse:
    status: int
    body: bytes = b""
    headers: dict[str, str] = field(default_factory=dict)


async def request(
    method: str,
    url: str,
    *,
    headers: dict[str, str] | None = None,
    body: bytes | None = None,
    ip: str | None = None,
    timeout: float = 12,
    connect_timeout: float = 5,
    read_body: bool = True,
    max_body: int = 2 * 1024 * 1024,
) -> HttpResponse:
    """Faz uma requisição. Erros de rede chegam como OSError, TimeoutError ou h11.ProtocolError."""
    partes = urlsplit(url)
    https = partes.scheme.lower() == "https"
    host = partes.hostname or ""
    porta = partes.port or (443 if https else 80)
    async with asyncio.timeout(connect_timeout):
        leitor, escritor = await asyncio.open_connection(
            ip or host, porta, ssl=_contexto_tls() if https else None, server_hostname=host if https else None
        )
    try:
        async with asyncio.timeout(timeout):
            alvo = quote(partes.path or "/", safe="/%:@&=+$,;!~*'()")
            if partes.query:
                alvo += "?" + quote(partes.query, safe="/%:@&=+$,;!~*'()?[]")
            endereco = f"[{host}]" if ":" in host else host
            cabecalhos = [
                ("Host", endereco if partes.port is None else f"{endereco}:{porta}"),
                ("Connection", "close"),
                *(headers or {}).items(),
            ]
            if body is not None:
                cabecalhos.append(("Content-Length", str(len(body))))
            con = h11.Connection(h11.CLIENT)
            escritor.write(con.send(h11.Request(method=method, target=alvo, headers=cabecalhos)))
            if body:
                escritor.write(con.send(h11.Data(data=body)))
            escritor.write(con.send(h11.EndOfMessage()))
            await escritor.drain()
            return await _responder(con, leitor, read_body, max_body)
    finally:
        # abort: sem esperar o outro lado se despedir (e sem baixar o resto de um arquivo grande).
        escritor.transport.abort()


async def _responder(con: h11.Connection, leitor, read_body: bool, max_body: int) -> HttpResponse:
    resposta, partes, total = None, [], 0
    while True:
        evento = con.next_event()
        if evento is h11.NEED_DATA:
            con.receive_data(await leitor.read(65536))
        elif isinstance(evento, h11.Response):
            resposta = HttpResponse(
                evento.status_code, headers={k.decode().lower(): v.decode("latin-1") for k, v in evento.headers}
            )
            if not read_body:
                return resposta
        elif isinstance(evento, h11.Data):
            total += len(evento.data)
            if total > max_body:
                raise OSError("resposta grande demais")
            partes.append(bytes(evento.data))
        elif isinstance(evento, h11.EndOfMessage):
            resposta.body = b"".join(partes)
            return resposta
        elif isinstance(evento, h11.ConnectionClosed):
            raise OSError("conexão encerrada sem resposta")
