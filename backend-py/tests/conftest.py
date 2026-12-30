"""Base dos testes: PostgreSQL de verdade, a aplicação inteira em memória e nenhum acesso à rede.

Sem RAMO_TESTE_DB_URL, sobe um PostgreSQL descartável na porta 5442.
"""

import os
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from uuid import UUID

import httpx
import pytest
from banco_local import postgres

from ramo import app, billing, db, mail, tokens
from ramo.config import Config
from ramo.core import Core
from ramo.plans import Cycle, Plan

SENHA = "senhaforte123"
SEGREDO = "test-secret-please-change-me-32-bytes-minimum!"


@pytest.fixture(scope="session")
def url_do_banco():
    if url := os.environ.get("RAMO_TESTE_DB_URL"):
        yield url
        return
    with postgres(5442) as url:
        yield url


@pytest.fixture(scope="session")
async def pool(url_do_banco):
    pool = await db.connect(url_do_banco, "ramo", "ramo", max_size=20)
    await db.migrate(pool)
    yield pool
    await pool.close()


@pytest.fixture
def cfg(tmp_path) -> Config:
    return Config(
        jwt_secret=SEGREDO,
        analytics_salt="test-analytics-salt",
        mp_webhook_secret="segredo-de-teste",
        uploads_dir=str(tmp_path),
        guardian_enabled=False,
        seed=False,
        support_email="suporte@exemplo.com",
        oncall_emails=["plantao@exemplo.com"],
        legal_name="Empresa Teste Ltda",
        legal_id="CNPJ 00.000.000/0001-00",
    )


@pytest.fixture
async def core(cfg, pool, monkeypatch):
    """Banco limpo, limites zerados e e-mails guardados em `core.mails`."""
    await pool.execute(
        "TRUNCATE app_user, account_group, subscription, report, moderation_log, blocked_image, blocked_slug CASCADE"
    )
    monkeypatch.setattr(tokens, "BCRYPT_COST", 4)
    core = Core(cfg, pool)
    core.mails = []

    async def guardar(_, mensagem):
        core.mails.append(mensagem)

    monkeypatch.setattr(mail, "_enviar", guardar)
    yield core
    await core.close()


class Api:
    """Um navegador conversando com a API. `ip` muda o endereço do visitante."""

    def __init__(self, core, token: str | None = None, ip: str = "203.0.113.7"):
        self.core, self.token = core, token
        transporte = httpx.ASGITransport(app.build(core), raise_app_exceptions=False, client=(ip, 1234))
        self.http = httpx.AsyncClient(transport=transporte, base_url="http://test")

    def de(self, ip: str) -> "Api":
        return Api(self.core, self.token, ip)

    async def __call__(self, metodo, caminho, corpo=None, *, espera: int | None = None, **kw):
        cabecalhos = kw.pop("headers", {})
        if self.token:
            cabecalhos.setdefault("Authorization", f"Bearer {self.token}")
        if corpo is not None:
            kw["json"] = corpo
        self.http.cookies.clear()
        r = await self.http.request(metodo, caminho, headers=cabecalhos, **kw)
        if espera is not None:
            assert r.status_code == espera, f"{metodo} {caminho}: {r.status_code} {r.text[:400]}"
        return r

    async def remendar(self, corpo, espera=200) -> dict:
        return (await self("PATCH", "/api/v1/my/page", corpo, espera=espera)).json()

    async def publica(self, slug: str, espera=200) -> dict:
        return (await Api(self.core)("GET", f"/api/v1/public/pages/{slug}", espera=espera)).json()

    async def grupo(self, **corpo) -> str:
        return (await self("POST", "/api/v1/my/groups", corpo, espera=201)).json()["id"]

    async def link(self, grupo: str, espera=201, **corpo) -> dict:
        corpo = {"groupId": grupo, "title": "Loja", **corpo}
        if corpo.get("kind", "link") == "link":
            corpo.setdefault("url", "https://exemplo.com.br/loja")
        return (await self("POST", "/api/v1/my/links", corpo, espera=espera)).json()


@pytest.fixture
def visitante(core) -> Api:
    return Api(core)


@pytest.fixture
def criar_conta(core):
    """Cadastra e entra. Devolve a API já com o token, mais `slug`, `email` e `id`."""

    async def criar(slug="contateste", nome="Conta Teste", publicada=False, plano: Plan | None = None) -> Api:
        email = f"{slug}@exemplo.com"
        api = Api(core)
        dados = {"email": email, "password": SENHA, "slug": slug, "displayName": nome}
        criada = await api("POST", "/api/v1/auth/register", dados, espera=201)
        api.token = await entrar(api, email)
        api.slug, api.email, api.id = slug, email, UUID(criada.json()["id"])
        if publicada:
            await api.remendar({"published": True})
        if plano:
            await dar_plano(core, api.id, plano)
        return api

    return criar


@pytest.fixture
async def dono(criar_conta) -> Api:
    return await criar_conta(publicada=True)


async def entrar(api: Api, email: str, senha: str = SENHA) -> str | None:
    r = await Api(api.core)("POST", "/api/v1/auth/login", {"email": email, "password": senha})
    return r.json()["accessToken"] if r.status_code == 200 else None


async def dar_plano(core, user_id: UUID, plano: Plan, ciclo=Cycle.ANUAL) -> SimpleNamespace:
    """Compra o plano pelo caminho normal, com o provedor simulado."""
    s = await abrir_checkout(core, user_id, plano, ciclo)
    pagamento = core.gateway.pay(s, "approved", agora())
    await billing.on_notification(core, "payment", pagamento.id)
    return await assinatura(core, s.id)


async def abrir_checkout(core, user_id: UUID, plano: Plan, ciclo: Cycle):
    url = await billing.checkout(core, user_id, plano, ciclo, "pagador@exemplo.com")
    return await assinatura(core, UUID(url.split("=")[1]))


async def assinatura(core, s_id: UUID):
    return billing.Subscription(await core.pool.fetchrow("SELECT * FROM subscription WHERE id = $1", s_id))


def agora() -> datetime:
    return datetime.now(UTC)


def dias_ate(fim: datetime) -> int:
    return (fim - agora()) // timedelta(days=1)
