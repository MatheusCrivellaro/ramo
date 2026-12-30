"""Grupos, links, blocos de texto, produtos e a trava por código."""

import asyncio

import pytest
from conftest import dar_plano

from ramo.plans import Plan


async def _patch(dono, link, corpo, espera=200):
    return (await dono("PATCH", f"/api/v1/my/links/{link['id']}", corpo, espera=espera)).json()


@pytest.mark.parametrize(
    "ruim",
    ["javascript:alert(1)", "data:text/html,x", "/relativo", "https://a.com/" + "x" * 2100],
    ids=lambda u: u[:20],
)
async def test_endereco_perigoso_e_recusado_em_todo_lugar(dono, ruim):
    grupo = await dono.grupo()
    await dono.link(grupo, 400, url=ruim)
    await dono.link(grupo, 400, imageUrl=ruim)
    link = await dono.link(grupo, imageUrl="https://a.com/i.png", appearance="miniatura")
    assert link["imageUrl"] == "https://a.com/i.png" and link["appearance"] == "miniatura"
    await _patch(dono, link, {"url": ruim}, 400)
    await dono.remendar({"avatarUrl": ruim}, 400)
    await dono.remendar({"social": [{"platform": "instagram", "url": ruim}]}, 400)


async def test_layout_do_grupo(dono):
    grupo = await dono.grupo()
    r = await dono("PATCH", f"/api/v1/my/groups/{grupo}", {"layout": "grade-2"}, espera=200)
    assert r.json()["layout"] == "grade-2"
    await dono("PATCH", f"/api/v1/my/groups/{grupo}", {"layout": "espiral"}, espera=400)


async def test_ordenar_numera_por_grupo(dono):
    grupos = [await dono.grupo(), await dono.grupo()]
    a, b = [[(await dono.link(g))["id"] for _ in range(3)] for g in grupos]
    ordem = [b[2], a[1], a[0], b[0], a[2], b[1]]  # como o painel manda: tudo em uma lista só
    await dono("PATCH", "/api/v1/my/links/reorder", {"orderedIds": ordem}, espera=204)
    lidos = (await dono("GET", "/api/v1/my/groups", espera=200)).json()
    assert [[x["id"] for x in g["links"]] for g in lidos] == [[a[1], a[0], a[2]], [b[2], b[0], b[1]]]
    assert [[x["position"] for x in g["links"]] for g in lidos] == [[0, 1, 2]] * 2


async def test_link_que_entra_fica_por_ultimo(dono):
    """Criado depois de uma exclusão, ou vindo de outro grupo."""
    grupo, outro = await dono.grupo(), await dono.grupo()
    a, b, _ = [await dono.link(grupo, title=t) for t in "abc"]
    await dono("DELETE", f"/api/v1/my/links/{a['id']}", espera=204)
    await dono.link(grupo, title="d")
    await _patch(dono, b, {"groupId": outro})
    await _patch(dono, b, {"groupId": grupo})
    [g, _] = (await dono("GET", "/api/v1/my/groups", espera=200)).json()
    assert [x["title"] for x in g["links"]] == ["c", "d", "b"]


async def test_ninguem_mexe_no_que_e_de_outra_conta(dono, criar_conta):
    outra = await criar_conta("outraconta")
    grupo = await dono.grupo()
    link = await dono.link(grupo)
    for metodo, rota, corpo in (
        ("PATCH", f"links/{link['id']}", {"title": "invadido"}),
        ("DELETE", f"links/{link['id']}", None),
        ("PATCH", f"groups/{grupo}", {"title": "invadido"}),
        ("DELETE", f"groups/{grupo}", None),
    ):
        await outra(metodo, f"/api/v1/my/{rota}", corpo, espera=404)
    await outra.link(grupo, 404)
    # Mover um link próprio para o grupo de outra pessoa também não.
    proprio = await outra.link(await outra.grupo())
    await _patch(outra, proprio, {"groupId": grupo}, 404)
    assert [g["title"] for g in (await dono("GET", "/api/v1/my/groups")).json()] != ["invadido"]


async def test_video_embutido(dono):
    grupo = await dono.grupo()
    link = await dono.link(grupo, url="https://youtu.be/dQw4w9WgXcQ", embedEnabled=True)
    assert link["embedEnabled"] is True
    assert (await dono.publica(dono.slug))["groups"][0]["links"][0]["embedEnabled"] is True
    assert (await _patch(dono, link, {"embedEnabled": False}))["embedEnabled"] is False
    texto = await dono.link(grupo, kind="texto", body="oi", embedEnabled=True)
    assert texto["embedEnabled"] is False


async def test_bloco_de_texto(dono):
    grupo = await dono.grupo()
    texto = await dono.link(grupo, kind="texto", title="Aviso", body="Fechado na segunda")
    assert texto["url"] is None and texto["body"] == "Fechado na segunda"
    assert (await dono.link(grupo, body="ignorado"))["body"] is None
    await _patch(dono, texto, {"body": " "}, 400)
    await dono.link(grupo, 400, kind="texto", body="")


async def test_produto(dono, visitante, core):
    grupo = await dono.grupo()
    for ruim in (None, 0, -5):
        await dono.link(grupo, 400, kind="produto", priceCents=ruim)
    produto = await dono.link(grupo, kind="produto", title="Bolo", priceCents=4500)
    assert (await _patch(dono, produto, {"priceCents": 5000}))["priceCents"] == 5000
    comum = await dono.link(grupo)
    assert (await _patch(dono, comum, {"priceCents": 100}))["priceCents"] is None
    publico = (await dono.publica(dono.slug))["groups"][0]["links"][0]
    assert (publico["kind"], publico["priceCents"]) == ("produto", 5000)
    await visitante("POST", f"/api/v1/public/pages/{dono.slug}/links/{produto['id']}/clicks", espera=202)
    assert await core.pool.fetchval("SELECT count(*) FROM click_event") == 1


