"""Denúncias, suspensão, retirada de fotos, aceite dos termos e pedidos de exclusão."""

import io
from datetime import timedelta
from pathlib import Path

import pytest
from conftest import SENHA, dar_plano
from PIL import Image

from ramo import http_client, legal, moderacao, moderation
from ramo.plans import Plan

ROTA = "/api/v1/public/reports"


def _denuncia(**muda):
    return {"url": "https://localhost/contateste", "kind": "GOLPE", "description": "Vende e não entrega."} | muda


async def _denunciar(api, **muda) -> str:
    return (await api("POST", ROTA, _denuncia(**muda), espera=201)).json()["protocol"]


async def _comando(core, *argv) -> str:
    texto = await moderacao.executar(core, list(argv))
    await core.drain()
    return texto


async def _suspender(core, slug, *extra):
    return await _comando(core, "suspender", slug, "--motivo", "Golpe comprovado.", "--por", "Bia", *extra)


# ---- Denunciar ----


@pytest.mark.parametrize("url", ["contateste", "localhost/contateste?origem=qr", "https://localhost/ContaTeste/"])
async def test_denuncia_acha_a_pagina(core, dono, visitante, url):
    protocolo = await _denunciar(visitante, url=url)
    achada = await core.pool.fetchval(
        "SELECT p.slug FROM report r JOIN page p ON p.id = r.page_id WHERE protocol = $1", protocolo
    )
    assert achada == dono.slug


async def test_denuncia_acha_a_pagina_pela_foto_e_pelo_dominio(core, dono, visitante):
    foto = await _enviar(dono, _foto())
    page_id = await core.pool.fetchval("SELECT id FROM page WHERE user_id = $1", dono.id)
    await core.pool.execute(
        """INSERT INTO custom_domain (id, page_id, host, token, verified, created_at)
           VALUES (gen_random_uuid(), $1, 'loja.com.br', 't', true, now())""",
        page_id,
    )
    for url in (foto, "loja.com.br/qualquer"):
        protocolo = await _denunciar(visitante, url=url)
        assert await core.pool.fetchval("SELECT page_id FROM report WHERE protocol = $1", protocolo) == page_id


async def test_denuncia_nao_revela_se_a_pagina_existe(core, visitante):
    for url in ("https://localhost/nao-existe", "https://outro.site/x", "https://[invalido"):
        assert await _denunciar(visitante, url=url)
    assert await core.pool.fetchval("SELECT count(*) FROM report WHERE page_id IS NULL") == 3


async def test_robo_recebe_a_mesma_resposta_e_nada_e_gravado(core, visitante):
    assert await _denunciar(visitante, website="http://spam")
    assert await core.pool.fetchval("SELECT count(*) FROM report") == 0
    for ruim in ({"kind": "X"}, {"kind": None}, {"description": ""}, {"email": "nao-e-email"}):
        await visitante("POST", ROTA, _denuncia(**ruim), espera=400)
    await visitante("POST", ROTA, _denuncia(), espera=429)


async def test_denuncia_avisa_o_plantao_e_confirma_uma_vez(core, visitante, monkeypatch):
    chamadas = []

    async def fora(metodo, url, **kw):
        chamadas.append((url, kw["body"].decode()))

    monkeypatch.setattr(http_client, "request", fora)
    core.cfg.oncall_webhook = "https://avisos.exemplo/x"
    protocolo = await _denunciar(visitante, kind="INTIMA", email="Vitima@exemplo.com", description="segredo")
    await _denunciar(visitante, email="vitima@exemplo.com")
    await core.drain()
    assert len([m for m in core.mails if m.to == "vitima@exemplo.com"]) == 1
    assert len([m for m in core.mails if m.to == "plantao@exemplo.com"]) == 2
    # Só a urgente vai para o serviço de fora, e sem dado de ninguém.
    assert len(chamadas) == 1 and protocolo in chamadas[0][1]
    assert "vitima" not in chamadas[0][1] and "segredo" not in chamadas[0][1] and "contateste" not in chamadas[0][1]
    core.mails.clear()
    await moderation.remind(core)
    await core.drain()
    assert len(core.mails) == 1 and protocolo in repr(core.mails[0])
    await _comando(core, "manter", protocolo, "--motivo", "Não é íntima.", "--por", "Bia")
    assert core.mails[-1].to == "vitima@exemplo.com" and "continua no ar" in core.mails[-1].title
    core.mails.clear()
    await moderation.remind(core)
    await core.drain()
    assert core.mails == []


