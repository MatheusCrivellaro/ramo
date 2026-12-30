"""Prévia de compartilhamento (WhatsApp, redes): HTML com Open Graph e a imagem de 1200 x 630."""

import html
import io
from functools import lru_cache
from pathlib import Path

from starlette.responses import Response

from . import domains, plans
from .errors import malformed, not_found
from .public import published_page
from .text import blank

W, H = 1200, 630
TOLDO, FAIXA, LISTRAS = 150, 96, 12
TINTA = (0x14, 0x1A, 0x3A)
AZUL = (0x23, 0x40, 0xE0)
CLARO = (0xEE, 0xF0, 0xFB)
SUAVIZACAO = 4  # desenha maior e reduz: é o antisserrilhado das curvas
FONTES = Path(__file__).parent / "fontes"


async def by_slug(request):
    core = request.app.state.core
    async with core.pool.acquire() as con:
        page = await published_page(con, request.path_params["slug"])
        return await _html(core, con, page, f"{core.cfg.base}/{page['slug']}")


async def by_host(request):
    core, host = request.app.state.core, request.query_params.get("host")
    if host is None:
        raise malformed()
    async with core.pool.acquire() as con:
        servido = await domains.served_by(core, con, host)
        if servido is None:
            raise not_found("Página não encontrada.")
        return await _html(core, con, await published_page(con, servido[1]), "https://" + servido[0])


async def image(request):
    core = request.app.state.core
    page = await published_page(core.pool, request.path_params["slug"])
    png = await core.in_images(render, page, f"{core.cfg.base_sem_protocolo}/{page['slug']}")
    return Response(png, media_type="image/png", headers={"cache-control": "public, max-age=3600"})


async def _html(core, con, page, url: str) -> Response:
    paga = (await plans.plan_of(core, con, page["user_id"])).paid
    titulo = page["seo_title"] if paga and not blank(page["seo_title"]) else page["display_name"]
    if paga and not blank(page["seo_description"]):
        descricao = page["seo_description"]
    elif not blank(page["bio"]):
        descricao = page["bio"]
    else:
        descricao = f"Links, horário e contato de {page['display_name']}."
    t, d, u = _esc(titulo), _esc(descricao), _esc(url)
    img = _esc(f"{core.cfg.base}/api/v1/public/share/{page['slug']}/imagem.png")
    return Response(
        f"""<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>{t}</title>
<meta name="description" content="{d}">
<link rel="canonical" href="{u}">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR">
<meta property="og:title" content="{t}"><meta property="og:description" content="{d}">
<meta property="og:url" content="{u}"><meta property="og:image" content="{img}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
</head><body><h1>{t}</h1><p>{d}</p><a href="{u}">{u}</a></body></html>""",
        media_type="text/html",
        headers={"cache-control": "public, max-age=300"},
    )


def _esc(s: str) -> str:
    return html.escape(s).replace("&#x27;", "&#39;")


# ---- Imagem ----


def render(page, address: str) -> bytes:
    from PIL import Image, ImageDraw

    img = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(img)
    capa = page["theme_cover"]
    destaque = _cor(page["theme_accent_color"], AZUL)
    if capa and capa["type"] == "toldo":
        _toldo(img, _cores_do_toldo(capa, destaque))
    else:
        _faixa(img, d, capa, destaque)

    nome = page["display_name"]
    fonte = next(
        (f for t in range(112, 56, -4) if (f := _fonte("ExtraBold", t)).getlength(nome) <= W - 160),
        _fonte("ExtraBold", 56),
    )
    _centro(d, _cortar(fonte, nome, W - 160), 355, fonte, TINTA)
    if not blank(page["bio"]):
        fonte = _fonte("Medium", 36)
        _centro(d, _cortar(fonte, " ".join(page["bio"].split()), W - 200), 422, fonte, (0x4A, 0x50, 0x78))

    fonte = _fonte("ExtraBold", 38)
    largura = fonte.getlength(address)
    _etiqueta(img, (W - largura) / 2 - 40, 490, largura + 80, 84, destaque)
    _centro(d, address, 545, fonte, TINTA if _luminancia(destaque) > 0.3 else "white")

    saida = io.BytesIO()
    img.save(saida, "PNG")
    return saida.getvalue()


