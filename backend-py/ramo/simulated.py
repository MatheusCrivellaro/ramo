"""Provedor de mentira para desenvolvimento e testes: libera plano sem dinheiro. Nunca existe em produção."""

from dataclasses import replace
from datetime import datetime
from uuid import uuid4

from .errors import not_found
from .gateway import Checkout, RemoteInvoice, RemotePayment


class Simulated:
    name = "simulado"

    def __init__(self, cfg):
        self.base = cfg.public_base_url
        self.payments: dict[str, RemotePayment] = {}
        self.subscriptions: dict[str, str] = {}

    async def open_checkout(self, s, payer_email: str) -> Checkout:
        ref = f"sim-{s.id}"
        self.subscriptions[ref] = "pending"
        return Checkout(ref, f"{self.base}/checkout/simulado?assinatura={s.id}")

    def pay(self, s, status: str, at: datetime) -> RemotePayment:
        """O clique em "pagar" ou "recusar" do checkout simulado."""
        pagamento = RemotePayment(
            f"sim-pag-{uuid4()}",
            status,
            s.amount_cents,
            "BRL",
            s.id,
            at if status == "approved" else None,
            "simulado",
        )
        self.payments[pagamento.id] = pagamento
        if status == "approved":
            self.subscriptions[f"sim-{s.id}"] = "authorized"
        return pagamento

    async def get_subscription_status(self, ref: str) -> str:
        return self.subscriptions.get(ref, "pending")

    async def get_payment(self, payment_id: str) -> RemotePayment:
        if payment_id not in self.payments:
            raise not_found("Pagamento não encontrado.")
        return self.payments[payment_id]

    async def get_invoice(self, invoice_id: str) -> RemoteInvoice:
        p = await self.get_payment(invoice_id)
        return RemoteInvoice(f"sim-{p.subscription_id}", p.id)

    async def find_payments(self, s) -> list[RemotePayment]:
        return [p for p in self.payments.values() if p.subscription_id == s.id]

    async def cancel_recurring(self, ref: str) -> None:
        self.subscriptions[ref] = "cancelled"

    async def refund(self, payment_id: str) -> None:
        if payment_id in self.payments:
            self.payments[payment_id] = replace(self.payments[payment_id], status="refunded")
