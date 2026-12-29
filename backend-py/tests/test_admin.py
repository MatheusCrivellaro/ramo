"""Painel de admin: quem entra, o que faz nas contas dos outros, bloqueio, planos cedidos, números e grupos."""

import io
import json
import re
from datetime import timedelta
from pathlib import Path

import pytest
from conftest import SENHA, Api, abrir_checkout, agora, dar_plano, entrar
from PIL import Image

from ramo import admin_auth, administracao, alerts, app, auth, billing, moderation, plans
from ramo.errors import bad_gateway
from ramo.plans import Cycle, Plan

ADMIN = "/api/v1/admin"


class Admin(Api):
    """Uma conta de admin, com o cookie da sessão dela."""

    cookie = None

    async def __call__(self, metodo, caminho, corpo=None, *, espera=None, **kw):
        if self.cookie:
            kw.setdefault("headers", {})["Cookie"] = f"{admin_auth.COOKIE}={self.cookie}"
        return await super().__call__(metodo, ADMIN + caminho, corpo, espera=espera, **kw)

    async def codigo(self) -> str:
        await self("POST", "/session/code", espera=200)
        await self.core.drain()
        ultima = next(m for m in reversed(self.core.mails) if m.button_path == "/admin/entrar")
        return dict(ultima.blocks)["destaque"][1]

    async def abrir(self, codigo: str | None = None) -> "Admin":
        r = await self("POST", "/session", {"code": codigo or await self.codigo()}, espera=204)
        self.cookie = re.search(rf"{admin_auth.COOKIE}=([^;]+)", r.headers["set-cookie"])[1]
        return self

    async def ficha(self, api) -> dict:
        return (await self("GET", f"/accounts/{api.id}", espera=200)).json()

    async def contas(self, **filtros) -> set[str]:
        r = await self("GET", "/accounts", params=filtros, espera=200)
        return {c["slug"] for c in r.json()["accounts"]}

    async def ceder(self, *apis, plano="PRO", espera=200, **corpo) -> dict:
        corpo = {"accounts": [str(a.id) for a in apis], "plan": plano, **corpo}
        return (await self("POST", "/grants", corpo, espera=espera)).json()


@pytest.fixture
def novo_admin(core, criar_conta):
    async def criar(slug="chefe", sessao=True) -> Admin:
        conta = await criar_conta(slug)
        await administracao.executar(core, ["liberar", conta.email])
        admin = Admin(core, conta.token)
        admin.id, admin.email, admin.slug = conta.id, conta.email, slug
        return await admin.abrir() if sessao else admin

    return criar


@pytest.fixture
async def admin(novo_admin) -> Admin:
    return await novo_admin()


async def _atrasar(core, tabela: str, coluna: str, **delta):
    await core.pool.execute(f"UPDATE {tabela} SET {coluna} = {coluna} - $1::interval", timedelta(**delta))


# ---- Quem entra ----


def _rotas_de_admin(core):
    exemplo = "00000000-0000-0000-0000-000000000000"
    for rota in app.routes(core.cfg):
        if rota.path.startswith(ADMIN):
            yield next(iter(rota.methods - {"HEAD"})), re.sub(r"\{\w+\}", exemplo, rota.path)[len(ADMIN) :], rota


async def test_nenhuma_rota_de_admin_escapa_da_guarda(core, dono, novo_admin):
    sem_codigo = await novo_admin(sessao=False)
    core.limits.user_write.capacity = 10_000
    comum, rotas = Admin(core, dono.token), list(_rotas_de_admin(core))
    assert len(rotas) > 40
    for metodo, caminho, rota in rotas:
        assert getattr(rota.endpoint, "admin_guard", False), rota.path
        await Admin(core)(metodo, caminho, espera=401)
        r = await comum(metodo, caminho, espera=404)
        assert r.json()["detail"] == "Endereço não encontrado."  # igual a uma rota que não existe
        if caminho not in ("/session/code", "/session") or metodo in ("GET", "DELETE"):
            assert (await sem_codigo(metodo, caminho, espera=403)).json()["codigo"] is True


async def test_so_o_dono_do_token_usa_a_propria_sessao(core, admin, novo_admin):
    outro = await novo_admin("outrochefe", sessao=False)
    outro.cookie = admin.cookie
    await outro("GET", "/session", espera=403)
    assert (await admin("GET", "/session", espera=200)).json()["email"] == admin.email


async def test_me_diz_quem_e_admin(admin, dono):
    assert (await dono("GET", "/api/v1/me")).json()["admin"] is False
    assert (await Api(admin.core, admin.token)("GET", "/api/v1/me")).json()["admin"] is True


