"""Busca de endereços no Brasil, para o item "Como chegar".

Passa pelo nosso servidor: o serviço de mapas (Photon, dados do OpenStreetMap) não vê o IP de quem procura.
Nada é guardado aqui.
"""

import json
from urllib.parse import urlencode

import h11

from . import http_client
from .core import user_id
from .errors import bad_gateway, bad_request, too_many_requests
from .responses import JsonResponse

PHOTON = "https://photon.komoot.io"
BRASIL = "-74,-34,-34,6"


async def search(request):
    """?q=texto procura; ?lat=&lng= lista o que está perto. Com os dois, o que está perto vem antes."""
    core, dono = request.app.state.core, user_id(request)
    if not core.limits.places.allow(str(dono)):
        raise too_many_requests()
    q = request.query_params.get("q", "").strip()[:200]
    ponto = _ponto(request.query_params)
    if len(q) >= 3:
        params = {"q": q, "limit": 6, "bbox": BRASIL}
        caminho = "/api/"
    elif ponto:
        params = {"limit": 6, "radius": 0.3}
        caminho = "/reverse"
    else:
        raise bad_request("Escreva a rua e o número, ou use a sua localização.")
    if ponto:
        params |= {"lat": ponto[0], "lon": ponto[1]}
    try:
        resposta = await http_client.request(
            "GET", f"{PHOTON}{caminho}?{urlencode(params)}", headers={"User-Agent": "ramo.bio"}, timeout=6
        )
        if resposta.status != 200:
            raise OSError(f"status {resposta.status}")
        achados = json.loads(resposta.body)["features"]
    except (OSError, TimeoutError, h11.ProtocolError, ValueError, KeyError) as erro:
        raise bad_gateway("A busca de endereços não respondeu. Tente de novo.") from erro
    return JsonResponse(_lugares(achados))


def _ponto(params) -> tuple[float, float] | None:
    try:
        lat, lng = float(params["lat"]), float(params["lng"])
    except (KeyError, ValueError):
        return None
    return (lat, lng) if -90 <= lat <= 90 and -180 <= lng <= 180 else None


def _lugares(achados: list) -> list[dict]:
    lugares, vistos = [], set()
    for achado in achados:
        p = achado.get("properties", {})
        if p.get("countrycode") != "BR":
            continue
        lng, lat = achado["geometry"]["coordinates"]
        rua = p.get("street") or (p.get("name") if p.get("type") == "street" else None)
        numero = p.get("housenumber")
        nome = p.get("name")
        # Muito prédio se chama "Avenida Paulista, 1578": repetido, o endereço fica confuso.
        if rua and nome and nome.startswith(rua):
            nome = None
        titulo = rua or nome
        if not titulo:
            continue
        cidade = p.get("city") or p.get("county") or (p.get("name") if p.get("type") == "city" else None)
        local = ", ".join(dict.fromkeys(v for v in (p.get("district"), cidade, p.get("state")) if v))
        chave = (titulo, numero, nome, local, p.get("postcode"))
        if chave in vistos:
            continue
        vistos.add(chave)
        lugares.append(
            {"rua": titulo, "numero": numero, "nome": nome if rua else None, "local": local, "lat": lat, "lng": lng}
        )
    return lugares