@lru_cache(maxsize=24)
def _fonte(peso: str, tamanho: int):
    from PIL import ImageFont

    return ImageFont.truetype(str(FONTES / f"Gabarito-{peso}.ttf"), tamanho, layout_engine=ImageFont.Layout.BASIC)


def _centro(d, texto: str, base: int, fonte, cor) -> None:
    d.text((W / 2 - fonte.getlength(texto) / 2, base), texto, fill=cor, font=fonte, anchor="ls")


def _cortar(fonte, s: str, largura: int) -> str:
    if fonte.getlength(s) <= largura:
        return s
    fim = len(s)
    while fim > 1 and fonte.getlength(s[:fim].rstrip() + "…") > largura:
        fim -= 1
    return s[:fim].rstrip() + "…"


def _faixa(img, d, capa, destaque) -> None:
    cores = capa and capa.get("cores")
    if not cores or len(cores) != 2:
        cor = destaque if not capa or capa.get("cor") is None else _cor(capa["cor"], destaque)
        d.rectangle((0, 0, W - 1, FAIXA - 1), fill=cor)
        return
    de, ate = (_cor(c, destaque) for c in cores)
    for x in range(W):
        k = x / W
        d.line((x, 0, x, FAIXA - 1), fill=tuple(round(a + (b - a) * k) for a, b in zip(de, ate)))


def _toldo(img, cores) -> None:
    from PIL import Image, ImageDraw

    s, passo = SUAVIZACAO, W // LISTRAS
    altura = TOLDO + passo // 2 + 12

    def ondas(cor, quais, desce: int, alfa: int) -> None:
        mascara = Image.new("L", (W * s, altura * s), 0)
        m = ImageDraw.Draw(mascara)
        for i in quais:
            x0, x1 = i * passo * s, (i + 1) * passo * s - 1
            topo, base = (TOLDO - passo // 2 + desce) * s, (TOLDO + passo // 2 + desce) * s - 1
            if not desce:
                m.rectangle((x0, 0, x1, TOLDO * s), fill=alfa)
            m.pieslice((x0, topo, x1, base), 0, 180, fill=alfa)
        img.paste(cor, (0, 0), mascara.resize((W, altura), Image.Resampling.BOX))

    ondas(TINTA, range(LISTRAS), 10, 28)  # sombra
    ondas(cores[0], range(0, LISTRAS, 2), 0, 255)
    ondas(cores[1], range(1, LISTRAS, 2), 0, 255)


def _etiqueta(img, x: float, y: float, largura: float, altura: float, cor) -> None:
    from PIL import Image, ImageDraw

    s, esquerda = SUAVIZACAO, int(x)
    tela = Image.new("L", ((int(largura) + 3) * s, int(altura) * s), 0)
    inicio = (x - esquerda) * s
    ImageDraw.Draw(tela).rounded_rectangle((inicio, 0, inicio + largura * s - 1, altura * s - 1), 14 * s, fill=255)
    img.paste(cor, (esquerda, int(y)), tela.resize((int(largura) + 3, int(altura)), Image.Resampling.BOX))


def _cores_do_toldo(capa, destaque):
    cores = capa.get("cores")
    if not cores or len(cores) != 2:
        return destaque, CLARO
    segunda = _cor(cores[1], CLARO)
    # Listra branca sumiria no fundo branco.
    return _cor(cores[0], TINTA), CLARO if _luminancia(segunda) > 0.95 else segunda


def _cor(hexa: str | None, reserva):
    try:
        n = int((hexa or "").removeprefix("#"), 16)
        return n >> 16 & 255, n >> 8 & 255, n & 255
    except ValueError:
        return reserva


def _luminancia(cor) -> float:
    r, g, b = (v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in (c / 255 for c in cor))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
