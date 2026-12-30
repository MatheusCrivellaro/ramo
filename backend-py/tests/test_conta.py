"""Contatos, conta, planos, domínio próprio, imagens e compartilhamento."""

import io
from pathlib import Path

import pytest
from conftest import SENHA, dar_plano, entrar
from PIL import Image

from ramo import contacts, domains, uploads
from ramo.plans import Plan

TLS = "/api/v1/public/tls-check?domain="


# ---- Contatos ----


@pytest.fixture
async def com_contatos(dono):
    await dono.remendar({"contactCapture": {"enabled": True}})
    dono.rota = f"/api/v1/public/pages/{dono.slug}/contacts"
    return dono


def _contato(**muda):
    return {"name": "Ana", "email": "ana@exemplo.com", "consent": True} | muda


async def _guardados(core):
    return await core.pool.fetch("SELECT * FROM contact")


async def test_contato_guarda_o_consentimento(core, com_contatos, visitante):
    await visitante("POST", com_contatos.rota, _contato(phone="(11) 99999-0000"), espera=202)
    [c] = await _guardados(core)
    assert c["phone"] == "11999990000" and c["consent_text"].startswith("Autorizo Conta Teste a guardar")
    assert (await com_contatos.publica(com_contatos.slug))["contactCapture"] == {"enabled": True}


async def test_contato_repetido_ou_de_robo_recebe_a_mesma_resposta(core, com_contatos, visitante):
    pedidos = [_contato(), _contato(email="ANA@exemplo.com"), _contato(email="robo@x.com", website="http://spam")]
    respostas = [await visitante("POST", com_contatos.rota, p, espera=202) for p in pedidos]
    assert len({r.content for r in respostas}) == 1
    assert len(await _guardados(core)) == 1


@pytest.mark.parametrize(
    "muda",
    [{"consent": False}, {"consent": None}, {"email": None}, {"email": "nao"}, {"name": " "}, {"phone": "123"}],
    ids=str,
)
async def test_contato_invalido_responde_igual_com_ou_sem_armadilha(core, com_contatos, visitante, muda):
    a = await visitante("POST", com_contatos.rota, _contato(**muda), espera=400)
    b = await visitante("POST", com_contatos.rota, _contato(**muda, website="spam"), espera=400)
    assert a.json() == b.json() and await _guardados(core) == []


async def test_captura_desligada_parece_pagina_inexistente(dono, visitante):
    a = await visitante("POST", f"/api/v1/public/pages/{dono.slug}/contacts", _contato(), espera=404)
    b = await visitante("POST", "/api/v1/public/pages/naoexiste/contacts", _contato(), espera=404)
    assert a.json()["detail"] == b.json()["detail"]


async def _encher(core, dono, quantos):
    async with core.tx() as con:
        page = await con.fetchrow("SELECT * FROM page WHERE user_id = $1", dono.id)
        for i in range(quantos):
            await contacts.insert_contact(core, con, page, f"Pessoa {i}", f"p{i}@exemplo.com", None)


async def test_contatos_alem_do_limite_ficam_mascarados_mas_guardados(core, dono):
    maximo = Plan.GRATIS.max_contacts
    await _encher(core, dono, maximo + 2)
    r = await dono("GET", "/api/v1/my/contacts", espera=200)
    lista = r.json()
    assert [c["locked"] for c in lista] == [True] * 2 + [False] * maximo
    assert f"p{maximo + 1}@exemplo.com" not in r.text
    await dono("GET", "/api/v1/my/contacts/export", espera=402)
    await dono("DELETE", f"/api/v1/my/contacts/{lista[0]['id']}", espera=204)
    await dar_plano(core, dono.id, Plan.PRO)
    assert not any(c["locked"] for c in (await dono("GET", "/api/v1/my/contacts")).json())


async def test_planilha(core, dono):
    await dar_plano(core, dono.id, Plan.PRO)
    async with core.tx() as con:
        page = await con.fetchrow("SELECT * FROM page WHERE user_id = $1", dono.id)
        await contacts.insert_contact(core, con, page, '=HYPERLINK("http://x")', "acao@exemplo.com", None)
    r = await dono("GET", "/api/v1/my/contacts/export", espera=200)
    assert r.content.startswith(b"\xef\xbb\xbf") and "nome;email;telefone;consentimento;data" in r.text
    assert "\n=" not in r.text and "'=HYPERLINK" in r.text


async def test_contato_alheio(core, dono, criar_conta):
    outra = await criar_conta("outraconta")
    await _encher(core, dono, 1)
    [c] = await _guardados(core)
    assert (await outra("GET", "/api/v1/my/contacts", espera=200)).json() == []
    await outra("DELETE", f"/api/v1/my/contacts/{c['id']}", espera=404)