async def test_codigo_vale_uma_vez_e_por_pouco_tempo(core, novo_admin):
    admin = await novo_admin(sessao=False)
    codigo = await admin.codigo()
    guardado = await core.pool.fetchrow("SELECT * FROM admin_code")
    assert codigo not in guardado["code_hash"]
    assert (await admin("POST", "/session/code", espera=200)).json() == {"sent": False}  # menos de um minuto
    r = await admin("POST", "/session", {"code": f" {codigo[:3]} {codigo[3:]} "}, espera=204)
    for parte in ("HttpOnly", "SameSite=Strict", "Path=/api/v1/admin"):
        assert parte in r.headers["set-cookie"]
    await admin("POST", "/session", {"code": codigo}, espera=400)

    await _atrasar(core, "admin_code", "created_at", minutes=2)
    codigo = await admin.codigo()
    await _atrasar(core, "admin_code", "expires_at", minutes=11)
    await admin("POST", "/session", {"code": codigo}, espera=400)


async def test_errar_o_codigo_cinco_vezes_o_invalida_e_vinte_trava(core, novo_admin):
    admin = await novo_admin(sessao=False)
    for rodada in range(4):
        codigo = await admin.codigo()
        errado = "000000" if codigo != "000000" else "111111"
        for _ in range(5):
            await admin("POST", "/session", {"code": errado}, espera=400)
        await admin("POST", "/session", {"code": codigo}, espera=400)
        await _atrasar(core, "admin_code", "created_at", minutes=2)
        assert await core.pool.fetchval("SELECT failures FROM admin_code") == 5 * (rodada + 1)
    assert "servidor" in (await admin("POST", "/session/code", espera=400)).json()["detail"]
    await administracao.executar(core, ["liberar", admin.email])
    await admin.abrir()


async def test_sessao_de_admin_acaba(core, novo_admin):
    async def aberta(slug):
        a = await novo_admin(slug)
        await a("GET", "/session", espera=200)
        return a

    trocou, saiu, perdeu, venceu = [await aberta(f"chefe{i}") for i in range(4)]
    dados = {"currentPassword": SENHA, "newPassword": "outrasenha123"}
    await Api(core, trocou.token)("POST", "/api/v1/my/account/password", dados, espera=204)
    await trocou("GET", "/session", espera=403)

    entrada = await Api(core)("POST", "/api/v1/auth/login", {"email": saiu.email, "password": SENHA}, espera=200)
    renovacao = entrada.headers["set-cookie"].split(";")[0]
    await Api(core)("POST", "/api/v1/auth/logout", headers={"Cookie": renovacao}, espera=204)
    await saiu("GET", "/session", espera=403)

    await administracao.executar(core, ["remover", perdeu.email])
    await perdeu("GET", "/session", espera=404)

    await core.pool.execute("UPDATE admin_session SET expires_at = $1 WHERE user_id = $2", agora(), venceu.id)
    await venceu("GET", "/session", espera=403)
    await venceu("POST", "/session/code", espera=200)


async def test_comando_do_servidor(core, dono):
    assert "é admin" in await administracao.executar(core, ["liberar", dono.email.upper()])
    assert dono.email in await administracao.executar(core, ["listar"])
    await administracao.executar(core, ["remover", dono.email])
    assert await administracao.executar(core, ["listar"]) == "Nenhum admin."
    with pytest.raises(Exception, match="Não há conta"):
        await administracao.executar(core, ["liberar", "ninguem@exemplo.com"])


# ---- Editar a conta de outra pessoa ----


async def test_edita_a_pagina_de_outro_e_so_a_dele(core, admin, dono, criar_conta):
    vizinha = await criar_conta("vizinha", publicada=True)
    minha = f"/accounts/{dono.id}/my"
    await admin("PATCH", f"{minha}/page", {"displayName": "Corrigido"}, espera=200)
    grupo = (await admin("POST", f"{minha}/groups", {"title": "Novo"}, espera=201)).json()["id"]
    item = {"groupId": grupo, "title": "Loja", "url": "https://exemplo.com.br"}
    link = (await admin("POST", f"{minha}/links", item, espera=201)).json()["id"]
    await admin("PATCH", f"{minha}/links/{link}", {"title": "Loja nova"}, espera=200)
    await admin("PUT", f"{minha}/account/slug", {"slug": "endereconovo"}, espera=200)
    foto = io.BytesIO()
    Image.new("RGB", (50, 50), "red").save(foto, "JPEG")
    await admin("POST", f"{minha}/uploads", files={"file": ("x.jpg", foto.getvalue(), "image/jpeg")}, espera=201)

    publica = await dono.publica("endereconovo")
    assert publica["displayName"] == "Corrigido" and publica["groups"][0]["links"][0]["title"] == "Loja nova"
    assert await core.pool.fetchval("SELECT count(*) FROM upload WHERE user_id = $1", dono.id) == 1
    for intacta in (vizinha, admin):
        nome = await core.pool.fetchval("SELECT display_name FROM page WHERE user_id = $1", intacta.id)
        assert nome == "Conta Teste"
    # O link é do dono: por outra conta, ele não existe.
    await admin("PATCH", f"/accounts/{vizinha.id}/my/links/{link}", {"title": "x"}, espera=404)


