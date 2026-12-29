"""Mercado Pago: checkout, consultas, cancelamento, reembolso e a assinatura do webhook."""

import hashlib
import hmac
import json
import logging
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal
from urllib.parse import quote
from uuid import UUID

import h11

from . import http_client
from .errors import bad_gateway
from .gateway import Checkout, RemoteInvoice, RemotePayment
from .plans import Cycle
from .validation import limited_decimal

log = logging.getLogger("ramo.mercadopago")


class MercadoPago:
    name = "mercadopago"

    def __init__(self, cfg):
        self.base = cfg.base
        self.api = cfg.mp_api_base_url.removesuffix("/")
        self._autorizacao = "Bearer " + cfg.mp_access_token.strip()

    async def open_checkout(self, s, payer_email: str) -> Checkout:
        titulo = f"Ramo {s.plan.label} " + ("mensal" if s.cycle is Cycle.MENSAL else "anual")
        volta = f"{self.base}/painel/plano?retorno={s.id}"
        valor = s.amount_cents / 100
        if s.cycle is Cycle.MENSAL:
            caminho = "/preapproval"
            pedido = {
                "external_reference": str(s.id),
                "reason": titulo,
                "payer_email": payer_email,
                "back_url": volta,
                "status": "pending",
                "auto_recurring": {
                    "frequency": 1,
                    "frequency_type": "months",
                    "transaction_amount": valor,
                    "currency_id": "BRL",
                },
            }
        else:
            caminho = "/checkout/preferences"
            item = {
                "id": f"{s.plan.name}-{s.cycle.name}",
                "title": titulo,
                "quantity": 1,
                "unit_price": valor,
                "currency_id": "BRL",
            }
            pedido = {
                "external_reference": str(s.id),
                "items": [item],
                "payer": {"email": payer_email},
                "back_urls": {"success": volta, "pending": volta, "failure": volta},
                "auto_return": "approved",
                "notification_url": f"{self.base}/api/v1/public/webhooks/mercadopago",
                "statement_descriptor": "RAMO",
                # Boleto fora: compensa em dias e o cliente ficaria sem o plano que acabou de comprar.
                "payment_methods": {"excluded_payment_types": [{"id": "ticket"}]},
            }
        res = await self._call("POST", caminho, pedido, idempotency=str(s.id))
        return Checkout(_texto(res.get("id")) or "", _texto(res.get("init_point")) or "")

    async def get_subscription_status(self, ref: str) -> str:
        return _texto((await self._call("GET", f"/preapproval/{_seg(ref)}")).get("status")) or ""

    async def get_payment(self, payment_id: str) -> RemotePayment:
        return _payment(await self._call("GET", f"/v1/payments/{_seg(payment_id)}"))

    async def get_invoice(self, invoice_id: str) -> RemoteInvoice:
        return _invoice(await self._call("GET", f"/authorized_payments/{_seg(invoice_id)}"))

    async def find_payments(self, s) -> list[RemotePayment]:
        if s.cycle is Cycle.MENSAL and s.provider_ref is not None:
            res = await self._call("GET", f"/authorized_payments/search?preapproval_id={_seg(s.provider_ref)}")
            faturas = [_invoice(n) for n in res.get("results") or []]
            return [await self.get_payment(f.payment_id) for f in faturas if f.payment_id is not None]
        res = await self._call("GET", f"/v1/payments/search?external_reference={_seg(str(s.id))}")
        return [_payment(n) for n in res.get("results") or []]

    async def cancel_recurring(self, ref: str) -> None:
        await self._call("PUT", f"/preapproval/{_seg(ref)}", {"status": "cancelled"})

    async def refund(self, payment_id: str) -> None:
        # Chave fixa por pagamento: um clique duplo ou uma nova tentativa não reembolsa duas vezes.
        await self._call(
            "POST", f"/v1/payments/{_seg(payment_id)}/refunds", {}, idempotency=f"ramo-reembolso-{payment_id}"
        )

    async def _call(self, method: str, path: str, body: dict | None = None, idempotency: str | None = None) -> dict:
        headers = {"Authorization": self._autorizacao, "Accept": "application/json"}
        if body is not None:
            headers["Content-Type"] = "application/json"
        if idempotency:
            headers["X-Idempotency-Key"] = idempotency
        fora_do_ar = bad_gateway("Não conseguimos falar com o Mercado Pago agora. Tente em instantes.")
        try:
            res = await http_client.request(
                method, self.api + path, headers=headers, body=None if body is None else json.dumps(body).encode()
            )
        except (OSError, TimeoutError, h11.ProtocolError) as e:
            log.error("Mercado Pago inacessível: %s", type(e).__name__)
            raise fora_do_ar from None
        if not 200 <= res.status < 300:
            # O corpo de erro do provedor explica a recusa e não carrega credenciais.
            log.error("Mercado Pago respondeu %s: %s", res.status, res.body[:2000].decode("utf-8", "replace"))
            raise bad_gateway("O Mercado Pago recusou a operação. Confira os dados e tente de novo.")
        try:
            dados = json.loads(res.body, parse_float=limited_decimal)
        except (ValueError, ArithmeticError, RecursionError):
            dados = None
        if not isinstance(dados, dict):
            log.error("Mercado Pago respondeu sem JSON")
            raise fora_do_ar
        return dados


def _seg(valor: str) -> str:
    """Valor externo dentro de uma URL: nunca muda o caminho da chamada."""
    return quote(valor, safe="")


def _texto(valor) -> str | None:
    return None if valor is None else str(valor)


def _invoice(n: dict) -> RemoteInvoice:
    pagamento = n.get("payment") or {}
    return RemoteInvoice(_texto(n.get("preapproval_id")), _texto(pagamento.get("id")))


def _payment(n: dict) -> RemotePayment:
    aprovado = n.get("date_approved")
    try:
        valor = limited_decimal(str(n.get("transaction_amount") or 0))
        centavos = (valor * 100).quantize(Decimal(1), ROUND_HALF_UP)
        aprovado_em = datetime.fromisoformat(aprovado).astimezone(UTC) if aprovado else None
    except (ValueError, TypeError, ArithmeticError):
        log.error("Mercado Pago devolveu um pagamento ilegível")
        raise bad_gateway("Não conseguimos falar com o Mercado Pago agora. Tente em instantes.") from None
    try:
        assinatura = UUID(str(n.get("external_reference")))
    except ValueError:
        assinatura = None
    return RemotePayment(
        _texto(n.get("id")) or "",
        _texto(n.get("status")) or "",
        int(centavos),
        _texto(n.get("currency_id")) or "",
        assinatura,
        aprovado_em,
        _texto(n.get("payment_type_id")),
        _texto((n.get("payer") or {}).get("id")),
    )


# ---- Webhook ----


def sign(manifest: str, secret: str) -> str:
    return hmac.new(secret.encode(), manifest.encode(), hashlib.sha256).hexdigest()


def is_authentic(signature: str | None, request_id: str | None, data_id: str, secret: str) -> bool:
    """Confere o cabeçalho x-signature ("ts=...,v1=...") no formato documentado pelo Mercado Pago."""
    if not signature or not secret.strip():
        return False
    partes = {}
    for parte in signature.split(","):
        nome, igual, valor = parte.partition("=")
        if igual:
            partes[nome.strip()] = valor.strip()
    if "ts" not in partes or "v1" not in partes:
        return False
    pedido = f"request-id:{request_id};" if request_id and request_id.strip() else ""
    manifesto = f"id:{data_id.lower()};{pedido}ts:{partes['ts']};"
    return hmac.compare_digest(sign(manifesto, secret).encode(), partes["v1"].lower().encode())
