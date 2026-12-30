"""Edição da página e o que aparece para o visitante."""

import asyncio
from datetime import date, timedelta

import pytest
from conftest import agora, dar_plano

from ramo.analytics import today
from ramo.plans import Plan

FUNDO = {"type": "imagem", "imagemUrl": "https://a.com/f.jpg", "veu": 50}


async def tema(dono, espera=200, **campos):
    r = await dono.remendar({"theme": campos}, espera)
    return r["theme"] if espera == 200 else r


# ---- Página pública ----


async def test_inexistente_e_nao_publicada_respondem_igual(core, criar_conta, visitante):
    await criar_conta("escondida")
    for rota in ("", "/qr", "/vcard", "/pix/brcode"):
        a = await visitante("GET", f"/api/v1/public/pages/escondida{rota}", espera=404)
        b = await visitante("GET", f"/api/v1/public/pages/naoexiste{rota}", espera=404)
        assert a.text.replace("escondida", "naoexiste") == b.text
    for rota in ("escondida", "escondida/imagem.png"):
        await visitante("GET", f"/api/v1/public/share/{rota}", espera=404)


async def test_so_mostra_links_ligados_e_no_prazo(core, dono):
    await dar_plano(core, dono.id, Plan.PRO)
    grupo = await dono.grupo(title="Loja")
    await dono.grupo(title="Vazio")
    ontem, amanha = (f"{agora() + timedelta(days=d):%Y-%m-%dT%H:%M:%SZ}" for d in (-1, 1))
    await dono.link(grupo, title="normal")
    await dono.link(grupo, title="futuro", publishAt=amanha)
    await dono.link(grupo, title="vencido", expireAt=ontem)
    await dono.link(grupo, title="no prazo", publishAt=ontem, expireAt=amanha)
    desligado = await dono.link(grupo, title="desligado")
    await dono("PATCH", f"/api/v1/my/links/{desligado['id']}", {"enabled": False}, espera=200)
    p = await dono.publica(dono.slug)
    assert [g["id"] for g in p["groups"]] == [grupo]
    assert [x["title"] for x in p["groups"][0]["links"]] == ["normal", "no prazo"]


async def test_qr_nos_dois_formatos(dono):
    r = await dono("GET", f"/api/v1/public/pages/{dono.slug}/qr", espera=200)
    assert r.headers["content-type"].startswith("image/svg+xml") and r.text.startswith("<")
    r = await dono("GET", f"/api/v1/public/pages/{dono.slug}/qr?format=png", espera=200)
    assert r.content.startswith(b"\x89PNG")
    await dono("GET", f"/api/v1/public/pages/{dono.slug}/qr?format=pdf", espera=400)


async def test_vcard_so_quando_ligado(dono):
    rota = f"/api/v1/public/pages/{dono.slug}/vcard"
    await dono("GET", rota, espera=404)
    await dono.remendar({"vcard": {"enabled": True, "phone": "11999990000", "email": "a@b.com"}})
    r = await dono("GET", rota, espera=200)
    assert r.text.startswith("BEGIN:VCARD\r\n") and "11999990000" in r.text
    assert f'filename="{dono.slug}.vcf"' in r.headers["content-disposition"]
    await dono.remendar({"vcard": {"email": "nao-e-email"}}, 400)


# ---- Tema ----


@pytest.mark.parametrize(
    "campos",
    [
        {"buttonShape": "triangulo"},
        {"stemStyle": "galho"},
        {"accentColor": "vermelho"},
        {"accentColor": ""},
        {"accentColor2": "#12"},
        {"fontPair": "comic"},
        {"background": FUNDO | {"imagemUrl": "javascript:alert(1)"}},
        {"background": FUNDO | {"imagemUrl": "https://a.com/" + "x" * 2100}},
        {"background": FUNDO | {"veu": 101}},
        {"background": {"type": "degrade-custom", "cores": []}},
        {"background": {"type": "degrade-custom", "cores": ["#112233", "#445566"], "direcao": "diagonal"}},
        {"background": {"type": "degrade-custom", "cores": ["#112233", "#445566"], "direcao": 44}},
        {"cover": {"type": "estampa", "estilo": "inventado", "cor": "#112233"}},
        {"cover": {"type": "toldo", "cores": []}},
        {"cover": {"type": "toldo", "cores": ["#112233"] * 9}},
        {"cover": {"type": "imagem", "imagemUrl": "data:text/html,x"}},
    ],
    ids=lambda c: str(c)[:60],
)
async def test_tema_invalido_e_recusado(dono, campos):
    await tema(dono, 400, **campos)


