"""Métricas sem cookie: visitas e cliques contados uma vez por visitante e por dia (LGPD)."""

import hashlib
from datetime import date, timedelta
from uuid import UUID, uuid4

from . import plans
from .core import user_id
from .errors import bad_request
from .pages import own_page
from .responses import JsonResponse
from .text import SAO_PAULO, blank, trim
from .validation import parse_day

SOURCES = {"direto", "instagram", "whatsapp", "facebook", "tiktok", "google", "youtube", "qr", "outros"}


def normalize_source(raw: str | None) -> str:
    """Lista fechada: nada do que o visitante manda vai parar no banco como veio."""
    if blank(raw):
        return "direto"
    origem = trim(raw).lower()
    return origem if origem in SOURCES else "outros"


def visitor_hash(ip: str | None, user_agent: str | None, salt: str, day: date) -> str:
    """Identifica o visitante só dentro do dia. O IP não é guardado em lugar nenhum."""
    return hashlib.sha256("|".join([ip or "", user_agent or "", salt, day.isoformat()]).encode()).hexdigest()


def today(core) -> date:
    return core.now().astimezone(SAO_PAULO).date()


async def record_view(core, page_id: UUID, ip: str, user_agent: str | None, source: str | None) -> None:
    dia = today(core)
    await core.pool.execute(
        """INSERT INTO view_event (id, page_id, event_day, visitor_hash, source) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT DO NOTHING""",
        uuid4(), page_id, dia, visitor_hash(ip, user_agent, core.cfg.analytics_salt, dia), normalize_source(source),
    )  # fmt: skip


async def record_click(core, page_id: UUID, link_id: UUID, ip: str, user_agent: str | None) -> None:
    dia = today(core)
    await core.pool.execute(
        """INSERT INTO click_event (id, page_id, link_id, event_day, visitor_hash) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT DO NOTHING""",
        uuid4(), page_id, link_id, dia, visitor_hash(ip, user_agent, core.cfg.analytics_salt, dia),
    )  # fmt: skip


async def count_views(con, page_id: UUID, start: date, end: date) -> int:
    return await con.fetchval(
        "SELECT count(*) FROM view_event WHERE page_id = $1 AND event_day BETWEEN $2 AND $3", page_id, start, end
    )


async def count_clicks(con, page_id: UUID, start: date, end: date) -> int:
    return await con.fetchval(
        "SELECT count(*) FROM click_event WHERE page_id = $1 AND event_day BETWEEN $2 AND $3", page_id, start, end
    )


async def read(core, con, page_id: UUID, start: date, end: date, plan: plans.Plan) -> dict:
    """Métricas do período, limitado ao histórico do plano."""
    start = max(start, today(core) - timedelta(days=plan.metrics_days - 1))
    periodo = (page_id, start, end)
    visitas = await con.fetch(
        """SELECT event_day AS date, count(*) AS count FROM view_event
           WHERE page_id = $1 AND event_day BETWEEN $2 AND $3 GROUP BY 1 ORDER BY 1""",
        *periodo,
    )
    cliques = await con.fetch(
        """SELECT event_day AS date, link_id AS "linkId", count(*) AS count FROM click_event
           WHERE page_id = $1 AND event_day BETWEEN $2 AND $3 GROUP BY 1, 2 ORDER BY 1""",
        *periodo,
    )
    origens, anterior = [], None
    if plan.paid:
        origens = await con.fetch(
            """SELECT source, count(*) AS count FROM view_event
               WHERE page_id = $1 AND event_day BETWEEN $2 AND $3 GROUP BY 1 ORDER BY 2 DESC, 1""",
            *periodo,
        )
        dias = min(max(1, (end - start).days + 1), (start - date.min).days)
        antes = (page_id, start - timedelta(days=dias), start - timedelta(days=1))
        anterior = {"views": await count_views(con, *antes), "clicks": await count_clicks(con, *antes)}
    return {
        "views": [dict(r) for r in visitas],
        "clicks": [dict(r) for r in cliques],
        "from": start,
        "to": end,
        "maxDays": plan.metrics_days,
        "sources": [dict(r) for r in origens],
        "previous": anterior,
    }


async def my_analytics(request):
    core, dono = request.app.state.core, user_id(request)
    inicio, fim = (request.query_params.get(nome) for nome in ("from", "to"))
    end = today(core) if blank(fim) else parse_day(trim(fim))
    if end.year < 2:
        end = date(2, 1, 1)
    start = end - timedelta(days=29) if blank(inicio) else parse_day(trim(inicio))
    if start > end:
        raise bad_request("O parâmetro 'from' deve ser anterior a 'to'.")
    async with core.pool.acquire() as con:
        page = await own_page(con, dono)
        plano = await plans.plan_of(core, con, dono)
        return JsonResponse(await read(core, con, page["id"], start, end, plano))
