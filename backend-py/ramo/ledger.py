"""O livro das assinaturas: o único lugar que muda o estado delas.

Toda mudança trava antes todas as assinaturas da pessoa, sempre na mesma ordem. Assim, duas notificações ao
mesmo tempo entram em fila em vez de se atropelar. Nenhuma chamada ao provedor acontece aqui dentro.
"""

import calendar
import contextlib
import logging
from dataclasses import dataclass
from datetime import datetime, timedelta
from uuid import UUID, uuid4

import asyncpg

from . import retention
from .errors import conflict, not_found
from .gateway import RemotePayment
from .plans import Cycle, Plan, Status, Subscription
from .text import SAO_PAULO

log = logging.getLogger("ramo.ledger")

PROVISIONAL = timedelta(days=1)
_GRAVAVEIS = (
    "status provider_ref period_end activated_at canceled_at superseded_by credit_days cancel_pending gift_at".split()
)


# ---- Eventos, entregues só depois do commit ----


@dataclass
class PaymentApproved:
    user_id: UUID | None
    plan: Plan
    cycle: Cycle
    amount_cents: int
    until: datetime
    first: bool


@dataclass
class PaymentFailed:
    user_id: UUID | None
    plan: Plan


@dataclass
class Superseded:
    refs: list[str]


@dataclass
class RefundDue:
    """Cobrança que não devia ter acontecido: a pessoa já trocou de plano, excluiu a conta ou pagou duas vezes."""

    payment_id: str