async def test_limites_do_plano_da_pessoa_valem_para_o_admin(admin, dono):
    dominio = f"/accounts/{dono.id}/my/domain"
    await admin("PUT", dominio, {"host": "loja.com.br"}, espera=402)
    await admin.ceder(dono, plano="NEGOCIOS")
    await admin("PUT", dominio, {"host": "loja.com.br"}, espera=200)


@pytest.mark.parametrize(
    "metodo,rota",
    [
        ("GET", "contacts"),
        ("GET", "contacts/export"),
        ("GET", "account/export"),
        ("POST", "account/password"),
        ("POST", "account/terms"),
        ("POST", "account/delete"),
        ("POST", "billing/checkout"),
        ("POST", "billing/gift"),
    ],
)
async def test_o_que_e_so_do_dono_nao_existe_para_o_admin(admin, dono, metodo, rota):
    await admin(metodo, f"/accounts/{dono.id}/my/{rota}", espera=404)


async def test_contatos_aparecem_so_em_quantidade(admin, dono, visitante):
    await dono.remendar({"contactCapture": {"enabled": True}})
    pessoa = {"name": "Maria Sigilosa", "email": "maria@exemplo.com", "consent": True}
    await visitante("POST", "/api/v1/public/pages/contateste/contacts", pessoa, espera=202)
    for caminho in (f"/accounts/{dono.id}", "/accounts", "/overview", "/log"):
        assert "aria" not in (await admin("GET", caminho, espera=200)).text.replace("diaria", "")
    assert (await admin.ficha(dono))["contacts"] == 1


async def test_troca_nome_e_email(core, admin, dono, criar_conta):
    await criar_conta("vizinha")
    ficha = f"/accounts/{dono.id}"
    await admin("PATCH", ficha, {"email": "vizinha@exemplo.com"}, espera=409)
    await admin("PATCH", ficha, {"email": "nada"}, espera=400)
    core.mails.clear()
    r = await admin("PATCH", ficha, {"email": "Novo@Exemplo.com", "displayName": "Outro Nome"}, espera=200)
    assert (r.json()["email"], r.json()["displayName"]) == ("novo@exemplo.com", "Outro Nome")
    await core.drain()
    assert {m.to for m in core.mails} == {dono.email, "novo@exemplo.com"}
    assert not await core.pool.fetchval(
        "SELECT count(*) FROM refresh_token WHERE user_id = $1 AND NOT revoked", dono.id
    )
    assert await entrar(dono, "novo@exemplo.com")


async def test_link_de_senha_vai_para_a_pessoa(core, admin, dono):
    core.mails.clear()
    r = await admin("POST", f"/accounts/{dono.id}/password-reset", espera=204)
    await core.drain()
    assert r.text == "" and core.mails[0].to == dono.email and core.mails[0].button_path.startswith("/redefinir#")


async def test_admin_nao_mexe_em_admin(core, admin, novo_admin):
    outro = await novo_admin("outrochefe")
    for alvo in (admin, outro):
        await admin("POST", f"/accounts/{alvo.id}/block", {"reason": "x"}, espera=409)
        await admin("POST", f"/accounts/{alvo.id}/delete", {"slug": alvo.slug, "why": "PEDIDO"}, espera=409)
        await admin("PATCH", f"/accounts/{alvo.id}", {"email": "roubo@exemplo.com"}, espera=409)


async def test_exclui_conta_com_confirmacao(core, admin, dono):
    await dar_plano(core, dono.id, Plan.PRO)
    await admin.ficha(dono)
    await admin("POST", f"/accounts/{dono.id}/delete", {"slug": "errado", "why": "PEDIDO"}, espera=400)
    await admin("POST", f"/accounts/{dono.id}/delete", {"slug": "contateste"}, espera=400)  # sem motivo
    core.mails.clear()
    await admin("POST", f"/accounts/{dono.id}/delete", {"slug": "contateste", "why": "PEDIDO"}, espera=204)
    await core.drain()
    assert "pedido da própria pessoa" in core.mails[-1].paragraphs[0]
    await admin("GET", f"/accounts/{dono.id}", espera=404)
    assert await core.pool.fetchval("SELECT status FROM payment") == "refunded"  # estava nos 7 dias
    registro = (await admin("GET", "/log")).json()["entries"]
    assert (registro[0]["action"], registro[0]["detail"]) == ("EXCLUIU UMA CONTA", "pedido da própria pessoa")
    assert all(e["account"] is None and e["detail"] is None for e in registro[1:])