# ---- Conta ----


async def test_trocar_o_endereco(dono, criar_conta, visitante):
    await criar_conta("ocupado")
    for slug, livre in (("ocupado", False), ("painel", False), ("novinho", True)):
        r = await visitante("GET", f"/api/v1/public/slugs/{slug}", espera=200)
        assert r.json() == {"available": livre}
    rota = "/api/v1/my/account/slug"
    await dono("PUT", rota, {"slug": "ocupado"}, espera=409)
    await dono("PUT", rota, {"slug": "painel"}, espera=400)
    await dono("PUT", rota, {"slug": "Novinho"}, espera=200)
    await dono.publica("novinho")
    await dono.publica(dono.slug, 404)


async def test_exportar_e_excluir(core, dono, visitante):
    imagem = await _enviar(dono, _png())
    arquivo = Path(core.cfg.uploads_dir) / imagem.rsplit("/", 1)[1]
    s = await dar_plano(core, dono.id, Plan.PRO)
    dados = (await dono("GET", "/api/v1/my/account/export", espera=200)).json()
    assert dados["conta"]["email"] == dono.email and set(dados) >= {"pagina", "links", "contatos", "cobranca"}
    await dono("POST", "/api/v1/my/account/delete", {"password": "errada"}, espera=400)
    assert arquivo.exists()
    await dono("POST", "/api/v1/my/account/delete", {"password": SENHA}, espera=204)
    assert not arquivo.exists() and await entrar(dono, dono.email) is None
    assert await core.pool.fetchval("SELECT user_id FROM subscription WHERE id = $1", s.id) is None
    await visitante("GET", f"/api/v1/public/pages/{dono.slug}", espera=404)


# ---- Domínio próprio ----


@pytest.fixture
def dns(monkeypatch):
    zona = {"txt": set(), "ip": {}}

    async def txt(_):
        return zona["txt"]

    async def ip(host):
        return zona["ip"].get(host, set())

    monkeypatch.setattr(domains, "txt_records", txt)
    monkeypatch.setattr(domains, "resolve", ip)
    return zona


async def test_dominio_so_resolve_verificado_publicado_e_com_plano(core, dono, visitante, dns):
    host = "links.loja.com.br"
    rota, conferir = "/api/v1/my/domain", "/api/v1/my/domain/verify"
    await dono("PUT", rota, {"host": host}, espera=402)
    s = await dar_plano(core, dono.id, Plan.NEGOCIOS)
    for ruim in ("localhost", "1.2.3.4", core.cfg.site_host, "x." + core.cfg.site_host, "a b.com"):
        await dono("PUT", rota, {"host": ruim}, espera=400)
    d = (await dono("PUT", rota, {"host": f"https://{host.upper()}/x"}, espera=200)).json()
    assert d["host"] == host and d["verified"] is False
    await visitante("GET", TLS + host, espera=404)
    await dono("POST", conferir, espera=400)
    dns["txt"] = {d["txtValue"]}
    await dono("POST", conferir, espera=400)  # ainda não aponta para cá
    dns["ip"] = {host: {"203.0.113.1"}, core.cfg.site_host: {"203.0.113.1"}}
    assert (await dono("POST", conferir, espera=200)).json()["verified"] is True
    await visitante("GET", TLS + host, espera=200)
    assert (await visitante("GET", f"/api/v1/public/domains/{host}", espera=200)).json() == {"slug": dono.slug}
    assert "https://" + host in (await visitante("GET", f"/api/v1/public/share?host={host}", espera=200)).text
    await dono.remendar({"published": False})
    await visitante("GET", TLS + host, espera=404)
    await dono.remendar({"published": True})
    await core.pool.execute("UPDATE subscription SET period_end = '2020-01-01Z' WHERE id = $1", s.id)
    await visitante("GET", TLS + host, espera=404)


async def test_quem_controla_o_dns_fica_com_o_dominio(core, dono, criar_conta, dns):
    outra = await criar_conta("outraconta", publicada=True, plano=Plan.NEGOCIOS)
    await dar_plano(core, dono.id, Plan.NEGOCIOS)
    dns["ip"] = {"a.com.br": {"203.0.113.1"}, core.cfg.site_host: {"203.0.113.1"}}
    for conta in (dono, outra):
        d = (await conta("PUT", "/api/v1/my/domain", {"host": "a.com.br"}, espera=200)).json()
        dns["txt"] = {d["txtValue"]}
        await conta("POST", "/api/v1/my/domain/verify", espera=200)
    assert (await outra("GET", "/api/v1/public/domains/a.com.br")).json() == {"slug": "outraconta"}
    assert (await dono("GET", "/api/v1/my/domain")).json()["host"] is None


