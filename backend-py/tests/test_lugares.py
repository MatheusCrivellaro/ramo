"""Busca de endereços: o que sai para o serviço de mapas e o que volta para o painel."""

import json

from ramo import http_client


def _achado(**p):
    return {"properties": {"countrycode": "BR", **p}, "geometry": {"coordinates": [-46.56, -23.54]}}


async def test_busca_devolve_rua_numero_e_ponto(dono, monkeypatch):
    pedidos = []

    async def falso(metodo, url, **_):
        pedidos.append(url)
        rua = _achado(
            name="Rua Haddock Lobo", type="street", district="Bela Vista", city="São Paulo", state="São Paulo"
        )
        casa = _achado(street="Rua Augusta", housenumber="500", type="house", city="São Paulo")
        fora = _achado(name="Calle", type="street") | {"properties": {"countrycode": "AR", "name": "Calle"}}
        return http_client.HttpResponse(200, json.dumps({"features": [casa, casa, rua, fora]}).encode())

    monkeypatch.setattr(http_client, "request", falso)
    r = (await dono("GET", "/api/v1/my/places?q=rua augusta 500", espera=200)).json()
    assert [(p["rua"], p["numero"], p["local"]) for p in r] == [
        ("Rua Augusta", "500", "São Paulo"),
        ("Rua Haddock Lobo", None, "Bela Vista, São Paulo"),
    ]
    assert (r[0]["lat"], r[0]["lng"]) == (-23.54, -46.56)
    await dono("GET", "/api/v1/my/places?lat=-23.5&lng=-46.5", espera=200)
    assert "/reverse?" in pedidos[1]
    await dono("GET", "/api/v1/my/places?lat=nan&lng=0", espera=400)


async def test_servico_fora_do_ar_nao_derruba(dono, monkeypatch):
    async def cai(*_, **__):
        raise TimeoutError

    monkeypatch.setattr(http_client, "request", cai)
    await dono("GET", "/api/v1/my/places?q=rua itapura", espera=502)