async def test_exclusao_por_bloqueio_espera_30_dias(core, admin, dono):
    excluir = f"/accounts/{dono.id}/delete", {"slug": "contateste", "why": "BLOQUEIO"}
    await admin("POST", *excluir, espera=409)
    await _bloquear(admin, dono)
    await admin("POST", *excluir, espera=409)
    await _atrasar(core, "app_user", "blocked_at", days=31)
    await admin("POST", *excluir, espera=204)


async def test_equipe_nao_troca_a_chave_pix(core, admin, dono):
    pagina = f"/accounts/{dono.id}/my/page"
    chave = {"enabled": True, "keyType": "EMAIL", "key": "loja@exemplo.com", "merchantName": "Loja"}
    await dono.remendar({"pix": chave})
    for troca in ({"key": "golpe@exemplo.com"}, {"merchantName": "Outro"}, {"key": "", "enabled": False}):
        await admin("PATCH", pagina, {"pix": chave | troca}, espera=403)
    # O editor manda o bloco inteiro: igual ao que está lá, passa; ligar, desligar e valores também.
    r = await admin("PATCH", pagina, {"pix": chave | {"enabled": False, "suggestedAmounts": ["10.00"]}}, espera=200)
    assert r.json()["pix"]["key"] == "loja@exemplo.com" and r.json()["pix"]["enabled"] is False
    await dono.remendar({"pix": chave | {"key": "nova@exemplo.com"}})


async def test_dono_sabe_que_a_equipe_mexeu(core, admin, dono):
    pagina, avisos = f"/accounts/{dono.id}/my/page", lambda: [m for m in core.mails if "Mexemos" in m.title]
    await admin("GET", pagina, espera=200)
    await core.drain()
    assert not avisos()
    for nome in ("Um", "Dois"):
        await admin("PATCH", pagina, {"displayName": nome}, espera=200)
    await core.drain()
    assert [m.to for m in avisos()] == [dono.email]
    await _atrasar(core, "admin_log", "created_at", hours=13)
    await admin("PATCH", pagina, {"displayName": "Três"}, espera=200)
    await admin("PATCH", f"/accounts/{admin.id}/my/page", {"displayName": "Eu"}, espera=200)
    await core.drain()
    assert len(avisos()) == 2


async def test_copia_dos_dados_vai_so_para_a_pessoa(core, admin, dono, visitante):
    await dono.remendar({"contactCapture": {"enabled": True}})
    pessoa = {"name": "Maria Sigilosa", "email": "maria@exemplo.com", "consent": True}
    await visitante("POST", "/api/v1/public/pages/contateste/contacts", pessoa, espera=202)
    await _bloquear(admin, dono)
    core.mails.clear()
    r = await admin("POST", f"/accounts/{dono.id}/data-copy", espera=204)
    await core.drain()
    assert r.text == "" and [m.to for m in core.mails] == [dono.email]
    copia = json.loads(core.mails[0].attachment[1])
    assert copia["contatos"][0]["nome"] == "Maria Sigilosa" and copia["conta"]["email"] == dono.email
    assert copia["acessosDaEquipe"][-1]["acao"] == "ENVIOU CÓPIA DOS DADOS"


async def test_copia_nao_vai_para_email_que_a_equipe_acabou_de_trocar(core, admin, dono):
    await admin("PATCH", f"/accounts/{dono.id}", {"email": "trocado@exemplo.com"}, espera=200)
    await core.drain()
    core.mails.clear()
    await admin("POST", f"/accounts/{dono.id}/data-copy", espera=409)
    await core.drain()
    assert core.mails == []
    await _atrasar(core, "admin_log", "created_at", days=8)
    await admin("POST", f"/accounts/{dono.id}/data-copy", espera=204)


# ---- Bloqueio ----


async def _bloquear(admin, api, espera=200) -> dict:
    return (await admin("POST", f"/accounts/{api.id}/block", {"reason": "Golpe comprovado."}, espera=espera)).json()


async def test_bloqueio_vale_na_hora_e_desbloqueio_devolve(core, admin, dono, visitante):
    foto = io.BytesIO()
    Image.new("RGB", (50, 50), "blue").save(foto, "JPEG")
    arquivo = {"file": ("x.jpg", foto.getvalue(), "image/jpeg")}
    url = (await dono("POST", "/api/v1/my/uploads", files=arquivo, espera=201)).json()["url"]
    caminho = "/arquivos/" + url.rsplit("/", 1)[1]
    core.mails.clear()

    ficha = await _bloquear(admin, dono)
    assert ficha["status"] == "BLOQUEADA" and ficha["blockedReason"] == "Golpe comprovado."
    assert ficha["renewalPending"] is False
    await _bloquear(admin, dono, espera=409)
    await dono("GET", "/api/v1/me", espera=401)  # o token ainda estava na validade
    await visitante.publica("contateste", espera=404)
    await visitante("GET", "/api/v1/public/share/contateste", espera=404)
    await visitante("GET", caminho, espera=404)
    login = {"email": dono.email, "password": SENHA}
    r = await visitante("POST", "/api/v1/auth/login", login, espera=403)
    assert "bloqueada" in r.json()["detail"] and core.cfg.support_email in r.json()["detail"]
    r = await visitante("POST", "/api/v1/auth/login", login | {"password": "errada123"}, espera=401)
    assert r.json()["detail"] == "E-mail ou senha inválidos."
    await core.drain()
    assert "Golpe comprovado." in core.mails[0].paragraphs[0] and core.mails[0].to == dono.email

    await admin("POST", f"/accounts/{dono.id}/unblock", espera=200)
    assert await entrar(dono, dono.email)
    await visitante.publica("contateste")
    await visitante("GET", caminho, espera=200)
    await admin("POST", f"/accounts/{dono.id}/unblock", espera=409)


