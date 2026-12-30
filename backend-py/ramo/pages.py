"""A página do dono: leitura e edição pelo painel."""

from datetime import time
from decimal import ROUND_HALF_UP, Decimal
from uuid import UUID, uuid4

from . import pix, theme
from .core import user_id
from .errors import bad_request, forbidden, not_found
from .open_now import DIAS, MEIA_NOITE
from .responses import JsonResponse
from .text import blank, blank_to_none, parse_zone, safe_http_url, trim
from .validation import MISSING, Bool, Day, Int, ListOf, Number, Schema, Text, body

_HORA = Text("não deve ser nulo", pattern=r"([01]\d|2[0-3]):[0-5]\d", message="hora inválida (HH:mm)")

UPDATE_PAGE = Schema(
    displayName=Text(max=80, size="é longo demais"),
    bio=Text(max=500, size="é longa demais"),
    avatarUrl=Text(url=True, max=2048, size="é longa demais"),
    published=Bool(),
    theme=theme.THEME,
    openNow=Schema(enabled=Bool(), timezone=Text(max=64)),
    pix=Schema(
        enabled=Bool(),
        keyType=Text(max=20),
        key=Text(max=140),
        merchantName=Text(max=140),
        suggestedAmounts=ListOf(Text(), max=3, size="aceita no máximo 3 sugestões", nulls=True),
    ),
    vcard=Schema(enabled=Bool(), phone=Text(max=30), email=Text(max=254, email=True)),
    social=ListOf(
        Schema(platform=Text(max=40), url=Text(url=True, max=2048, size="é longa demais")),
    ),
    seoTitle=Text(max=70, size="é longo demais"),
    seoDescription=Text(max=160, size="é longa demais"),
    pause=Schema(enabled=Bool(), message=Text(max=200, size="é longa demais"), until=Day(tristate=True)),
    google=Schema(
        enabled=Bool(),
        rating=Number(tristate=True),
        reviewUrl=Text(url=True, max=2048, size="é longa demais"),
    ),
    contactCapture=Schema(enabled=Bool()),
)
UPDATE_HOURS = Schema(
    hours=ListOf(
        Schema(dayOfWeek=Int("não deve ser nulo", min=1, max=7), opensAt=_HORA, closesAt=_HORA),
        "não deve ser nulo",
    )
)


# Um erro aqui manda o dinheiro dos clientes para outra pessoa: a equipe pode ligar e desligar, não trocar.
PIX_DO_DONO = ("pix_key", "pix_key_type", "pix_merchant_name")


async def get_page(request):
    async with request.app.state.core.pool.acquire() as con:
        return JsonResponse(await view(con, await own_page(con, user_id(request))))


async def update_page(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, UPDATE_PAGE)
    async with core.tx() as con:
        page = await own_page(con, dono, lock=True)
        mudou = _changes(page, req)
        if getattr(request.state, "admin", None) and any(
            coluna in mudou and (mudou[coluna] or None) != page[coluna]
            for coluna in (PIX_DO_DONO if page["pix_key"] else PIX_DO_DONO[:1])  # sem chave, o resto não vale nada
        ):
            raise forbidden("Só o dono da página muda a chave Pix e o nome de quem recebe.")
        if mudou:
            mudou["updated_at"] = core.now()
            colunas = ", ".join(f"{coluna} = ${i}" for i, coluna in enumerate(mudou, 2))
            await con.execute(f"UPDATE page SET {colunas} WHERE id = $1", page["id"], *mudou.values())
        if req.social is not None:  # ausente: não mexe; lista: substitui
            await _replace_socials(con, page["id"], req.social)
        return JsonResponse(await view(con, await own_page(con, dono)))


async def update_hours(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, UPDATE_HOURS)
    async with core.tx() as con:
        page = await own_page(con, dono, lock=True)
        novos = []
        for h in req.hours:
            abre, fecha = time.fromisoformat(h.opensAt), time.fromisoformat(h.closesAt)
            # Fechar antes da hora de abrir é fechar no dia seguinte. 00:00 às 00:00 é o dia todo.
            if fecha == abre != MEIA_NOITE:
                dia = DIAS[h.dayOfWeek].capitalize()
                raise bad_request(
                    f"{dia}: a hora de fechar está igual à de abrir. Para o dia todo, use 00:00 às 00:00."
                )
            novos.append((uuid4(), page["id"], h.dayOfWeek, abre, fecha))
        await con.execute("DELETE FROM business_hours WHERE page_id = $1", page["id"])
        await con.executemany(
            "INSERT INTO business_hours (id, page_id, day_of_week, opens_at, closes_at) VALUES ($1, $2, $3, $4, $5)",
            novos,
        )
        return JsonResponse(await view(con, page))


# O que o público pode ver, para uma consulta em que a página se chama `p`. Toda leitura pública passa por aqui.
ON_AIR = """p.published AND p.suspended_at IS NULL
            AND NOT EXISTS (SELECT 1 FROM app_user bu WHERE bu.id = p.user_id AND bu.blocked_at IS NOT NULL)"""


async def own_page(con, owner: UUID, lock: bool = False):
    page = await con.fetchrow("SELECT * FROM page WHERE user_id = $1" + (" FOR UPDATE" if lock else ""), owner)
    if page is None:
        raise not_found("Página não encontrada.")
    return page


async def socials(con, page_id: UUID) -> list[dict]:
    linhas = await con.fetch("SELECT platform, url FROM social_link WHERE page_id = $1 ORDER BY position", page_id)
    return [dict(r) for r in linhas]