async def test_fundo_vai_volta_e_so_sai_com_null(dono):
    assert (await tema(dono, background=FUNDO))["background"]["veu"] == 50
    assert (await tema(dono, buttonShape="reto"))["background"]["imagemUrl"] == FUNDO["imagemUrl"]
    assert (await tema(dono, background=None))["background"] is None


async def test_visual_pro_so_sai_na_pagina_publica_com_plano(core, dono):
    await tema(dono, background=FUNDO)
    await dono.remendar({"seoTitle": "Título próprio", "seoDescription": "Descrição própria"})
    p = await dono.publica(dono.slug)
    assert p["theme"]["background"] is None and p["seoTitle"] is None and p["branding"] is True
    await dar_plano(core, dono.id, Plan.PRO)
    p = await dono.publica(dono.slug)
    assert p["theme"]["background"]["imagemUrl"] == FUNDO["imagemUrl"] and p["branding"] is False
    assert (p["seoTitle"], p["seoDescription"]) == ("Título próprio", "Descrição própria")


async def test_capa_e_detalhes(dono):
    assert (await dono.publica(dono.slug))["theme"]["cover"] is None  # página nova nasce sem toldo
    capa = {"type": "toldo", "cores": ["#112233", "#ffffff"], "altura": "baixa", "texto": "Padaria"}
    guardada = (await tema(dono, cover=capa))["cover"]
    assert {k: v for k, v in guardada.items() if v is not None} == capa
    await tema(dono, details={"nameSize": "grande", "align": "centro"})
    detalhes = (await tema(dono, details={"nameSize": "medio"}))["details"]
    assert detalhes["nameSize"] == "medio" and detalhes["align"] is None  # trocados por inteiro
    t = await tema(dono, textColor="#112233", stemStyle="bambu")
    assert (t["textColor"], t["stemStyle"]) == ("#112233", "bambu")
    t = await tema(dono, textColor="", stemStyle="")
    assert (t["textColor"], t["stemStyle"]) == (None, None)


async def test_seo_ausente_mantem_vazio_limpa_e_longo_e_recusado(dono):
    await dono.remendar({"seoTitle": "T", "seoDescription": "D"})
    p = await dono.remendar({"seoTitle": ""})
    assert p["seoTitle"] is None and p["seoDescription"] == "D"
    await dono.remendar({"seoTitle": "x" * 71}, 400)


# ---- Horário, pausa e Google ----


async def test_horarios(dono):
    async def salvar(abre, fecha, espera):
        corpo = {"hours": [{"dayOfWeek": 1, "opensAt": abre, "closesAt": fecha}]}
        return await dono("PUT", "/api/v1/my/page/hours", corpo, espera=espera)

    assert (await salvar("18:00", "00:00", 200)).json()["hours"][0]["closesAt"] == "00:00"
    await salvar("18:00", "02:00", 200)  # fecha na madrugada
    await salvar("00:00", "00:00", 200)  # o dia todo
    for abre, fecha in (("08:00", "08:00"), ("24:00", "25:00")):
        await salvar(abre, fecha, 400)


async def test_pausa(core, dono):
    amanha = (today(core) + timedelta(days=1)).isoformat()
    await dono.remendar({"pause": {"enabled": True, "message": "Férias", "until": amanha}})
    assert (await dono.publica(dono.slug))["pause"] == {"active": True, "message": "Férias", "until": amanha}
    await dono.remendar({"pause": {"until": "2020-01-01"}})
    assert (await dono.publica(dono.slug))["pause"] == {"active": False, "message": None, "until": None}
    p = await dono.remendar({"pause": {"until": None}})
    assert p["pause"] == {"enabled": True, "message": "Férias", "until": None}
    await dono.remendar({"pause": {"enabled": False}})
    assert (await dono.publica(dono.slug))["pause"]["message"] is None
    await dono.remendar({"pause": {"message": "x" * 201}}, 400)


async def test_avaliacao_do_google(dono):
    await dono.remendar({"google": {"enabled": True}}, 400)
    for ruim in ({"rating": 5.1}, {"rating": -1}, {"reviewUrl": "javascript:alert(1)"}):
        await dono.remendar({"google": ruim}, 400)
    p = await dono.remendar({"google": {"enabled": True, "rating": 4.75, "reviewUrl": "https://g.page/r/x"}})
    assert p["google"]["rating"] == 4.8
    assert (await dono.publica(dono.slug))["google"] == p["google"]
    await dono.remendar({"google": {"enabled": False}})
    assert (await dono.publica(dono.slug))["google"] == {"enabled": False, "rating": None, "reviewUrl": None}


# ---- Pix ----