# ---- Suspender ----


async def test_suspensao_tira_do_ar_e_o_dono_nao_desfaz(core, dono, visitante):
    protocolo = await _denunciar(visitante, email="quem@exemplo.com")
    await _suspender(core, dono.slug, "--denuncia", protocolo)
    assert {m.to for m in core.mails if "suspensa" in m.subject} == {dono.email}
    assert [m.title for m in core.mails if m.to == "quem@exemplo.com"][-1] == "O conteúdo saiu do ar"
    suspensa = (await visitante("GET", f"/api/v1/public/pages/{dono.slug}", espera=404)).json()
    ausente = (await visitante("GET", "/api/v1/public/pages/nao-existe", espera=404)).json()
    assert suspensa["detail"] == ausente["detail"]
    await visitante("GET", f"/api/v1/public/share/{dono.slug}", espera=404)
    pagina = await dono.remendar({"published": True})
    assert pagina["suspended"]["reason"] == "Golpe comprovado." and pagina["suspended"]["contested"] is False
    await dono.publica(dono.slug, 404)
    await dono("PUT", "/api/v1/my/account/slug", {"slug": "fugindo"}, espera=409)

    await dono("POST", "/api/v1/my/page/appeal", {"text": "Foi engano."}, espera=204)
    await dono("POST", "/api/v1/my/page/appeal", {"text": "De novo."}, espera=409)
    assert "Foi engano." in await _comando(core, "ver", dono.slug)
    await _comando(core, "reativar", dono.slug, "--motivo", "Era engano.", "--por", "Bia")
    assert (await dono("GET", "/api/v1/my/page")).json()["suspended"] is None
    await dono.publica(dono.slug)
    await dono("POST", "/api/v1/my/page/appeal", {"text": "x"}, espera=400)


async def test_denuncia_e_historico_sobrevivem_a_exclusao_da_conta(core, dono, visitante):
    protocolo = await _denunciar(visitante)
    await _suspender(core, dono.slug)
    await dono("POST", "/api/v1/my/account/delete", {"password": SENHA}, espera=204)
    assert protocolo in await _comando(core, "listar")
    assert "SUSPENSAO por Bia" in await _comando(core, "ver", dono.slug)


async def test_comando_com_protocolo_errado_nao_faz_nada(core, dono):
    with pytest.raises(SystemExit, match="nada foi feito"):
        await _suspender(core, dono.slug, "--denuncia", "RXXXXXXXX")
    await dono.publica(dono.slug)


async def test_excluir_a_conta_suspensa_nao_devolve_o_endereco(core, dono, criar_conta, visitante):
    vizinha = await criar_conta("vizinha")
    await _suspender(core, dono.slug)
    await dono("POST", "/api/v1/my/account/delete", {"password": SENHA}, espera=204)
    rota = f"/api/v1/public/slugs/{dono.slug}"
    assert (await visitante("GET", rota)).json()["available"] is False
    dados = {"email": "outro@exemplo.com", "password": SENHA, "slug": dono.slug, "displayName": "N"}
    await visitante("POST", "/api/v1/auth/register", dados, espera=409)
    await vizinha("PUT", "/api/v1/my/account/slug", {"slug": dono.slug}, espera=409)
    assert "Endereço bloqueado" in await _comando(core, "ver", dono.slug)
    await _comando(core, "reativar", dono.slug, "--motivo", "Era engano.", "--por", "Bia")
    assert (await visitante("GET", rota)).json()["available"] is True


async def test_excluir_conta_comum_libera_o_endereco(dono, visitante):
    await dono("POST", "/api/v1/my/account/delete", {"password": SENHA}, espera=204)
    assert (await visitante("GET", f"/api/v1/public/slugs/{dono.slug}")).json()["available"] is True