async def test_bloqueadas_continuam_barradas_depois_de_reiniciar(core, admin, dono, url_do_banco, cfg):
    await _bloquear(admin, dono)
    cfg.db_url = url_do_banco
    outro = await app.start(cfg)
    try:
        assert outro.blocked == {str(dono.id)}
    finally:
        await outro.close()
        await outro.pool.close()


async def test_bloqueio_e_suspensao_nao_se_desfazem_um_ao_outro(core, admin, dono, visitante):
    foto = io.BytesIO()
    Image.new("RGB", (50, 50), "green").save(foto, "JPEG")
    await dono("POST", "/api/v1/my/uploads", files={"file": ("x.jpg", foto.getvalue(), "image/jpeg")}, espera=201)
    no_ar = lambda: len(list(Path(core.cfg.uploads_dir).glob("*.jpg")))  # noqa: E731
    assert no_ar() == 1
    await moderation.suspend(core, "contateste", "Motivo.", "Bia")
    await _bloquear(admin, dono)
    await moderation.restore(core, "contateste", "Engano.", "Bia")
    assert no_ar() == 0
    await moderation.suspend(core, "contateste", "Motivo.", "Bia")
    await admin("POST", f"/accounts/{dono.id}/unblock", espera=200)
    assert no_ar() == 0
    await visitante.publica("contateste", espera=404)
    await moderation.restore(core, "contateste", "Engano.", "Bia")
    assert no_ar() == 1


async def test_bloqueio_para_a_cobranca_sem_devolver(core, admin, dono):
    s = await dar_plano(core, dono.id, Plan.PRO, Cycle.MENSAL)
    await _atrasar(core, "subscription", "activated_at", days=9)  # passou dos 7 dias
    aberto = await abrir_checkout(core, dono.id, Plan.NEGOCIOS, Cycle.MENSAL)
    await _bloquear(admin, dono)
    assert core.gateway.subscriptions[s.provider_ref] == "cancelled"
    assert core.gateway.subscriptions[aberto.provider_ref] == "cancelled"
    assert await core.pool.fetchval("SELECT status FROM payment") == "approved"
    ficha = (await admin("POST", f"/accounts/{dono.id}/unblock", espera=200)).json()
    assert ficha["plan"] == "PRO" and ficha["billing"]["subscription"]["renews"] is False


async def test_bloqueio_nos_7_dias_devolve_mesmo_com_o_provedor_fora(core, admin, dono, criar_conta, monkeypatch):
    await dar_plano(core, dono.id, Plan.PRO, Cycle.MENSAL)
    core.mails.clear()
    ficha = await _bloquear(admin, dono)
    assert ficha["plan"] == "GRATIS" and ficha["renewalPending"] is False
    assert await core.pool.fetchval("SELECT status FROM payment") == "refunded"
    await core.drain()
    assert any(rotulo == "Valor devolvido" for rotulo, _ in dict(core.mails[-1].blocks)["valores"])

    outra = await criar_conta("outra")
    s = await dar_plano(core, outra.id, Plan.PRO, Cycle.MENSAL)

    async def falha(_):
        raise bad_gateway("fora")

    with monkeypatch.context() as m:
        m.setattr(core.gateway, "cancel_recurring", falha)
        m.setattr(core.gateway, "refund", falha)
        ficha = await _bloquear(admin, outra)
    assert ficha["plan"] == "GRATIS" and ficha["renewalPending"] is True
    await billing.settle_pending(core)
    assert core.gateway.subscriptions[s.provider_ref] == "cancelled"
    assert await core.pool.fetchval("SELECT status FROM payment WHERE subscription_id = $1", s.id) == "refunded"


