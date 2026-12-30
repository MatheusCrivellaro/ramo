"""O mês grátis de quem ia desistir: quem pode receber e como evitamos que a mesma pessoa receba duas vezes.

No anual, o plano ganha um mês. No mensal, a mensalidade paga volta para a pessoa e o plano continua.
"""

import hashlib
import hmac
from datetime import datetime, timedelta
from uuid import UUID

from .plans import Cycle, Status, Subscription

MES = timedelta(days=32)


def fingerprint(core, kind: str, value: str) -> str:
    """Código que só o servidor consegue refazer: permite reconhecer sem guardar o dado."""
    return hmac.new(core.cfg.jwt_secret.encode(), f"presente:{kind}:{value}".encode(), hashlib.sha256).hexdigest()


def email_hash(core, email: str) -> str:
    """nome+1@gmail.com e n.o.m.e@gmail.com caem na mesma caixa: contam como a mesma pessoa."""
    nome, _, dominio = email.strip().lower().partition("@")
    nome = nome.partition("+")[0]
    if dominio in ("gmail.com", "googlemail.com"):
        nome, dominio = nome.replace(".", ""), "gmail.com"
    return fingerprint(core, "email", f"{nome}@{dominio}")


async def eligible_payment(core, con, dono: UUID, s: Subscription, refundable: bool):
    """O pagamento que dá direito ao presente, ou None. Quem chama para conceder já travou as assinaturas."""
    agora = core.now()
    if s.status is not Status.ATIVA or s.activated_at is None:
        return None
    # O anual só tem do que desistir nos 7 dias; o mensal, enquanto renovar.
    if not (refundable if s.cycle is Cycle.ANUAL else s.recurring):
        return None
    pagamento = await con.fetchrow(
        """SELECT * FROM payment WHERE subscription_id = $1 AND status = 'approved' AND NOT refund_pending
           AND paid_at > $2 ORDER BY paid_at DESC LIMIT 1""",
        s.id, agora - MES,
    )  # fmt: skip
    if pagamento is None:
        return None
    email = await con.fetchval("SELECT email FROM app_user WHERE id = $1", dono)
    ja_usou = await con.fetchval(
        """SELECT EXISTS (SELECT 1 FROM subscription WHERE user_id = $1 AND gift_at IS NOT NULL)
               OR EXISTS (SELECT 1 FROM retention_gift WHERE email_hash = $2 OR payer_hash = $3)""",
        dono, email_hash(core, email), pagamento["payer_hash"],
    )  # fmt: skip
    return None if ja_usou else pagamento


def gifted_until(s: Subscription) -> datetime:
    """Até quando o plano vale com o presente. No mensal é a mesma data: o mês é que saiu de graça."""
    from .ledger import add_months

    return add_months(s.period_end, 1) if s.cycle is Cycle.ANUAL else s.period_end