async def test_limite_de_produtos_diz_qual_plano_resolve(dono):
    grupo = await dono.grupo()
    maximo = Plan.GRATIS.max_products
    corpo = {"groupId": grupo, "title": "P", "kind": "produto", "priceCents": 100}
    # Todos ao mesmo tempo: a trava na página segura o limite.
    respostas = await asyncio.gather(*(dono("POST", "/api/v1/my/links", corpo) for _ in range(maximo + 4)))
    assert sorted(r.status_code for r in respostas) == [201] * maximo + [402] * 4
    assert next(r for r in respostas if r.status_code == 402).json()["plano"] == "PRO"


async def test_agendar_e_do_pro_mas_a_data_antiga_sai_em_qualquer_plano(core, dono):
    grupo = await dono.grupo()
    data, outra = "2040-01-01T00:00:00Z", "2041-01-01T00:00:00Z"
    corpo = {"groupId": grupo, "title": "Promo", "url": "https://a.com", "publishAt": data}
    assert (await dono("POST", "/api/v1/my/links", corpo, espera=402)).json()["plano"] == "PRO"
    link = await dono.link(grupo)
    await _patch(dono, link, {"expireAt": data}, 402)
    # O editor manda as datas vazias em todo salvamento: isso não pode barrar o resto.
    assert (await _patch(dono, link, {"title": "Novo", "publishAt": None, "expireAt": None}))["title"] == "Novo"

    await dar_plano(core, dono.id, Plan.PRO)
    assert (await _patch(dono, link, {"publishAt": data, "expireAt": outra}))["publishAt"] == data
    await core.pool.execute("DELETE FROM subscription")
    assert (await _patch(dono, link, {"title": "Outro"}))["expireAt"] == outra  # não enviado, não muda
    assert (await _patch(dono, link, {"publishAt": None}))["publishAt"] is None
    assert (await _patch(dono, link, {"expireAt": None}))["expireAt"] is None
    await _patch(dono, link, {"expireAt": data}, 402)


# ---- Trava por código ----


@pytest.fixture
async def trancado(core, dono):
    link = await dono.link(await dono.grupo(), url="https://segredo.exemplo/x")
    trava = {"lockCode": "cupom10", "lockHint": "no post"}
    await _patch(dono, link, trava, 402)  # recurso do plano Pro
    await dar_plano(core, dono.id, Plan.PRO)
    assert (await _patch(dono, link, trava))["locked"] is True
    link["rota"] = f"/api/v1/public/pages/{dono.slug}/links/{link['id']}/unlock"
    return link


async def test_endereco_trancado_e_codigo_nao_vazam(dono, trancado):
    publica = await dono("GET", f"/api/v1/public/pages/{dono.slug}", espera=200)
    painel = await dono("GET", "/api/v1/my/groups", espera=200)
    exportado = await dono("GET", "/api/v1/my/account/export", espera=200)
    assert "segredo.exemplo" not in publica.text
    link = publica.json()["groups"][0]["links"][0]
    assert link["locked"] is True and link["lockHint"] == "no post" and link["url"] is None
    for r in (publica, painel, exportado):
        assert "cupom10" not in r.text and "hash" not in r.text.lower()


async def test_destrancar(visitante, trancado):
    ok = await visitante("POST", trancado["rota"], {"code": " cupom10 "}, espera=200)
    assert ok.json() == {"url": "https://segredo.exemplo/x"}
    errado = await visitante("POST", trancado["rota"], {"code": "chute"}, espera=403)
    assert "segredo.exemplo" not in errado.text


async def test_destrancar_so_na_propria_pagina_e_so_link_trancado(dono, visitante, criar_conta, trancado):
    await criar_conta("outrapagina", publicada=True)
    rota = trancado["rota"].replace(dono.slug, "outrapagina")
    await visitante("POST", rota, {"code": "cupom10"}, espera=404)
    assert (await _patch(dono, trancado, {"lockCode": ""}))["locked"] is False
    await visitante("POST", trancado["rota"], {"code": "cupom10"}, espera=404)
    await _patch(dono, trancado, {"lockCode": "12"}, 400)


async def test_grupo_novo_depois_de_excluir_fica_por_ultimo(dono):
    a, b, c = [await dono.grupo(title=t) for t in "abc"]
    await dono("DELETE", f"/api/v1/my/groups/{a}", espera=204)
    d = await dono.grupo(title="d")
    lidos = (await dono("GET", "/api/v1/my/groups", espera=200)).json()
    assert [g["id"] for g in lidos] == [b, c, d]


async def test_mudancas_simultaneas_na_secao_nao_se_apagam(dono):
    for i in range(5):
        grupo = await dono.grupo()
        caminho = f"/api/v1/my/groups/{grupo}"
        await asyncio.gather(
            dono("PATCH", caminho, {"title": f"Nome {i}"}, espera=200),
            dono("PATCH", caminho, {"collapsible": True}, espera=200),
        )
        final = next(g for g in (await dono("GET", "/api/v1/my/groups")).json() if g["id"] == grupo)
        assert (final["title"], final["collapsible"]) == (f"Nome {i}", True)


async def test_mudar_um_item_enquanto_ele_e_apagado_nao_da_erro_interno(dono):
    grupo = await dono.grupo()
    for i in range(8):
        link = await dono.link(grupo)
        caminho = f"/api/v1/my/links/{link['id']}"
        mudou, apagou = await asyncio.gather(dono("PATCH", caminho, {"title": f"N{i}"}), dono("DELETE", caminho))
        assert mudou.status_code in (200, 404) and apagou.status_code == 204
