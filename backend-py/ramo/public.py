"""A página pública e o que o visitante faz nela."""

from starlette.responses import Response

from . import analytics, links, open_now, pages, pix, plans, qr, theme, vcard
from .errors import bad_request, forbidden, not_found
from .responses import JsonResponse
from .text import blank, zone_or_default
from .validation import Schema, Text, body, parse_uuid

UNLOCK = Schema(code=Text("é obrigatório", max=32, size="é longo demais"))
UM_DIA = {"cache-control": "public, max-age=86400"}


async def published_page(con, slug: str):
    """Página inexistente, fechada, suspensa ou de conta bloqueada dão a mesma resposta: não se descobre qual é qual."""
    page = await con.fetchrow(f"SELECT p.* FROM page p WHERE p.slug = $1 AND {pages.ON_AIR}", slug)
    if page is None:
        raise not_found("Página não encontrada.")
    return page


async def get_page(request):
    core = request.app.state.core
    async with core.pool.acquire() as con:
        page = await published_page(con, request.path_params["slug"])
        return JsonResponse(await view(core, con, page))


async def view(core, con, page) -> dict:
    agora = core.now()
    agora_na_pagina = agora.astimezone(zone_or_default(page["opennow_timezone"]))
    paga = (await plans.plan_of(core, con, page["user_id"])).paid
    grupos = [(g, [r for r in rs if r["enabled"] and is_visible(r, agora)]) for g, rs in
              await links.grouped(con, page["id"])]  # fmt: skip
    tem_pix, tem_vcard, tem_google = page["pix_enabled"], page["vcard_enabled"], page["google_enabled"]
    em_pausa = page["pause_enabled"] and (page["pause_until"] is None or agora_na_pagina.date() <= page["pause_until"])
    return {
        "slug": page["slug"],
        "displayName": page["display_name"],
        "bio": page["bio"],
        "avatarUrl": page["avatar_url"],
        "theme": theme.public_view(page, paga),
        "openNow": open_now.compute(
            page["opennow_enabled"],
            page["opennow_timezone"],
            await pages.hours(con, page["id"]),
            agora_na_pagina,
        ),
        "pix": {
            "enabled": tem_pix,
            "keyType": page["pix_key_type"] if tem_pix else None,
            "key": page["pix_key"] if tem_pix else None,
            "merchantName": page["pix_merchant_name"] if tem_pix else None,
            "suggestedAmounts": pages.amounts(page) if tem_pix else [],
        },
        "vcard": {
            "enabled": tem_vcard,
            "phone": page["vcard_phone"] if tem_vcard else None,
            "email": page["vcard_email"] if tem_vcard else None,
        },
        "social": await pages.socials(con, page["id"]),
        "groups": [
            {
                "id": g["id"],
                "title": g["title"],
                "collapsible": g["collapsible"],
                "layout": g["layout"],
                "links": [_link_view(r) for r in visiveis],
            }
            for g, visiveis in grupos
            if visiveis
        ],
        "seoTitle": page["seo_title"] if paga else None,
        "seoDescription": page["seo_description"] if paga else None,
        "pause": {
            "active": em_pausa,
            "message": page["pause_message"] if em_pausa else None,
            "until": page["pause_until"] if em_pausa else None,
        },
        "google": {
            "enabled": tem_google,
            "rating": page["google_rating"] if tem_google else None,
            "reviewUrl": page["google_review_url"] if tem_google else None,
        },
        "contactCapture": {"enabled": page["contact_capture_enabled"]},
        "branding": not paga,
    }


def is_visible(link, now) -> bool:
    """Dentro da janela de publicação."""
    publica, expira = link["publish_at"], link["expire_at"]
    return (publica is None or now >= publica) and (expira is None or now < expira)


