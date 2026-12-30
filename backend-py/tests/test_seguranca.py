"""A portaria: cabeçalhos, CORS, limites, IP do visitante e o formato dos erros."""

import pytest
from conftest import Api
from starlette.datastructures import Headers

from ramo.ratelimit import Limiter, RateLimits
from ramo.security import client_ip

PAGINA = "/api/v1/public/pages/nada"


async def test_cabecalhos_de_seguranca(visitante):
    r = await visitante("GET", PAGINA, espera=404)
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert "default-src 'none'" in r.headers["content-security-policy"]
    assert r.headers["referrer-policy"] == "no-referrer"
    assert "strict-transport-security" not in r.headers  # só em HTTPS


async def test_resposta_de_autenticacao_nao_fica_em_cache(visitante):
    r = await visitante("POST", "/api/v1/auth/login", {"email": "a@a.com", "password": "x"}, espera=401)
    assert "no-store" in r.headers["cache-control"]


async def test_erro_inesperado_nao_vaza_detalhe_e_mantem_os_cabecalhos(core, visitante, monkeypatch):
    async def quebra(*_, **__):
        raise RuntimeError("senha do banco: 123")

    monkeypatch.setattr("ramo.public.published_page", quebra)
    r = await visitante("GET", PAGINA, espera=500)
    assert "senha do banco" not in r.text and r.json()["detail"].startswith("Algo deu errado")
    assert r.headers["x-content-type-options"] == "nosniff"


async def test_problem_details_em_portugues_e_utf8(visitante):
    r = await visitante("GET", "/api/v1/my/page", espera=401)
    assert r.headers["content-type"] == "application/problem+json"
    assert r.json() == {
        "type": "about:blank",
        "title": "Não autorizado",
        "status": 401,
        "detail": "Credenciais ausentes ou inválidas.",
        "instance": "/api/v1/my/page",
    }


@pytest.mark.parametrize("rota", ["//my/page", "/my/page;a=1", "/public/pages/a%2Fb", "/public/pages/%2e%2e/x"])
async def test_caminho_ambiguo_e_recusado(visitante, rota):
    await visitante("GET", "/api/v1" + rota, espera=400)


@pytest.mark.parametrize("rota", ["/", "/actuator", "/actuator/env", "/docs", "/openapi.json", "/api/v1/nada"])
async def test_o_que_nao_e_publico_exige_login(visitante, rota):
    await visitante("GET", rota, espera=401)


async def test_saude(visitante):
    assert (await visitante("GET", "/actuator/health/readiness", espera=200)).json() == {"status": "UP"}
    assert (await visitante("GET", "/actuator/health", espera=200)).json()["status"] == "UP"


# ---- CORS ----


async def test_cors_so_para_as_origens_configuradas(core, visitante):
    boa = await visitante("GET", PAGINA, headers={"Origin": "http://localhost:5173"}, espera=404)
    assert boa.headers["access-control-allow-origin"] == "http://localhost:5173"
    for ruim in ("https://mau.exemplo", "null", "http://localhost:5173.mau.exemplo"):
        r = await visitante("GET", PAGINA, headers={"Origin": ruim}, espera=403)
        assert "access-control-allow-origin" not in r.headers


async def test_dominio_de_cliente_chama_a_api_pela_propria_origem(core):
    core.cfg.behind_private_proxy = True
    api = Api(core, ip="172.18.0.2")
    cabecalhos = {"Host": "links.loja.com.br", "Origin": "https://links.loja.com.br", "X-Forwarded-Proto": "https"}
    r = await api("GET", PAGINA, headers=cabecalhos, espera=404)
    assert "strict-transport-security" in r.headers


# ---- IP do visitante ----