async def test_denuncia_nao_forja_o_que_o_plantao_le(core, visitante):
    for campo in ("url", "name"):
        await visitante("POST", ROTA, _denuncia(**{campo: "x\x1b[2J"}), espera=400)
    texto = "linha 1\r\nDecisão em 01/01/2026: nada\x1b[2J\x9b \u202e fim"
    visto = await _comando(core, "ver", await _denunciar(visitante, description=texto))
    assert "  | linha 1\n  | Decisão em" in visto and "\\u001b[2J\\u009b \\u202e fim" in visto
    assert not any(c in visto for c in "\x1b\x9b\u202e\r")


# ---- Fotos ----


def _foto(lado=(400, 400), girar=0, qualidade=90) -> bytes:
    img = Image.radial_gradient("L").resize((400, 400)).convert("RGB")
    img.paste((200, 30, 30), (40, 60, 180, 300))
    saida = io.BytesIO()
    img.rotate(girar).resize(lado).save(saida, "JPEG", quality=qualidade)
    return saida.getvalue()


async def _enviar(dono, conteudo, espera=201):
    r = await dono("POST", "/api/v1/my/uploads", files={"file": ("x.jpg", conteudo, "image/jpeg")}, espera=espera)
    return r.json().get("url")


async def test_foto_removida_some_da_pagina_e_nao_volta(core, dono, criar_conta, visitante):
    foto, outra = await _enviar(dono, _foto()), await _enviar(dono, _foto(girar=90))
    await dono.link(await dono.grupo(title="G"), imageUrl=foto)
    await dono.remendar({"avatarUrl": foto, "theme": {"cover": {"type": "imagem", "imagemUrl": foto}}})
    await _comando(core, "remover-foto", foto, "--motivo", "Imagem íntima.", "--por", "Bia")
    assert core.mails[-1].to == dono.email and "Imagem íntima." in repr(core.mails[-1])
    nome = foto.rsplit("/", 1)[1]
    assert not (Path(core.cfg.uploads_dir) / nome).exists()
    await visitante("GET", f"/arquivos/{nome}", espera=404)
    assert nome not in str(await dono.publica(dono.slug)) and nome not in str(
        (await dono("GET", "/api/v1/my/page")).json()
    )
    vizinha = await criar_conta("vizinha")
    for copia in (_foto(), _foto((800, 800)), _foto(qualidade=60)):
        await _enviar(vizinha, copia, 400)
    await _enviar(vizinha, _foto(girar=90))
    await visitante("GET", "/arquivos/" + outra.rsplit("/", 1)[1], espera=200)


async def test_fotos_somem_com_a_suspensao_e_voltam_com_ela(core, dono, criar_conta, visitante):
    foto = (await _enviar(dono, _foto())).rsplit("/", 1)[1]
    vizinha = await criar_conta("vizinha")
    alheia = (await _enviar(vizinha, _foto(girar=90))).rsplit("/", 1)[1]
    for _ in range(2):  # repetir o comando não estraga nada
        await _suspender(core, dono.slug)
    await visitante("GET", f"/arquivos/{foto}", espera=404)
    await visitante("GET", f"/arquivos/suspensas/{foto}", espera=404)
    await visitante("GET", f"/arquivos/{alheia}", espera=200)
    await _enviar(dono, _foto(girar=180), 409)
    await _comando(core, "reativar", dono.slug, "--motivo", "Era engano.", "--por", "Bia")
    await visitante("GET", f"/arquivos/{foto}", espera=200)
    await _suspender(core, dono.slug)
    await _comando(core, "remover-foto", foto, "--motivo", "Íntima.", "--por", "Bia")
    assert not list(Path(core.cfg.uploads_dir).rglob(foto))
    await _enviar(vizinha, _foto(), 400)


async def test_excluir_a_conta_suspensa_apaga_as_fotos_escondidas(core, dono):
    foto = (await _enviar(dono, _foto())).rsplit("/", 1)[1]
    await _suspender(core, dono.slug)
    await dono("POST", "/api/v1/my/account/delete", {"password": SENHA}, espera=204)
    assert not list(Path(core.cfg.uploads_dir).rglob(foto))