async def test_compra_devolvida_no_bloqueio_continua_devolvida_depois_de_desbloquear(core, admin, dono, monkeypatch):
    s = await dar_plano(core, dono.id, Plan.PRO, Cycle.MENSAL)

    async def falha(_):
        raise bad_gateway("fora")

    with monkeypatch.context() as m:
        m.setattr(core.gateway, "cancel_recurring", falha)
        m.setattr(core.gateway, "refund", falha)
        await _bloquear(admin, dono)
        await admin("POST", f"/accounts/{dono.id}/unblock", espera=200)
        assert await core.pool.fetchval("SELECT status FROM subscription") == "REEMBOLSADA"
    cobranca = core.gateway.pay(s, "approved", agora()).id
    await billing.on_notification(core, "payment", cobranca)
    await core.drain()
    assert await core.pool.fetchval("SELECT status FROM payment WHERE provider_payment_id = $1", cobranca) == "refunded"


@pytest.mark.parametrize("ciclo", Cycle)
async def test_pagamento_que_passa_depois_do_bloqueio_volta(core, admin, dono, ciclo):
    s = await abrir_checkout(core, dono.id, Plan.PRO, ciclo)
    await _bloquear(admin, dono)
    await billing.on_notification(core, "payment", core.gateway.pay(s, "approved", agora()).id)
    await core.drain()
    assert await core.pool.fetchval("SELECT status FROM payment") == "refunded"
    assert (await admin.ficha(dono))["plan"] == "GRATIS"


async def test_provedor_fora_do_ar_nao_impede_o_bloqueio(core, admin, dono, monkeypatch):
    s = await dar_plano(core, dono.id, Plan.PRO, Cycle.MENSAL)
    await _atrasar(core, "subscription", "activated_at", days=9)

    async def falha(_):
        raise bad_gateway("fora")

    with monkeypatch.context() as m:
        m.setattr(core.gateway, "cancel_recurring", falha)
        assert (await _bloquear(admin, dono))["renewalPending"] is True
    assert await core.pool.fetchval("SELECT cancel_pending FROM subscription")
    await billing.settle_pending(core)
    assert core.gateway.subscriptions[s.provider_ref] == "cancelled"
    assert not await core.pool.fetchval("SELECT cancel_pending FROM subscription")


async def test_endereco_de_conta_bloqueada_e_excluida_nao_volta(core, admin, dono, visitante):
    await _bloquear(admin, dono)
    await admin("POST", f"/accounts/{dono.id}/delete", {"slug": "contateste", "why": "JUSTICA"}, espera=204)
    assert (await visitante("GET", "/api/v1/public/slugs/contateste")).json()["available"] is False
    assert str(dono.id) not in core.blocked


async def test_para_so_a_cobranca(core, admin, dono):
    await admin("POST", f"/accounts/{dono.id}/cancel-renewal", espera=404)
    await dar_plano(core, dono.id, Plan.PRO, Cycle.MENSAL)
    ficha = (await admin("POST", f"/accounts/{dono.id}/cancel-renewal", espera=200)).json()
    assert ficha["billing"]["subscription"]["status"] == "CANCELADA" and ficha["plan"] == "PRO"


# ---- Planos cedidos ----


async def test_plano_cedido_vale_vence_troca_e_sai(core, admin, dono):
    async def plano():
        return (await dono("GET", "/api/v1/my/billing", espera=200)).json()

    core.mails.clear()
    r = await admin.ceder(dono, months=3, reason="Parceria", notify=True)
    assert r["granted"] == 1 and 88 <= (plans_date(r["until"]) - agora()).days <= 92
    assert (await plano())["plan"] == "PRO" and (await plano())["grant"]["until"] == r["until"]
    assert (await plano())["subscription"] is None
    await core.drain()
    assert core.mails[0].to == dono.email and "Parceria" not in str(core.mails[0])

    await admin.ceder(dono, plano="NEGOCIOS")  # sem prazo; troca o anterior
    assert (await plano())["plan"] == "NEGOCIOS" and (await plano())["grant"]["until"] is None
    assert await core.pool.fetchval("SELECT count(*) FROM plan_grant WHERE revoked_at IS NULL") == 1
    ficha = (await admin("DELETE", f"/accounts/{dono.id}/grant", espera=200)).json()
    assert ficha["plan"] == "GRATIS" and ficha["grant"] is None
    await admin("DELETE", f"/accounts/{dono.id}/grant", espera=404)

    await admin.ceder(dono, until=f"{agora() + timedelta(days=5):%Y-%m-%d}")
    assert (await plano())["plan"] == "PRO"
    await core.pool.execute("UPDATE plan_grant SET ends_at = $1 WHERE revoked_at IS NULL", agora())
    assert (await plano())["plan"] == "GRATIS"


def plans_date(iso: str):
    from datetime import datetime

    return datetime.fromisoformat(iso)


async def test_plano_cedido_convive_com_o_pago(core, admin, dono):
    await dar_plano(core, dono.id, Plan.NEGOCIOS, Cycle.MENSAL)
    await admin.ceder(dono, plano="PRO")
    async with core.pool.acquire() as con:
        assert await plans.plan_of(core, con, dono.id) is Plan.NEGOCIOS
    s = (await dono("GET", "/api/v1/my/billing")).json()["subscription"]
    assert s["renews"] is True and s["status"] == "ATIVA"
    # Com plano só cedido, a pessoa pode assinar normalmente.
    await admin.ceder(admin, plano="NEGOCIOS")
    assert await dar_plano(core, admin.id, Plan.PRO)