@pytest.mark.parametrize(
    ("peer", "cabecalhos", "confia", "proxies", "esperado"),
    [
        # O proxy anexa o IP real à direita; o que está à esquerda pode ter sido forjado.
        ("10.0.0.2", {"x-forwarded-for": "66.66.66.66, 203.0.113.9, 10.0.0.2"}, True, ["10.0.0.2"], "203.0.113.9"),
        ("10.0.0.2", {"x-forwarded-for": "66.66.66.66, 203.0.113.9"}, True, [], "10.0.0.2"),
        ("10.0.0.2", {"x-forwarded-for": "203.0.113.9"}, False, ["10.0.0.2"], "10.0.0.2"),
        ("10.0.0.2", {"x-forwarded-for": "10.0.0.1, 10.0.0.2"}, True, ["10.0.0.1", "10.0.0.2"], "10.0.0.2"),
        ("1.2.3.4", {"x-real-ip": "9.9.9.9"}, True, ["10.0.0.2"], "1.2.3.4"),
        ("10.0.0.2", {"x-real-ip": "203.0.113.5"}, True, ["10.0.0.2"], "203.0.113.5"),
    ],
)
def test_ip_do_visitante(cfg, peer, cabecalhos, confia, proxies, esperado):
    cfg.trust_forwarded_headers, cfg.trusted_proxies = confia, proxies
    assert client_ip(peer, Headers(cabecalhos), cfg) == esperado


def test_ip_atras_do_caddy(cfg):
    cfg.behind_private_proxy = True
    forjado = Headers({"x-forwarded-for": "66.66.66.66, 203.0.113.9"})
    assert client_ip("172.18.0.2", forjado, cfg) == "203.0.113.9"
    assert client_ip("203.0.113.50", forjado, cfg) == "203.0.113.50"  # conexão direta: cabeçalho ignorado


# ---- Limites ----


def test_limite_repoe_aos_poucos_e_e_por_chave():
    agora = [0.0]
    limite = Limiter(10, clock=lambda: agora[0])
    assert [limite.allow("a") for _ in range(11)] == [True] * 10 + [False]
    assert limite.allow("b")
    agora[0] = 6
    assert limite.allow("a") and not limite.allow("a")


def test_limite_nao_cresce_sem_fim():
    agora = [0.0]
    limite = Limiter(10, max_keys=100, clock=lambda: agora[0])
    for i in range(500):
        limite.allow(str(i))
    assert limite.keys == 100
    agora[0] = 10_000
    limite.allow("novo")
    assert limite.keys == 1


@pytest.mark.parametrize(
    ("metodo", "rota", "por_minuto"),
    [
        ("POST", "/api/v1/auth/login", 10),
        ("POST", "/api/v1/auth/register", 10),
        ("POST", "/api/v1/auth/forgot", 10),
        ("POST", "/api/v1/auth/refresh", 60),
        ("POST", f"{PAGINA}/contacts", 5),
        ("POST", f"{PAGINA}/links/x/unlock", 5),
        ("POST", f"{PAGINA}/views", 60),
        ("POST", f"{PAGINA}/links/x/clicks", 60),
        ("GET", PAGINA, 120),
    ],
)
async def test_cada_rota_publica_tem_limite_por_ip(core, visitante, metodo, rota, por_minuto):
    """Pela API inteira, desde a primeira chave: a portaria precisa mesmo consultar o limite."""
    limite = core.limits.for_visitor(metodo, rota)
    assert limite.capacity == por_minuto
    limite.clock = lambda: 0.0  # relógio parado: nenhuma ficha volta durante o teste
    for _ in range(por_minuto):
        assert (await visitante(metodo, rota)).status_code != 429
    r = await visitante(metodo, rota, espera=429)
    assert r.json()["title"] == "Muitas requisições"
    assert (await visitante.de("203.0.113.99")(metodo, rota)).status_code != 429


async def test_escrita_no_painel_tem_limite_por_conta(core, dono):
    core.limits.user_write.clock = lambda: 0.0
    core.limits.user_write._baldes.clear()
    for _ in range(120):
        await dono("PATCH", "/api/v1/my/page", {}, espera=200)
    await dono.de("198.51.100.1")("PATCH", "/api/v1/my/page", {}, espera=429)
    await dono("GET", "/api/v1/my/page", espera=200)


def test_caddy_nao_e_limitado_ao_perguntar_do_certificado():
    assert RateLimits().for_visitor("GET", "/api/v1/public/tls-check") is None
