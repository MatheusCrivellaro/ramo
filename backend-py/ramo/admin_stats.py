"""O que o admin analisa: a lista de contas e os números de todas, de um filtro, de um grupo ou de uma só.

Um único construtor de filtros (`targets`) serve à lista, aos números e às ações em massa: o que a tela mostra é
exatamente o que a ação atinge.
"""

from datetime import date, timedelta
from enum import Enum
from types import SimpleNamespace
from uuid import UUID

from . import analytics
from .errors import bad_request
from .plans import Plan, granted_level_sql, paid_level_sql
from .responses import JsonResponse
from .text import blank, trim
from .validation import Choice, Day, Int, Schema, Text, Uuid

PAGE_SIZE = 50
MAX_DAYS = 366
_DIA = "(({}) AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date"  # as colunas guardam UTC sem fuso
_PLANOS = {p.level: p.name for p in Plan}


class Situation(Enum):
    NO_AR = "(NOT bloqueada AND publicada AND NOT suspensa)"
    FORA_DO_AR = "(NOT bloqueada AND NOT publicada AND NOT suspensa)"
    SUSPENSA = "suspensa"
    BLOQUEADA = "bloqueada"


class Origin(Enum):
    PAGO = "pago > 0"
    CEDIDO = "cedido > 0"


class Activity(Enum):
    COM_VISITAS = "EXISTS"
    SEM_VISITAS = "NOT EXISTS"


_FILTROS = dict(
    q=Text(max=100, size="é longa demais"),
    plan=Choice(Plan),
    origin=Choice(Origin),
    status=Choice(Situation),
    activity=Choice(Activity),
    createdFrom=Day(),
    createdTo=Day(),
    group=Uuid(),
    account=Uuid(),
)
FILTER = Schema(**_FILTROS)
LIST = Schema(**_FILTROS, page=Int(min=1, max=100_000))
OVERVIEW = Schema(**_FILTROS, **{"from": Day(), "to": Day()})


def _query(request, schema: Schema) -> SimpleNamespace:
    return schema.parse({k: v for k, v in request.query_params.items() if not blank(v)})


def targets(core, f: SimpleNamespace) -> tuple[str, list]:
    """(SQL das contas do filtro, parâmetros). Nenhum valor recebido entra no texto do SQL."""
    valores: list = []

    def p(valor) -> str:
        valores.append(valor)
        return f"${len(valores)}"

    agora, graca = p(core.now()) + "::timestamp", p(core.cfg.grace_days) + "::int"
    onde, fora = ["true"], ["true"]
    if not blank(f.q):
        busca = trim(f.q).lower()
        for especial in "\\%_":
            busca = busca.replace(especial, "\\" + especial)
        alvo = p(f"%{busca}%")
        onde.append(f"(u.email LIKE {alvo} OR lower(u.display_name) LIKE {alvo} OR p.slug LIKE {alvo})")
    if f.createdFrom:
        onde.append(f"{_DIA.format('u.created_at')} >= {p(f.createdFrom)}")
    if f.createdTo:
        onde.append(f"{_DIA.format('u.created_at')} <= {p(f.createdTo)}")
    if f.group:
        onde.append(
            f"EXISTS (SELECT 1 FROM account_group_member m WHERE m.user_id = u.id AND m.group_id = {p(f.group)})"
        )
    if f.account:
        onde.append(f"u.id = {p(f.account)}")
    if f.activity:
        desde = p(analytics.today(core) - timedelta(days=29))
        onde.append(
            f"{f.activity.value} (SELECT 1 FROM view_event v WHERE v.page_id = p.id AND v.event_day >= {desde})"
        )
    if f.status:
        fora.append(f.status.value)
    if f.origin:
        fora.append(f.origin.value)
    if f.plan:
        fora.append(f"greatest(pago, cedido) = {p(f.plan.level)}")
    return (
        f"""SELECT *, greatest(pago, cedido) AS nivel FROM (
              SELECT u.id, u.email, u.display_name, u.created_at, u.admin_since IS NOT NULL AS admin,
                     u.blocked_at IS NOT NULL AS bloqueada, p.id AS page_id, p.slug,
                     coalesce(p.published, false) AS publicada, p.suspended_at IS NOT NULL AS suspensa,
                     {paid_level_sql("u.id", agora, graca)} AS pago, {granted_level_sql("u.id", agora)} AS cedido
              FROM app_user u LEFT JOIN page p ON p.user_id = u.id WHERE {" AND ".join(onde)}
            ) contas WHERE {" AND ".join(fora)}""",
        valores,
    )


async def ids(core, con, f: SimpleNamespace) -> list[UUID]:
    sql, valores = targets(core, f)
    return [r["id"] for r in await con.fetch(f"SELECT id FROM ({sql}) alvo ORDER BY id", *valores)]


def _status(r) -> str:
    if r["bloqueada"]:
        return "BLOQUEADA"
    if r["suspensa"]:
        return "SUSPENSA"
    return "NO_AR" if r["publicada"] else "FORA_DO_AR"