@pytest.mark.parametrize(
    "corpo",
    [
        {"plan": "GRATIS"},
        {"plan": None},
        {"months": 0},
        {"months": 1, "until": "2099-01-01"},
        {"until": "2020-01-01"},
        {"until": "2099-01-01"},
        {"accounts": None},
        {"accounts": []},
        {"filter": {}, "expected": 2},
    ],
)
async def test_cessao_invalida(core, admin, dono, corpo):
    await admin("POST", "/grants", {"accounts": [str(dono.id)], "plan": "PRO"} | corpo, espera=400)
    assert not await core.pool.fetchval("SELECT count(*) FROM plan_grant")


async def test_cessao_em_massa_confere_a_quantidade(core, admin, criar_conta):
    for i in range(3):
        await criar_conta(f"loja{i}")
    pedido = {"filter": {"q": "loja"}, "plan": "PRO", "months": 1}
    r = await admin("POST", "/grants", pedido | {"expected": 2}, espera=409)
    assert "3 contas" in r.json()["detail"]
    await admin("POST", "/grants", pedido, espera=409)
    assert (await admin("POST", "/grants", pedido | {"expected": 3}, espera=200)).json()["granted"] == 3
    assert await admin.contas(origin="CEDIDO") == {"loja0", "loja1", "loja2"}


async def test_resumo_da_semana_chega_a_quem_ganhou_negocios(core, admin, dono):
    await admin.ceder(dono, plano="NEGOCIOS")
    core.mails.clear()
    await alerts.weekly_reports(core)
    await core.drain()
    assert [m.to for m in core.mails] == [dono.email]
    await _bloquear(admin, dono)
    core.mails.clear()
    await alerts.weekly_reports(core)
    await core.drain()
    assert core.mails == []


# ---- Números e filtros ----


async def test_plano_em_sql_igual_ao_do_python(core, admin, criar_conta):
    """A lista usa SQL, os limites usam Python: não podem discordar em nenhum caso."""
    combinacoes = [
        (status, ciclo, dias)
        for status in ("PENDENTE", "ATIVA", "ATRASADA", "CANCELADA", "REEMBOLSADA", "SUBSTITUIDA")
        for ciclo in ("MENSAL", "ANUAL")
        for dias in (None, -6, -4, 3)
    ]
    dono = await criar_conta("contasql")
    await dar_plano(core, dono.id, Plan.PRO)
    s2 = await dar_plano(core, dono.id, Plan.NEGOCIOS)
    for status, ciclo, dias in combinacoes:
        fim = None if dias is None else agora() + timedelta(days=dias)
        await core.pool.execute(
            "UPDATE subscription SET status = $2, cycle = $3, period_end = $4 WHERE id = $1", s2.id, status, ciclo, fim
        )
        async with core.pool.acquire() as con:
            certo = (await plans.plan_of(core, con, dono.id)).name
        linha = (await admin("GET", "/accounts", params={"q": "contasql"})).json()["accounts"][0]
        assert linha["plan"] == linha["paidPlan"] == certo, (status, ciclo, dias)


async def test_filtros_da_lista(core, admin, dono, criar_conta, visitante):
    pro = await criar_conta("lojapro", nome="Padaria 100%", plano=Plan.PRO)
    await criar_conta("fechada")
    await visitante("POST", "/api/v1/public/pages/contateste/views", espera=202)
    assert await admin.contas(q="PADARIA") == {"lojapro"} == await admin.contas(q="100%")
    assert await admin.contas(q="%") == {"lojapro"} and await admin.contas(q="_") == set()
    assert await admin.contas(q="fechada@exemplo.com") == {"fechada"}
    assert await admin.contas(plan="PRO") == {"lojapro"} == await admin.contas(origin="PAGO")
    assert await admin.contas(status="NO_AR") == {"contateste"} == await admin.contas(activity="COM_VISITAS")
    assert await admin.contas(activity="SEM_VISITAS") == {"chefe", "lojapro", "fechada"}
    await _bloquear(admin, pro)
    assert await admin.contas(status="BLOQUEADA") == {"lojapro"}
    await core.pool.execute("UPDATE app_user SET created_at = '2025-03-10 02:00' WHERE id = $1", dono.id)
    assert await admin.contas(createdTo="2025-03-09") == {"contateste"}  # 23h do dia 9 em São Paulo
    assert "contateste" not in await admin.contas(createdFrom="2025-03-10")
    await admin("GET", "/accounts", params={"plan": "OUTRO"}, espera=400)
    r = (await admin("GET", "/accounts", params={"page": 2})).json()
    assert r["total"] == 4 and r["accounts"] == []