# ---- Imagens ----


def _png(lado=(3000, 1500), modo="RGBA", cor=(255, 0, 0, 128), formato="PNG", **kw) -> bytes:
    saida = io.BytesIO()
    Image.new(modo, lado, cor).save(saida, formato, **kw)
    return saida.getvalue()


async def _enviar(dono, conteudo, espera=201):
    r = await dono("POST", "/api/v1/my/uploads", files={"file": ("x.png", conteudo, "image/png")}, espera=espera)
    return r.json().get("url")


async def test_imagem_e_regravada_em_jpeg_menor_e_sem_metadados(dono, visitante):
    exif = Image.Exif()
    exif[0x010E] = "segredo-no-exif"
    foto = _png(modo="RGB", cor=(1, 2, 3), formato="JPEG", exif=exif)
    assert b"segredo-no-exif" in foto
    for conteudo in (foto, _png()):
        url = await _enviar(dono, conteudo)
        r = await visitante("GET", "/arquivos/" + url.rsplit("/", 1)[1], espera=200)
        assert r.headers["content-type"] == "image/jpeg" and r.headers["cache-control"] == uploads.CACHE
        assert Image.open(io.BytesIO(r.content)).size == (1600, 800) and b"segredo" not in r.content


async def test_arquivo_que_nao_serve(core, dono, visitante):
    await _enviar(dono, b"<svg onload=alert(1)>", 400)
    await _enviar(dono, b"", 400)
    await _enviar(dono, _png((10, 10), "RGB", 0, "GIF"), 400)
    await _enviar(dono, _png()[:200], 400)
    await _enviar(dono, _png((9000, 5000), "1", 0), 400)  # bomba: poucos bytes, 45 megapixels
    await _enviar(dono, b"x" * (uploads.MAX_FILE + 1), 413)
    await visitante("POST", "/api/v1/my/uploads", files={"file": b"x"}, espera=401)
    assert list(Path(core.cfg.uploads_dir).iterdir()) == []


@pytest.mark.parametrize("nome", ["..%5C..%5Csegredo", "x.jpg", "0" * 36 + ".png", "%00"])
async def test_so_serve_arquivos_enviados(visitante, nome):
    assert (await visitante("GET", f"/arquivos/{nome}")).status_code in (400, 404)


async def test_limite_de_imagens_apaga_as_que_sobraram(core, dono, monkeypatch):
    monkeypatch.setattr(uploads, "MAX_FILES", 2)
    usada, sobra = await _enviar(dono, _png((9, 9))), await _enviar(dono, _png((9, 9)))
    await dono.remendar({"avatarUrl": usada})
    await _enviar(dono, _png((9, 9)), 400)  # as recentes não são apagadas
    await core.pool.execute("UPDATE upload SET created_at = created_at - interval '2 hours'")
    await _enviar(dono, _png((9, 9)))
    pasta = Path(core.cfg.uploads_dir)
    assert (pasta / usada.rsplit("/", 1)[1]).exists() and not (pasta / sobra.rsplit("/", 1)[1]).exists()


# ---- Compartilhamento ----


async def test_previa_para_robos_escapa_o_html(dono, visitante):
    await dono.remendar({"displayName": '<script>"x"</script>', "bio": "Bolos & cia"})
    r = await visitante("GET", f"/api/v1/public/share/{dono.slug}", espera=200)
    assert "<script>" not in r.text and "&lt;script&gt;" in r.text and "Bolos &amp; cia" in r.text


@pytest.mark.parametrize("cor", ["#ffffff", "#000000"])
async def test_imagem_da_previa(dono, visitante, cor):
    await dono.remendar({"theme": {"accentColor": cor}, "displayName": "Ação " * 15})
    r = await visitante("GET", f"/api/v1/public/share/{dono.slug}/imagem.png", espera=200)
    assert Image.open(io.BytesIO(r.content)).size == (1200, 630)


def test_foto_dupla_de_celular_e_aceita():
    from PIL import Image

    from ramo.uploads import to_jpeg

    saida = io.BytesIO()
    a, b = Image.new("RGB", (40, 30), "red"), Image.new("RGB", (40, 30), "blue")
    a.save(saida, "MPO", save_all=True, append_images=[b])
    with Image.open(io.BytesIO(to_jpeg(saida.getvalue()))) as img:
        assert img.format == "JPEG" and img.size == (40, 30)