@pytest.mark.parametrize(
    ("tipo", "chave"),
    [
        ("cpf", "123"),
        ("cnpj", "1122233300010"),
        ("email", "nao"),
        ("email", "joão@a.com"),
        ("email", "a" * 75 + "@a.com"),
        ("telefone", "12"),
        ("aleatoria", "xyz"),
        ("boleto", "1"),
        ("cpf", ""),
    ],
)
async def test_chave_pix_que_nao_confere_e_recusada(dono, tipo, chave):
    await dono.remendar({"pix": {"enabled": True, "keyType": tipo, "key": chave}}, 400)


async def test_pix_na_pagina(dono, visitante):
    rota = f"/api/v1/public/pages/{dono.slug}/pix/brcode"
    sem = await visitante("GET", rota, espera=404)
    nada = await visitante("GET", "/api/v1/public/pages/naoexiste/pix/brcode", espera=404)
    assert sem.json()["detail"] == nada.json()["detail"]
    pix = {"enabled": True, "keyType": "cnpj", "key": "11.222.333/0001-81", "suggestedAmounts": ["10", "25.5"]}
    guardado = (await dono.remendar({"pix": pix}))["pix"]
    assert (await dono.publica(dono.slug))["pix"]["suggestedAmounts"] == guardado["suggestedAmounts"]
    assert len(guardado["suggestedAmounts"]) == 2
    r = (await visitante("GET", rota + "?valor=12.50", espera=200)).json()
    assert "540512.50" in r["payload"] and "011411222333000181" in r["payload"] and "<svg" in r["qrSvg"]
    for ruim in ("0", "-1", "abc", "1.234", "99999999999"):
        await visitante("GET", f"{rota}?valor={ruim}", espera=400)
    for ruins in (["1", "2", "3", "4"], ["x"], ["-5"]):
        await dono.remendar({"pix": {"suggestedAmounts": ruins}}, 400)
    assert (await dono.remendar({"pix": {"suggestedAmounts": []}}))["pix"]["suggestedAmounts"] == []


# ---- Métricas ----


async def test_visita_conta_uma_vez_por_dia_mesmo_com_pedidos_simultaneos(core, dono, visitante):
    rota = f"/api/v1/public/pages/{dono.slug}/views"
    respostas = await asyncio.gather(*(visitante("POST", rota) for _ in range(10)))
    assert {r.status_code for r in respostas} == {202}
    await visitante.de("203.0.113.8")("POST", rota + "?origem=instagram", espera=202)
    metricas = (await dono("GET", "/api/v1/my/analytics", espera=200)).json()
    assert [v["count"] for v in metricas["views"]] == [2]
    linha = await core.pool.fetchrow("SELECT * FROM view_event LIMIT 1")
    assert "203.0.113" not in str(dict(linha))


async def test_dia_vira_a_meia_noite_de_sao_paulo(core, dono, visitante, monkeypatch):
    noite = agora().replace(year=2026, month=7, day=9, hour=2, minute=30)  # 23h30 do dia 8 em São Paulo
    monkeypatch.setattr(core, "now", lambda: noite)
    await visitante("POST", f"/api/v1/public/pages/{dono.slug}/views", espera=202)
    assert await core.pool.fetchval("SELECT event_day FROM view_event") == date(2026, 7, 8)


async def test_origens_e_comparacao_so_no_plano_pago(core, dono, visitante):
    for i, origem in enumerate(("instagram", "instagram", "qr", "<script>")):
        await visitante.de(f"198.51.100.{i}")("POST", f"/api/v1/public/pages/{dono.slug}/views?origem={origem}")
    m = (await dono("GET", "/api/v1/my/analytics", espera=200)).json()
    assert m["sources"] == [] and m["previous"] is None
    await dar_plano(core, dono.id, Plan.PRO)
    m = (await dono("GET", "/api/v1/my/analytics", espera=200)).json()
    assert m["sources"][0] == {"source": "instagram", "count": 2}
    assert {s["source"] for s in m["sources"]} == {"instagram", "qr", "outros"}


async def test_clique_so_conta_em_link_no_ar(core, dono, visitante):
    grupo = await dono.grupo()
    ligado, desligado = await dono.link(grupo), await dono.link(grupo)
    await dono("PATCH", f"/api/v1/my/links/{desligado['id']}", {"enabled": False}, espera=200)
    for link in (ligado, desligado):
        await visitante("POST", f"/api/v1/public/pages/{dono.slug}/links/{link['id']}/clicks", espera=202)
    assert [str(r["link_id"]) for r in await core.pool.fetch("SELECT link_id FROM click_event")] == [ligado["id"]]
    await dono("DELETE", f"/api/v1/my/links/{ligado['id']}", espera=204)
    assert await core.pool.fetchval("SELECT count(*) FROM click_event") == 0