async def hours(con, page_id: UUID) -> list:
    return await con.fetch(
        """SELECT day_of_week, opens_at, closes_at FROM business_hours
           WHERE page_id = $1 ORDER BY day_of_week, opens_at""",
        page_id,
    )


def amounts(page) -> list[str]:
    return page["pix_suggested_amounts"].split(",") if page["pix_suggested_amounts"] else []


async def view(con, page) -> dict:
    return {
        "slug": page["slug"],
        "displayName": page["display_name"],
        "bio": page["bio"],
        "avatarUrl": page["avatar_url"],
        "published": page["published"],
        "suspended": {
            "at": page["suspended_at"],
            "reason": page["suspended_reason"],
            "contested": page["appealed_at"] is not None,
        }
        if page["suspended_at"]
        else None,
        "theme": theme.view(page),
        "openNow": {"enabled": page["opennow_enabled"], "timezone": page["opennow_timezone"]},
        "pix": {
            "enabled": page["pix_enabled"],
            "keyType": page["pix_key_type"],
            "key": page["pix_key"],
            "merchantName": page["pix_merchant_name"],
            "suggestedAmounts": amounts(page),
        },
        "vcard": {"enabled": page["vcard_enabled"], "phone": page["vcard_phone"], "email": page["vcard_email"]},
        "social": await socials(con, page["id"]),
        "hours": [
            {
                "dayOfWeek": h["day_of_week"],
                "opensAt": f"{h['opens_at']:%H:%M}",
                "closesAt": f"{h['closes_at']:%H:%M}",
            }
            for h in await hours(con, page["id"])
        ],
        "seoTitle": page["seo_title"],
        "seoDescription": page["seo_description"],
        "pause": {
            "enabled": page["pause_enabled"],
            "message": page["pause_message"],
            "until": page["pause_until"],
        },
        "google": {
            "enabled": page["google_enabled"],
            "rating": page["google_rating"],
            "reviewUrl": page["google_review_url"],
        },
        "contactCapture": {"enabled": page["contact_capture_enabled"]},
    }


async def _replace_socials(con, page_id: UUID, redes: list) -> None:
    await con.execute("DELETE FROM social_link WHERE page_id = $1", page_id)
    validas = [r for r in redes if r.platform is not None and not blank(r.url)]
    await con.executemany(
        "INSERT INTO social_link (id, page_id, platform, url, position) VALUES ($1, $2, $3, $4, $5)",
        [(uuid4(), page_id, r.platform, r.url, i) for i, r in enumerate(validas)],
    )


def _changes(page, req) -> dict:
    """Colunas de `page` a gravar. Campo ausente (ou null, fora os que aceitam null) não muda."""
    mudou: dict = {}

    def guardar(coluna: str, valor) -> None:
        if valor is not None:
            mudou[coluna] = valor

    def guardar_texto(coluna: str, valor: str | None) -> None:
        """Texto vazio apaga."""
        if valor is not None:
            mudou[coluna] = blank_to_none(valor)

    def fica(coluna: str):
        return mudou.get(coluna, page[coluna])

    if not blank(req.displayName):
        mudou["display_name"] = trim(req.displayName)
    guardar("bio", req.bio)
    guardar_texto("avatar_url", req.avatarUrl)
    guardar("published", req.published)
    # SEO fica guardado em qualquer plano; a página pública só aplica a partir do Pro.
    guardar_texto("seo_title", req.seoTitle)
    guardar_texto("seo_description", req.seoDescription)
    mudou |= theme.changes(req.theme)

    if (o := req.openNow) is not None:
        guardar("opennow_enabled", o.enabled)
        if o.timezone is not None and parse_zone(o.timezone) is None:
            raise bad_request("Fuso horário inválido.")
        guardar("opennow_timezone", o.timezone)

    if (p := req.pix) is not None:
        guardar("pix_enabled", p.enabled)
        if p.keyType is not None:
            mudou["pix_key_type"] = pix.canonical_type(p.keyType)
        if p.key is not None:
            mudou["pix_key"] = blank_to_none(trim(p.key))
        guardar_texto("pix_merchant_name", p.merchantName)
        if p.suggestedAmounts is not None:
            mudou["pix_suggested_amounts"] = pix.amounts_csv(p.suggestedAmounts)
        if fica("pix_enabled"):
            pix.validate_key(fica("pix_key_type"), fica("pix_key"))

    if (v := req.vcard) is not None:
        guardar("vcard_enabled", v.enabled)
        guardar("vcard_phone", v.phone)
        guardar("vcard_email", v.email)

    if (a := req.pause) is not None:
        guardar("pause_enabled", a.enabled)
        guardar_texto("pause_message", a.message)
        if a.until is not MISSING:
            mudou["pause_until"] = a.until

    if (g := req.google) is not None:
        guardar("google_enabled", g.enabled)
        if g.rating is not MISSING:
            mudou["google_rating"] = _rating(g.rating)
        # Barreira dupla (invariante do projeto): a URL é conferida no corpo e de novo aqui.
        if not blank(g.reviewUrl) and not safe_http_url(g.reviewUrl):
            raise bad_request("A URL deve começar com http:// ou https://.")
        guardar_texto("google_review_url", g.reviewUrl)
        if fica("google_enabled") and (fica("google_rating") is None or fica("google_review_url") is None):
            raise bad_request("Informe a nota e o link do seu perfil no Google.")

    if req.contactCapture is not None:
        guardar("contact_capture_enabled", req.contactCapture.enabled)
    return mudou


def _rating(nota: Decimal | None) -> Decimal | None:
    if nota is None:
        return None
    if not 0 <= nota <= 5:
        raise bad_request("A nota deve estar entre 0 e 5.")
    return nota.quantize(Decimal("0.1"), ROUND_HALF_UP)