async def test_foto_lisa_bloqueada_nao_bloqueia_outra_foto_lisa(core, dono):
    def lisa(cor):
        saida = io.BytesIO()
        Image.new("RGB", (50, 50), cor).save(saida, "PNG")
        return saida.getvalue()

    await _comando(core, "remover-foto", await _enviar(dono, lisa("red")), "--motivo", "x", "--por", "Bia")
    await _enviar(dono, lisa("red"), 400)
    await _enviar(dono, lisa("blue"))


# ---- Aceite ----


async def test_cadastro_guarda_o_aceite_e_versao_nova_pede_outro(core, dono, visitante, monkeypatch):
    a = await core.pool.fetchrow("SELECT * FROM legal_acceptance")
    assert (a["user_id"], a["occasion"], a["version"], a["ip"]) == (
        dono.id, "CADASTRO", legal.TERMS_VERSION, "203.0.113.7",
    )  # fmt: skip
    assert (await dono("GET", "/api/v1/me")).json()["termsPending"] is False
    monkeypatch.setattr(legal, "TERMS_VERSION", "2030-01-01")
    assert (await dono("GET", "/api/v1/me")).json()["termsPending"] is True
    await dono("POST", "/api/v1/my/account/terms", {"version": a["version"]}, espera=409)
    r = await dono("POST", "/api/v1/my/account/terms", {"version": "2030-01-01"}, espera=200)
    assert r.json()["termsPending"] is False
    dados = {"email": "n@exemplo.com", "password": SENHA, "slug": "nova-loja", "displayName": "N"}
    await visitante("POST", "/api/v1/auth/register", dados | {"termsVersion": "2020-01-01"}, espera=409)


async def test_excluir_a_conta_guarda_so_o_aceite_da_compra_sem_ip(core, dono):
    s = await dar_plano(core, dono.id, Plan.PRO)
    await core.pool.execute("UPDATE legal_acceptance SET ip = '203.0.113.7'")
    assert len((await dono("GET", "/api/v1/my/account/export")).json()["aceites"]) == 2
    await dono("POST", "/api/v1/my/account/delete", {"password": SENHA}, espera=204)
    (a,) = await core.pool.fetch("SELECT * FROM legal_acceptance")
    assert (a["subscription_id"], a["user_id"], a["ip"]) == (s.id, None, None)
    await core.drain()
    ultimo = core.mails[-1]
    assert ultimo.to == dono.email and "excluída" in ultimo.subject and "R$ 39,00" in repr(ultimo)


def test_versao_dos_termos_e_a_mesma_no_site():
    site = Path(__file__).parents[2] / "frontend/src/data/legal.ts"
    assert f"TERMOS_VERSAO = '{legal.TERMS_VERSION}'" in site.read_text(encoding="utf-8")


# ---- Pedido de titular ----


async def test_apagar_contato_em_todas_as_paginas(core, dono, criar_conta, visitante):
    outra = await criar_conta("outraconta", publicada=True)
    for conta in (dono, outra):
        await conta.remendar({"contactCapture": {"enabled": True}})
        dados = {"name": "Ana", "email": "ana@exemplo.com", "consent": True}
        await visitante("POST", f"/api/v1/public/pages/{conta.slug}/contacts", dados)
    await visitante(
        "POST",
        f"/api/v1/public/pages/{dono.slug}/contacts",
        {"name": "Bia", "phone": "(11) 98888-7777", "consent": True},
    )
    assert "Nada foi apagado" in await _comando(core, "apagar-contato", "ANA@exemplo.com")
    assert await core.pool.fetchval("SELECT count(*) FROM contact") == 3
    await _comando(core, "apagar-contato", "ana@exemplo.com", "--confirmar")
    await _comando(core, "apagar-contato", "+55 11 98888-7777", "--confirmar")
    assert await core.pool.fetchval("SELECT count(*) FROM contact") == 0
    assert "Nenhum contato" in await _comando(core, "apagar-contato", "ana@exemplo.com")


async def test_lembrete_mostra_o_prazo(core, visitante):
    protocolo = await _denunciar(visitante, kind="MULHER")
    r = await core.pool.fetchrow("SELECT * FROM report WHERE protocol = $1", protocolo)
    fim = (r["created_at"] + timedelta(hours=6)).astimezone(moderation.SAO_PAULO)
    assert f"{fim:%d/%m às %H:%M}" in await _comando(core, "listar")