async def test_numeros_de_todos_e_de_uma_pessoa(core, admin, dono, criar_conta, visitante):
    pro = await criar_conta("lojapro", publicada=True)
    await dar_plano(core, pro.id, Plan.PRO)
    for ip, slug in (("198.51.100.1", "contateste"), ("198.51.100.2", "contateste"), ("198.51.100.1", "lojapro")):
        await visitante.de(ip)("POST", f"/api/v1/public/pages/{slug}/views", espera=202)

    async def numeros(**filtro):
        return (await admin("GET", "/overview", params=filtro, espera=200)).json()

    todos = await numeros()
    assert todos["accounts"] == 3 and todos["byPlan"] == {"GRATIS": 2, "PRO": 1, "NEGOCIOS": 0}
    assert todos["revenueCents"] == 3900 and todos["paying"] == 1 and todos["onAir"] == 2
    assert sum(d["count"] for d in todos["views"]) == 3 and sum(d["count"] for d in todos["signups"]) == 3
    assert [p["slug"] for p in todos["topPages"]] == ["contateste", "lojapro"]
    uma = await numeros(account=str(dono.id))
    assert uma["accounts"] == 1 and uma["revenueCents"] == 0 and sum(d["count"] for d in uma["views"]) == 2
    await admin("GET", "/overview", params={"from": "2026-01-02", "to": "2026-01-01"}, espera=400)
    await admin("GET", "/overview", params={"from": "2020-01-01"}, espera=400)


# ---- Grupos e registro ----


async def test_grupos(core, admin, dono, criar_conta):
    await criar_conta("vizinha")
    grupo = (await admin("POST", "/groups", {"name": " Parceiros "}, espera=201)).json()["id"]
    await admin("POST", "/groups", {"name": "Parceiros"}, espera=409)
    membros = f"/groups/{grupo}/members"
    await admin("POST", membros, {"accounts": [str(dono.id)] * 2}, espera=200)
    await admin("POST", membros, {"filter": {"q": "vizinha"}, "expected": 1}, espera=200)
    assert await admin.contas(group=grupo) == {"contateste", "vizinha"}
    assert (await admin("GET", "/groups")).json()[0]["members"] == 2
    assert (await admin("GET", "/overview", params={"group": grupo})).json()["accounts"] == 2
    await admin("POST", "/grants", {"filter": {"group": grupo}, "expected": 2, "plan": "PRO"}, espera=200)
    await admin("POST", membros + "/remove", {"accounts": [str(dono.id)]}, espera=200)
    assert [g["name"] for g in (await admin.ficha(dono))["groups"]] == []
    await admin("PATCH", f"/groups/{grupo}", {"name": "Amigos"}, espera=204)
    await admin("DELETE", f"/groups/{grupo}", espera=204)
    await admin("DELETE", f"/groups/{grupo}", espera=404)
    assert await admin.contas(q="vizinha") == {"vizinha"}  # a conta continua


async def test_registro_diz_o_que_mudou_sem_guardar_o_valor(core, admin, dono):
    for bio in ("Segredo um", "Segredo dois"):
        await admin("PATCH", f"/accounts/{dono.id}/my/page", {"bio": bio, "invasao": "x"}, espera=200)
    await admin("PATCH", f"/accounts/{dono.id}/my/page", {"theme": {"preset": "inexistente"}}, espera=400)
    r = (await admin("GET", "/log", params={"account": str(dono.id)}, espera=200)).json()
    assert [(e["action"], e["detail"]) for e in r["entries"]] == [("AVISOU O DONO", None), ("EDITOU A PÁGINA", "bio")]
    assert r["entries"][0]["admin"] == admin.email and "Segredo" not in str(r)
    dados = (await dono("GET", "/api/v1/my/account/export", espera=200)).json()
    assert dados["acessosDaEquipe"][0]["acao"] == "EDITOU A PÁGINA"
    assert admin.email not in str(dados)


async def test_registro_em_partes_e_com_prazo(core, admin, dono):
    conta = await core.pool.fetchrow("SELECT * FROM app_user WHERE id = $1", admin.id)
    for i in range(60):
        await admin_auth.log_action(core, core.pool, conta, "TESTE", dono.id, str(i))
    primeira = (await admin("GET", "/log")).json()
    segunda = (await admin("GET", "/log", params={"before": primeira["entries"][-1]["id"]})).json()
    ids = [e["id"] for e in primeira["entries"] + segunda["entries"]]
    assert primeira["more"] and not segunda["more"] and len(set(ids)) == len(ids) == 61  # e a entrada do admin
    await _atrasar(core, "admin_log", "created_at", days=366)
    await auth.purge_expired(core)
    assert not await core.pool.fetchval("SELECT count(*) FROM admin_log")
