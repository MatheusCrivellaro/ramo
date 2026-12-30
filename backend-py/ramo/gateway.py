"""O que o provedor de pagamento devolve, igual para o Mercado Pago e para o simulador.

Um provedor tem `name` e os métodos: open_checkout, get_subscription_status, get_payment, get_invoice,
find_payments, cancel_recurring e refund.
"""

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass(frozen=True)
class Checkout:
    ref: str
    url: str


@dataclass(frozen=True)
class RemotePayment:
    id: str
    status: str
    amount_cents: int
    currency: str
    subscription_id: UUID | None
    approved_at: datetime | None
    method: str | None
    payer: str | None = None


@dataclass(frozen=True)
class RemoteInvoice:
    subscription_ref: str | None
    payment_id: str | None