class Ledger:
    """Uma transação sobre as assinaturas de uma pessoa. Use com `open_ledger`."""

    def __init__(self, core, con):
        self.core, self.con = core, con
        self.now = core.now()
        self.events: list = []
        self._linhas: dict[UUID, Subscription] = {}
        self._antes: dict[UUID, tuple] = {}

    # ---- Trava, leitura e gravação ----

    async def lock(self, subscription_id: UUID) -> Subscription | None:
        """Trava a assinatura e todas as irmãs."""
        if subscription_id not in self._linhas:
            dono = await self.con.fetchval("SELECT user_id FROM subscription WHERE id = $1", subscription_id)
            if dono is not None:
                await self._lock_where("user_id", dono)
        if subscription_id not in self._linhas:  # conta excluída: sem dono, sem irmãs
            await self._lock_where("id", subscription_id)
        return self._linhas.get(subscription_id)

    async def _lock_where(self, coluna: str, valor: UUID) -> None:
        for linha in await self.con.fetch(
            f"SELECT * FROM subscription WHERE {coluna} = $1 ORDER BY id FOR UPDATE", valor
        ):
            if linha["id"] not in self._linhas:
                s = self._linhas[linha["id"]] = Subscription(linha)
                self._antes[s.id] = self._estado(s)

    @staticmethod
    def _estado(s: Subscription) -> tuple:
        return tuple(getattr(s, coluna) for coluna in _GRAVAVEIS)

    async def save(self) -> None:
        for s in self._linhas.values():
            estado = self._estado(s)
            if estado == self._antes[s.id]:
                continue
            colunas = ", ".join(f"{coluna} = ${i}" for i, coluna in enumerate(_GRAVAVEIS, 3))
            await self.con.execute(
                f"UPDATE subscription SET updated_at = $2, {colunas} WHERE id = $1",
                s.id, self.now, s.status.name, *estado[1:],
            )  # fmt: skip
            self._antes[s.id] = estado

    def _others(self, s: Subscription, primeiro: bool) -> list[Subscription]:
        """Assinaturas da mesma pessoa que esta substitui, da mais nova para a mais velha.

        São as contratadas antes. No primeiro pagamento entram também as abertas depois e já pagas: quem abre
        duas páginas de pagamento pode pagar a mais nova antes.
        """
        if s.user_id is None:
            return []
        pagas_antes = primeiro and s.status is not Status.CANCELADA
        antigas = [
            o
            for o in self._linhas.values()
            if o.id != s.id and (o.created_at < s.created_at or (pagas_antes and o.activated_at is not None))
        ]
        return sorted(antigas, key=lambda o: o.created_at, reverse=True)

    def _repeats(self, s: Subscription) -> Subscription | None:
        """A assinatura mais nova, já paga e valendo, que faz desta uma compra repetida.

        É a mesma regra que impede abrir a compra (billing._reject_duplicate), para a página que ficou aberta.
        """
        if s.activated_at is not None:
            return None
        for o in self._linhas.values():
            viva = o.status in (Status.ATIVA, Status.ATRASADA) and o.entitled_at(self.now, self.core.cfg.grace_days)
            if o.id == s.id or o.created_at < s.created_at or o.activated_at is None or not viva:
                continue
            vira_anual = s.cycle is Cycle.ANUAL and o.cycle is Cycle.MENSAL
            if o.plan.level > s.plan.level or (o.plan is s.plan and not vira_anual):
                return o
        return None

    def _drop(self, s: Subscription, dona: Subscription) -> None:
        """Compra repetida: nunca chega a valer nem a renovar."""
        s.status, s.canceled_at, s.superseded_by = Status.CANCELADA, self.now, dona.id
        if s.cycle is Cycle.MENSAL and s.provider_ref is not None:
            s.cancel_pending = True
            self.events.append(Superseded([s.provider_ref]))

    # ---- Pagamentos ----

    async def apply(self, subscription_id: UUID, remote: RemotePayment) -> None:
        """Registra o que o provedor diz de um pagamento. Repetir a mesma notificação não muda nada."""
        s = await self.lock(subscription_id)
        if s is None:
            log.warning("Pagamento %s cita uma assinatura desconhecida", remote.id)
            return
        pagamento = await self.con.fetchrow("SELECT * FROM payment WHERE provider_payment_id = $1", remote.id)
        if pagamento and pagamento["subscription_id"] != s.id:
            log.warning("Pagamento %s já pertence a outra assinatura", remote.id)
            return
        antes = pagamento["status"] if pagamento else "novo"
        # Reembolso é definitivo: uma notificação antiga fora de ordem não religa o plano.
        if antes in (remote.status, "refunded", "charged_back"):
            return
        pago_em = pagamento["paid_at"] if pagamento else None

        devolver = bool(pagamento and pagamento["refund_pending"])
        if remote.status == "approved" and pago_em is None and await self._unwanted(s, remote):
            pago_em, devolver = remote.approved_at or self.now, True
            self.events.append(RefundDue(remote.id))
        elif remote.status == "approved":
            pago_em = self._approve(s, pago_em, remote)
        elif remote.status in ("refunded", "charged_back"):
            # Vale a data do pagamento, não o status anterior: a contestação costuma passar por in_mediation.
            if pago_em is not None and not devolver:  # devolver uma cobrança a mais não tira o plano
                s.cancel_pending = s.cancel_pending or s.recurring  # sem plano, não pode continuar cobrando
                await self._take_back(s)
            devolver = False
        elif remote.status in ("rejected", "cancelled"):
            renovacao = s.period_end is not None and s.period_end < self.now + timedelta(days=2)
            if s.status is Status.ATIVA and s.cycle is Cycle.MENSAL and renovacao:
                s.status = Status.ATRASADA
                self.events.append(PaymentFailed(s.user_id, s.plan))
        # pending, in_process, authorized, in_mediation: só registra.
        # Conta excluída: o registro do pagamento fica, mas sem nada que leve à pessoa.
        pagador = retention.fingerprint(self.core, "pagador", remote.payer) if remote.payer and s.user_id else None

        await self.con.execute(
            """INSERT INTO payment (id, subscription_id, provider_payment_id, status, method, amount_cents,
                                    paid_at, created_at, refund_pending, payer_hash)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
               ON CONFLICT (provider_payment_id) DO UPDATE
                 SET status = excluded.status, method = excluded.method, paid_at = excluded.paid_at,
                     refund_pending = excluded.refund_pending,
                     payer_hash = coalesce(excluded.payer_hash, payment.payer_hash)""",
            uuid4(), s.id, remote.id, remote.status, remote.method, remote.amount_cents, pago_em, self.now,
            devolver, pagador,
        )  # fmt: skip

    async def _unwanted(self, s: Subscription, remote: RemotePayment) -> bool:
        if s.user_id is None or s.status in (Status.REEMBOLSADA, Status.SUBSTITUIDA):
            return True
        if await self.con.fetchval("SELECT blocked_at IS NOT NULL FROM app_user WHERE id = $1", s.user_id):
            return True  # quem está bloqueado não usa o plano: nada mais pode ser cobrado
        if dona := self._repeats(s):
            self._drop(s, dona)
            return True
        if s.cycle is Cycle.ANUAL:
            return s.activated_at is not None  # o anual é um pagamento só
        trocada = s.status is Status.CANCELADA and s.superseded_by is not None
        return trocada and (remote.approved_at or self.now) > s.canceled_at

    def _approve(self, s: Subscription, paid_at: datetime | None, remote: RemotePayment) -> datetime | None:
        """Libera ou estende o plano. Devolve a data do pagamento a gravar."""
        if remote.currency != "BRL" or remote.amount_cents < s.amount_cents:
            log.error(
                "Pagamento %s aprovado com valor inesperado (%s %s); plano não liberado",
                remote.id, remote.amount_cents, remote.currency,
            )  # fmt: skip
            return paid_at
        # Contestação resolvida a favor (in_mediation, depois approved): o período já tinha sido dado.
        if paid_at is not None:
            return paid_at
        paid_at = remote.approved_at or self.now
        primeiro = s.activated_at is None
        fim = add_months(paid_at, 1 if s.cycle is Cycle.MENSAL else 12)
        if primeiro and s.cycle is Cycle.ANUAL:
            fim += timedelta(days=self._convert_credit(s, paid_at))
        if s.period_end is None or fim > s.period_end:
            s.period_end = fim
        if primeiro:
            s.activated_at = paid_at
        if s.status is not Status.CANCELADA:
            s.status = Status.ATIVA
        self._supersede_others(s, primeiro)
        self.events.append(PaymentApproved(s.user_id, s.plan, s.cycle, s.amount_cents, s.period_end, primeiro))
        return paid_at

    def _convert_credit(self, s: Subscription, now: datetime) -> int:
        """Dias que sobraram de um plano anual anterior viram dias do novo, na proporção dos preços."""
        total = 0
        for antiga in self._others(s, primeiro=True):
            if antiga.cycle is not Cycle.ANUAL or not antiga.entitled_at(now, 0):
                continue
            # Teto de 2 anos: renovações antecipadas acumulam, mas uma data errada não vira crédito infinito.
            restam = min((antiga.period_end - now).days, 730)
            dias = antiga.amount_cents * restam // max(1, s.amount_cents)
            antiga.superseded_by, antiga.credit_days = s.id, dias
            total += dias
        return total

    def _supersede_others(self, s: Subscription, primeiro: bool) -> None:
        recorrentes = []
        for antiga in self._others(s, primeiro):
            virou_credito = (
                antiga.cycle is Cycle.ANUAL
                and s.cycle is Cycle.ANUAL
                and antiga.status in (Status.ATIVA, Status.CANCELADA)
            )
            if antiga.recurring:
                recorrentes.append(antiga.provider_ref)
                # Não renova mais, mas o mês já pago continua valendo até o fim.
                antiga.status, antiga.canceled_at = Status.CANCELADA, self.now
                antiga.superseded_by, antiga.cancel_pending = s.id, True
            elif virou_credito:
                antiga.status = Status.SUBSTITUIDA
        if recorrentes:
            self.events.append(Superseded(recorrentes))

    async def _take_back(self, s: Subscription) -> None:
        """Dinheiro devolvido: tira o plano e também os dias que ele tinha virado em outra assinatura."""
        herdeira_id, dias = s.superseded_by, s.credit_days
        while herdeira_id is not None and dias > 0:
            herdeira = await self.lock(herdeira_id)
            if herdeira is None or herdeira.period_end is None:
                break
            herdeira.period_end -= timedelta(days=dias)
            herdeira_id = herdeira.superseded_by
            if herdeira_id is None:
                break
            # A herdeira também já virou saldo: desconta a parte proporcional de quem herdou dela.
            proxima = await self.lock(herdeira_id)
            preco = proxima.amount_cents if proxima else 1
            dias = min(herdeira.credit_days, dias * herdeira.amount_cents // max(1, preco))
            herdeira.credit_days -= dias
        substituida = s.status is Status.SUBSTITUIDA
        s.status, s.period_end, s.credit_days = Status.REEMBOLSADA, self.now, 0
        # Desistiu da troca: o anual anterior, que continua pago, volta a valer.
        if not substituida:
            for antiga in self._linhas.values():
                if antiga.superseded_by == s.id and antiga.status is Status.SUBSTITUIDA:
                    antiga.status, antiga.superseded_by, antiga.credit_days = Status.ATIVA, None, 0

    # ---- Assinatura ----

    async def apply_remote_status(self, subscription_id: UUID, remote_status: str) -> None:
        s = await self.lock(subscription_id)
        if s is None:
            return
        if remote_status == "authorized" and s.status is Status.PENDENTE:
            s.status = Status.ATIVA
            # Provisório de um dia até o pagamento chegar; a tolerância é somada depois, por isso sai aqui.
            s.period_end = self.now + PROVISIONAL - timedelta(days=self.core.cfg.grace_days)
        elif remote_status in ("cancelled", "paused") and s.status in (Status.ATIVA, Status.ATRASADA):
            s.status, s.canceled_at = Status.CANCELADA, self.now

    async def mark_canceled(self, subscription_id: UUID, refunded: bool) -> None:
        s = await self._require(subscription_id)
        s.canceled_at = self.now
        if refunded:
            await self._take_back(s)
        else:
            s.status = Status.CANCELADA

    async def refund_later(self, subscription_id: UUID) -> int:
        """O provedor falhou numa desistência: aqui o plano já acaba, e a conferência insiste no dinheiro."""
        s = await self._require(subscription_id)
        renovava = s.recurring or s.cancel_pending
        await self.mark_canceled(s.id, True)
        s.cancel_pending = renovava
        await self.con.execute(
            "UPDATE payment SET refund_pending = true WHERE subscription_id = $1 AND status = 'approved'", s.id
        )
        return await self.con.fetchval(
            """SELECT coalesce(sum(amount_cents), 0) FROM payment
               WHERE subscription_id = $1 AND status IN ('approved', 'refunded')""",
            s.id,
        )

    async def cancel_later(self, subscription_id: UUID) -> None:
        """O provedor não respondeu ao cancelamento: aqui já não renova, e a conferência insiste lá."""
        s = await self._require(subscription_id)
        # Devolvida ou trocada continua assim: é isso que faz uma cobrança posterior voltar para a pessoa.
        if s.status not in (Status.CANCELADA, Status.REEMBOLSADA, Status.SUBSTITUIDA):
            s.status, s.canceled_at = Status.CANCELADA, self.now
        s.cancel_pending = True

    async def grant_gift(self, subscription_id: UUID, refundable) -> str | None:
        """Dá o mês grátis, uma vez por pessoa. Devolve o pagamento a reembolsar, se for mensal."""
        s = await self._require(subscription_id)
        pagamento = await retention.eligible_payment(self.core, self.con, s.user_id, s, refundable(self.core, s))
        if pagamento is None:
            raise conflict("O mês grátis não está disponível para esta assinatura.")
        devolver = pagamento["provider_payment_id"] if s.cycle is Cycle.MENSAL else None
        email = await self.con.fetchval("SELECT email FROM app_user WHERE id = $1", s.user_id)
        try:
            await self.con.execute(
                """INSERT INTO retention_gift (id, subscription_id, provider_payment_id, email_hash, payer_hash, created_at)
                   VALUES ($1, $2, $3, $4, $5, $6)""",
                uuid4(), s.id, devolver, retention.email_hash(self.core, email), pagamento["payer_hash"], self.now,
            )  # fmt: skip
        except asyncpg.UniqueViolationError:  # outra conta da mesma pessoa, no mesmo instante
            raise conflict("O mês grátis vale uma vez por pessoa.") from None
        s.period_end, s.gift_at = retention.gifted_until(s), self.now
        if devolver:
            # A marca faz a devolução ser tentada até dar certo e diz que ela não tira o plano.
            await self.con.execute("UPDATE payment SET refund_pending = true WHERE id = $1", pagamento["id"])
        return devolver

    async def attach_ref(self, subscription_id: UUID, ref: str) -> None:
        (await self._require(subscription_id)).provider_ref = ref

    async def _require(self, subscription_id: UUID) -> Subscription:
        s = await self.lock(subscription_id)
        if s is None:
            raise not_found("Assinatura não encontrada.")
        return s


@contextlib.asynccontextmanager
async def open_ledger(core):
    """Transação no livro. No fim, grava o que mudou e só então entrega os eventos."""
    from .billing import deliver

    async with core.tx() as con:
        livro = Ledger(core, con)
        yield livro
        await livro.save()
    for evento in livro.events:
        core.background(deliver(core, evento))


def add_months(instant: datetime, months: int) -> datetime:
    """Mesmo dia e hora em São Paulo, N meses depois; 31 de janeiro mais 1 mês é o fim de fevereiro."""
    local = instant.astimezone(SAO_PAULO)
    ano, mes = divmod(local.year * 12 + local.month - 1 + months, 12)
    dia = min(local.day, calendar.monthrange(ano, mes + 1)[1])
    return local.replace(year=ano, month=mes + 1, day=dia).astimezone(instant.tzinfo)
