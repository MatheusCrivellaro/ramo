"""Avisos ao dono da página: link quebrado (planos pagos) e resumo da semana (Negócios)."""

import logging
from datetime import date, datetime, timedelta
from uuid import UUID

from . import analytics, mail, plans
from .text import SAO_PAULO

log = logging.getLogger("ramo.alerts")


async def links_broke(core, page_id: UUID, links: list) -> None:
    """No máximo um aviso por dia por página. O que não couber hoje continua sem marca e sai no próximo."""
    titles = [link["title"] for link in links]
    agora = core.now()
    async with core.pool.acquire() as con:
        page = await con.fetchrow("SELECT * FROM page WHERE id = $1", page_id)
        if page is None or not (await plans.plan_of(core, con, page["user_id"])).paid:
            return
        if page["broken_alert_at"] and page["broken_alert_at"] > agora - timedelta(days=1):
            return
        email = await con.fetchval("SELECT email FROM app_user WHERE id = $1", page["user_id"])
        await con.execute("UPDATE page SET broken_alert_at = $2 WHERE id = $1", page_id, agora)
        await con.execute("UPDATE link SET break_alerted = true WHERE id = ANY($1::uuid[])", [x["id"] for x in links])
    um = len(titles) == 1
    mail.send(
        core,
        mail.Message(
            email,
            "Um link da sua página parou de abrir" if um else f"{len(titles)} links da sua página pararam de abrir",
            f'"{titles[0]}" não está abrindo' if um else "Estes links não estão abrindo",
            [
                f"Testamos duas vezes e {'o endereço não respondeu' if um else 'os endereços não responderam'}. "
                "Quem visita sua página não vê aviso nenhum, só o link que não abre."
            ],
            "Ver o link" if um else "Ver os links",
            "/painel/saude",
            "link-parado",
            [] if um else [("itens", titles)],
            "Se o site estiver só fora do ar por um tempo, não precisa fazer nada: continuamos testando.",
        ),
    )


async def weekly_reports(core) -> None:
    """O resumo da última semana fechada, de segunda a domingo, uma vez por conta."""
    hoje = analytics.today(core)
    ate = hoje - timedelta(days=hoje.weekday() + 1)
    mensagens = []
    donos = await core.pool.fetch(
        """SELECT user_id FROM subscription
           WHERE plan = 'NEGOCIOS' AND user_id IS NOT NULL AND activated_at IS NOT NULL
           UNION SELECT user_id FROM plan_grant WHERE plan = 'NEGOCIOS' AND revoked_at IS NULL"""
    )
    for (dono,) in donos:
        try:
            async with core.pool.acquire() as con:
                if (await plans.plan_of(core, con, dono)).business:
                    if mensagem := await _weekly(con, dono, ate - timedelta(days=6), ate):
                        mensagens.append(mensagem)
        except Exception as e:
            log.warning("Relatório semanal falhou para uma conta: %s", e)
    mail.send_many(core, mensagens)


async def catch_up_weekly(core) -> None:
    """O servidor pode reiniciar bem na hora do resumo. Quem ficou sem recebe, até o fim da terça."""
    agora = core.now().astimezone(SAO_PAULO)
    if (agora.weekday() == 0 and agora.hour >= 8) or agora.weekday() == 1:
        await weekly_reports(core)


async def _weekly(con, user_id: UUID, start: date, end: date) -> mail.Message | None:
    user = await con.fetchrow(
        """SELECT * FROM app_user WHERE id = $1 AND weekly_report AND blocked_at IS NULL
           AND (weekly_sent_until IS NULL OR weekly_sent_until < $2)""",
        user_id, end,
    )  # fmt: skip
    page = await con.fetchrow("SELECT * FROM page WHERE user_id = $1", user_id)
    if user is None or page is None:
        return None
    visitas = await analytics.count_views(con, page["id"], start, end)
    antes = await analytics.count_views(con, page["id"], start - timedelta(days=7), start - timedelta(days=1))
    cliques = await analytics.count_clicks(con, page["id"], start, end)
    pessoas = await con.fetchval(
        "SELECT count(*) FROM contact WHERE page_id = $1 AND created_at >= $2 AND created_at < $3",
        page["id"], _meia_noite(start), _meia_noite(end + timedelta(days=1)),
    )  # fmt: skip
    campeao = await con.fetchval(
        """SELECT l.title FROM click_event c JOIN link l ON l.id = c.link_id
           WHERE c.page_id = $1 AND c.event_day BETWEEN $2 AND $3 GROUP BY l.id ORDER BY count(*) DESC LIMIT 1""",
        page["id"], start, end,
    )  # fmt: skip
    if visitas == antes:
        comparacao = "O movimento foi igual ao da semana anterior."
    else:
        comparacao = f"Na semana anterior foram {_plural(antes, 'visita', 'visitas')}."
    blocos = [
        (
            "numeros",
            [
                (visitas, "visita" if visitas == 1 else "visitas"),
                (cliques, "clique" if cliques == 1 else "cliques"),
                (pessoas, "contato" if pessoas == 1 else "contatos"),
            ],
        )
    ]
    if campeao:
        blocos.append(("destaque", ("O mais clicado", campeao)))
    await con.execute("UPDATE app_user SET weekly_sent_until = $2 WHERE id = $1", user_id, end)
    return mail.Message(
        user["email"],
        f"Sua semana no Ramo: {_plural(visitas, 'visita', 'visitas')}",
        f"A semana de {page['display_name']}",
        [f"De {start:%d/%m} a {end:%d/%m}. {comparacao}"],
        "Ver os números",
        "/painel/metricas",
        "semana",
        blocos,
        "Para parar de receber este resumo, desligue em Conta, no painel.",
    )


def _meia_noite(dia: date) -> datetime:
    return datetime(dia.year, dia.month, dia.day, tzinfo=SAO_PAULO)


def _plural(n: int, um: str, muitos: str) -> str:
    return f"{n} {um if n == 1 else muitos}"