def account_row(r) -> dict:
    return {
        "id": r["id"],
        "email": r["email"],
        "displayName": r["display_name"],
        "slug": r["slug"],
        "createdAt": r["created_at"],
        "admin": r["admin"],
        "status": _status(r),
        "plan": _PLANOS[r["nivel"]],
        "paidPlan": _PLANOS[r["pago"]],
        "grantedPlan": _PLANOS[r["cedido"]],
    }


async def list_accounts(request):
    core, f = request.app.state.core, _query(request, LIST)
    sql, valores = targets(core, f)
    pagina = f.page or 1
    n = len(valores)
    async with core.pool.acquire() as con:
        total = await con.fetchval(f"SELECT count(*) FROM ({sql}) alvo", *valores)
        linhas = await con.fetch(
            f"""SELECT alvo.*, (SELECT count(*) FROM view_event v
                                WHERE v.page_id = alvo.page_id AND v.event_day >= ${n + 1}) AS visitas
                FROM ({sql}) alvo ORDER BY created_at DESC, id LIMIT {PAGE_SIZE} OFFSET ${n + 2}""",
            *valores, analytics.today(core) - timedelta(days=29), (pagina - 1) * PAGE_SIZE,
        )  # fmt: skip
    return JsonResponse(
        {
            "total": total,
            "page": pagina,
            "pageSize": PAGE_SIZE,
            "accounts": [{**account_row(r), "views30d": r["visitas"]} for r in linhas],
        }
    )


async def overview(request):
    core, f = request.app.state.core, _query(request, OVERVIEW)
    fim: date = f.to or analytics.today(core)
    inicio: date = getattr(f, "from") or fim - timedelta(days=29)
    if inicio > fim:
        raise bad_request("A data inicial deve ser anterior à final.")
    if (fim - inicio).days >= MAX_DAYS:
        raise bad_request("Escolha um período de até um ano.")
    sql, valores = targets(core, f)
    alvo, de, ate = f"WITH alvo AS MATERIALIZED ({sql})", f"${len(valores) + 1}", f"${len(valores) + 2}"
    periodo = (*valores, inicio, fim)
    async with core.pool.acquire() as con:
        t = await con.fetchrow(
            f"""{alvo} SELECT count(*) AS contas,
                  count(*) FILTER (WHERE nivel = 0) AS gratis, count(*) FILTER (WHERE nivel = 1) AS pro,
                  count(*) FILTER (WHERE nivel = 2) AS negocios,
                  count(*) FILTER (WHERE pago > 0) AS pagantes, count(*) FILTER (WHERE cedido > 0) AS cedidos,
                  count(*) FILTER (WHERE {Situation.NO_AR.value}) AS no_ar,
                  count(*) FILTER (WHERE bloqueada) AS bloqueadas, count(*) FILTER (WHERE suspensa) AS suspensas,
                  (SELECT count(*) FROM contact c JOIN alvo a ON a.page_id = c.page_id) AS contatos
                FROM alvo""",
            *valores,
        )
        cadastros = await con.fetch(
            f"""{alvo} SELECT {_DIA.format("created_at")} AS date, count(*) AS count FROM alvo
                WHERE {_DIA.format("created_at")} BETWEEN {de} AND {ate} GROUP BY 1 ORDER BY 1""",
            *periodo,
        )
        visitas, cliques = [
            await con.fetch(
                f"""{alvo} SELECT e.event_day AS date, count(*) AS count FROM {tabela} e
                    JOIN alvo a ON a.page_id = e.page_id
                    WHERE e.event_day BETWEEN {de} AND {ate} GROUP BY 1 ORDER BY 1""",
                *periodo,
            )
            for tabela in ("view_event", "click_event")
        ]
        recebido = await con.fetchval(
            f"""{alvo} SELECT coalesce(sum(y.amount_cents), 0) FROM payment y
                JOIN subscription s ON s.id = y.subscription_id JOIN alvo a ON a.id = s.user_id
                WHERE y.status = 'approved' AND NOT y.refund_pending
                  AND {_DIA.format("y.paid_at")} BETWEEN {de} AND {ate}""",
            *periodo,
        )
        campeas = await con.fetch(
            f"""{alvo} SELECT a.id, a.slug, a.display_name AS "displayName", count(*) AS views FROM view_event e
                JOIN alvo a ON a.page_id = e.page_id WHERE e.event_day BETWEEN {de} AND {ate}
                GROUP BY a.id, a.slug, a.display_name ORDER BY 4 DESC, a.slug LIMIT 10""",
            *periodo,
        )
    return JsonResponse(
        {
            "from": inicio,
            "to": fim,
            "accounts": t["contas"],
            "byPlan": {"GRATIS": t["gratis"], "PRO": t["pro"], "NEGOCIOS": t["negocios"]},
            "paying": t["pagantes"],
            "granted": t["cedidos"],
            "onAir": t["no_ar"],
            "blocked": t["bloqueadas"],
            "suspended": t["suspensas"],
            "contacts": t["contatos"],
            "revenueCents": recebido,
            "signups": [dict(r) for r in cadastros],
            "views": [dict(r) for r in visitas],
            "clicks": [dict(r) for r in cliques],
            "topPages": [dict(r) for r in campeas],
        }
    )
