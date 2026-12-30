"""Tarefas agendadas, no próprio laço de eventos. Uma falha é registrada e a tarefa segue agendada."""

import asyncio
import logging
from datetime import datetime, timedelta

from . import alerts, auth, billing, guardian, moderation
from .text import SAO_PAULO

log = logging.getLogger("ramo.scheduler")
HORA = 3600


def start(core) -> list[asyncio.Task]:
    tarefas = [
        _repeat(core, guardian.check_all, first=30, every=6 * HORA),
        _repeat(core, billing.reconcile_all, first=120, every=3 * HORA),
        _repeat(core, moderation.remind, first=60, every=HORA / 2),
        _at(core, auth.purge_expired, hour=3),
        _at(core, alerts.weekly_reports, hour=8, weekday=0),
        _once(core, alerts.catch_up_weekly, after=90),
    ]
    return [asyncio.create_task(t) for t in tarefas]


async def _run(core, tarefa) -> None:
    try:
        await tarefa(core)
    except Exception:
        log.exception("Tarefa agendada %s falhou", tarefa.__name__)


async def _once(core, tarefa, after: float) -> None:
    await asyncio.sleep(after)
    await _run(core, tarefa)


async def _repeat(core, tarefa, first: float, every: float) -> None:
    await asyncio.sleep(first)
    while True:
        await _run(core, tarefa)
        await asyncio.sleep(every)


async def _at(core, tarefa, hour: int, weekday: int | None = None) -> None:
    while True:
        proxima = next_run(core.now(), hour, weekday)
        # De hora em hora: um ajuste no relógio da máquina não atrasa a tarefa em dias.
        while (falta := (proxima - core.now()).total_seconds()) > 0:
            await asyncio.sleep(min(falta, HORA))
        await _run(core, tarefa)


def next_run(now: datetime, hour: int, weekday: int | None = None) -> datetime:
    """Próxima vez que der `hour` em São Paulo (no dia da semana pedido, com segunda = 0)."""
    local = now.astimezone(SAO_PAULO)
    proxima = local.replace(hour=hour, minute=0, second=0, microsecond=0)
    while proxima <= local or (weekday is not None and proxima.weekday() != weekday):
        proxima += timedelta(days=1)
    return proxima