def _link_view(r) -> dict:
    trancado = r["lock_code_hash"] is not None
    return {
        "id": r["id"],
        "title": r["title"],
        "url": None if trancado else r["url"],  # a URL protegida NUNCA sai na página pública
        "emoji": r["emoji"],
        "highlighted": r["highlighted"],
        "highlightOnlyWhenOpen": r["highlight_only_when_open"],
        "badge": r["badge"],
        "imageUrl": r["image_url"],
        "appearance": r["appearance"],
        "kind": r["kind"],
        "body": r["body"],
        "priceCents": r["price_cents"],
        "embedEnabled": r["embed_enabled"],
        "locked": trancado,
        "lockHint": r["lock_hint"],
    }


async def register_view(request):
    core = request.app.state.core
    page = await published_page(core.pool, request.path_params["slug"])
    await analytics.record_view(
        core, page["id"], request.state.ip, request.headers.get("user-agent"), request.query_params.get("origem")
    )
    return Response(status_code=202)


async def register_click(request):
    core, link_id = request.app.state.core, parse_uuid(request.path_params["link_id"])
    page = await published_page(core.pool, request.path_params["slug"])
    link = await links.find_link(core.pool, page["id"], link_id)
    if link is None:
        raise not_found("Link não encontrado.")
    # Bloco de texto não tem destino. Produto também não tem URL, mas o clique vale: o botão de pedido
    # monta o endereço do WhatsApp no navegador.
    sem_destino = link["url"] is None and link["kind"] != "produto"
    if link["enabled"] and not sem_destino and is_visible(link, core.now()):
        await analytics.record_click(core, page["id"], link_id, request.state.ip, request.headers.get("user-agent"))
    return Response(status_code=202)


async def unlock(request):
    core, link_id = request.app.state.core, parse_uuid(request.path_params["link_id"])
    req = await body(request, UNLOCK)
    page = await published_page(core.pool, request.path_params["slug"])
    link = await links.find_link(core.pool, page["id"], link_id)
    if link is None or not link["enabled"] or not is_visible(link, core.now()) or link["lock_code_hash"] is None:
        raise not_found("Link não encontrado.")
    if not links.lock_matches(page["id"], req.code, link["lock_code_hash"]):
        raise forbidden("Código não confere.")
    return JsonResponse({"url": link["url"]})


async def qr_code(request):
    core = request.app.state.core
    page = await published_page(core.pool, request.path_params["slug"])
    url = f"{core.cfg.base}/{page['slug']}?o=qr"  # separa as visitas do QR nas métricas
    formato = (request.query_params.get("format") or "svg").lower()
    if formato == "png":
        return Response(await core.in_images(qr.png, url), media_type="image/png", headers=UM_DIA)
    if formato == "svg":
        return Response(await core.in_images(qr.svg, url), headers=UM_DIA | {"content-type": "image/svg+xml"})
    raise bad_request("Formato inválido. Use svg ou png.")


async def get_vcard(request):
    core = request.app.state.core
    page = await published_page(core.pool, request.path_params["slug"])
    if not page["vcard_enabled"]:
        raise not_found("Contato não disponível.")
    cartao = vcard.build(
        page["display_name"], page["vcard_phone"], page["vcard_email"], f"{core.cfg.base}/{page['slug']}"
    )
    return Response(
        cartao,
        media_type="text/vcard",
        headers={"content-disposition": f'attachment; filename="{page["slug"]}.vcf"'},
    )


async def pix_code(request):
    core = request.app.state.core
    page = await published_page(core.pool, request.path_params["slug"])
    if not page["pix_enabled"] or blank(page["pix_key"]):
        # Igual a página inexistente: não revela se a página tem Pix.
        raise not_found("Página não encontrada.")
    valor = pix.parse_amount(request.query_params.get("valor"))
    recebedor = page["display_name"] if blank(page["pix_merchant_name"]) else page["pix_merchant_name"]
    codigo = pix.payload(page["pix_key_type"], page["pix_key"], recebedor, valor)
    return JsonResponse({"payload": codigo, "qrSvg": await core.in_images(qr.svg, codigo)})
