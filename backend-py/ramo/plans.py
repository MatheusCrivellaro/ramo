"""Planos, preços e limites. Os preços exibidos ficam em frontend/src/data/plans.ts: mude os dois."""

from datetime import datetime, timedelta
from enum import Enum
from uuid import UUID

from .errors import plan_required

SEM_LIMITE = 2**31 - 1


class Cycle(Enum):
    MENSAL = "MENSAL"
    ANUAL = "ANUAL"


class Plan(Enum):
    #          nível, rótulo, produtos, contatos, dias de métricas, mensal, anual (centavos)
    GRATIS = (0, "Grátis", 3, 10, 7, 0, 0)
    PRO = (1, "Pro", 50, 2_000, 365, 490, 3_900)
    NEGOCIOS = (2, "Negócios", SEM_LIMITE, SEM_LIMITE, 365, 990, 7_900)

    def __init__(self, level, label, max_products, max_contacts, metrics_days, monthly, yearly):
        self.level, self.label = level, label
        self.max_products, self.max_contacts, self.metrics_days = max_products, max_contacts, metrics_days
        self._precos = {Cycle.MENSAL: monthly, Cycle.ANUAL: yearly}

    @property
    def paid(self) -> bool:
        return self is not Plan.GRATIS

    @property
    def business(self) -> bool:
        return self is Plan.NEGOCIOS

    def price_cents(self, cycle: Cycle) -> int:
        return self._precos[cycle]


class Status(Enum):
    PENDENTE = 1
    ATIVA = 2
    ATRASADA = 3
    CANCELADA = 4
    REEMBOLSADA = 5
    SUBSTITUIDA = 6


class Subscription:
    """Uma linha de `subscription`, com as regras de direito ao plano."""

    COLUNAS = """id user_id plan cycle status provider provider_ref amount_cents period_end activated_at
                 canceled_at superseded_by credit_days cancel_pending gift_at created_at""".split()

    def __init__(self, row):
        for coluna in self.COLUNAS:
            setattr(self, coluna, row[coluna])
        self.plan, self.cycle, self.status = Plan[row["plan"]], Cycle[row["cycle"]], Status[row["status"]]

    def entitled_until(self, grace_days: int) -> datetime | None:
        """Até quando o plano vale. A mensal ganha uma tolerância para o provedor tentar cobrar de novo."""
        if self.period_end is None:
            return None
        if self.status in (Status.ATIVA, Status.ATRASADA):
            return self.period_end + timedelta(days=grace_days if self.cycle is Cycle.MENSAL else 0)
        return self.period_end if self.status is Status.CANCELADA else None

    def entitled_at(self, now: datetime, grace_days: int) -> bool:
        ate = self.entitled_until(grace_days)
        return ate is not None and now < ate

    @property
    def recurring(self) -> bool:
        """Mensal viva no provedor: vai cobrar de novo se ninguém cancelar."""
        return (
            self.cycle is Cycle.MENSAL
            and self.provider_ref is not None
            and self.status in (Status.ATIVA, Status.ATRASADA)
        )


async def subscriptions_of(con, user_id: UUID) -> list[Subscription]:
    linhas = await con.fetch("SELECT * FROM subscription WHERE user_id = $1 ORDER BY created_at DESC", user_id)
    return [Subscription(r) for r in linhas]


async def current(core, con, user_id: UUID | None) -> Subscription | None:
    """A assinatura que vale agora: maior plano; no empate, a que dura mais."""
    if user_id is None:
        return None
    graca, agora = core.cfg.grace_days, core.now()
    validas = [s for s in await subscriptions_of(con, user_id) if s.entitled_at(agora, graca)]
    return max(validas, key=lambda s: (s.plan.level, s.entitled_until(graca)), default=None)


async def grant_of(core, con, user_id: UUID | None):
    """O plano cedido pelo Ramo que vale agora, ou None. Só existe um por vez."""
    return await con.fetchrow(
        """SELECT * FROM plan_grant WHERE user_id = $1 AND revoked_at IS NULL AND (ends_at IS NULL OR ends_at > $2)
           ORDER BY created_at DESC LIMIT 1""",
        user_id, core.now(),
    )  # fmt: skip


async def plan_of(core, con, user_id: UUID | None) -> Plan:
    """O maior entre o que a pessoa paga e o que o Ramo cedeu."""
    atual, cedido = await current(core, con, user_id), await grant_of(core, con, user_id)
    planos = [Plan.GRATIS, *([atual.plan] if atual else []), *([Plan[cedido["plan"]]] if cedido else [])]
    return max(planos, key=lambda p: p.level)


_NIVEL = "CASE plan " + " ".join(f"WHEN '{p.name}' THEN {p.level}" for p in Plan) + " END"


def paid_level_sql(user: str, now: str, grace: str) -> str:
    """`current` em SQL, para listas e contagens: o nível do plano pago da conta (0 é o Grátis). Um teste compara os dois."""
    return f"""coalesce((SELECT max({_NIVEL}) FROM subscription WHERE user_id = {user} AND (
        (status IN ('ATIVA', 'ATRASADA') AND {now} < period_end
            + CASE cycle WHEN 'MENSAL' THEN make_interval(days => {grace}) ELSE interval '0' END)
        OR (status = 'CANCELADA' AND {now} < period_end))), 0)"""


def granted_level_sql(user: str, now: str) -> str:
    """`grant_of` em SQL: o nível do plano cedido."""
    return f"""coalesce((SELECT max({_NIVEL}) FROM plan_grant
        WHERE user_id = {user} AND revoked_at IS NULL AND (ends_at IS NULL OR ends_at > {now})), 0)"""


async def require_paid(core, con, user_id: UUID, detail: str) -> None:
    if not (await plan_of(core, con, user_id)).paid:
        raise plan_required("PRO", detail)


async def require_business(core, con, user_id: UUID, detail: str) -> None:
    if not (await plan_of(core, con, user_id)).business:
        raise plan_required("NEGOCIOS", detail)
