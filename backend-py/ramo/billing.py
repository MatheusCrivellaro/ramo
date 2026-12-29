"""Assinatura do plano: contratar, cancelar, reembolsar e conferir com o provedor."""

import logging
import re
from datetime import datetime, timedelta
from uuid import UUID, uuid4

from starlette.responses import Response

from . import legal, mail, mercadopago, plans, retention
from .core import user_id
from .errors import ApiError, bad_gateway, bad_request, conflict, malformed, not_found
from .ledger import PaymentApproved, PaymentFailed, RefundDue, Superseded, open_ledger
from .plans import Cycle, Plan, Status, Subscription, subscriptions_of
from .responses import JsonResponse
from .text import SAO_PAULO, trim
from .validation import Bool, Choice, Schema, Text, body, loads, parse_uuid, read_body

log = logging.getLogger("ramo.billing")

REFUND_DAYS = 7
PRAZO = "7 dias a partir do primeiro pagamento"
CHECKOUT = Schema(
    plan=Choice(Plan, "é obrigatório"),
    cycle=Choice(Cycle, "é obrigatório"),
    payerEmail=Text("é obrigatório", max=254, size="é longo demais", email=True),
    termsVersion=Text(max=10),
)
CANCEL = Schema(refund=Bool(default=False))


# ---- Painel ----


async def _view_response(core, dono: UUID) -> JsonResponse:
    async with core.pool.acquire() as con:
        return JsonResponse(await view(core, con, dono))


async def get_billing(request):
    return await _view_response(request.app.state.core, user_id(request))


async def post_checkout(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, CHECKOUT)
    legal.check_version(req.termsVersion)
    url = await checkout(core, dono, req.plan, req.cycle, trim(req.payerEmail), request.state.ip)
    return JsonResponse({"url": url})


async def post_sync(request):
    core, dono = request.app.state.core, user_id(request)
    await sync(core, dono)
    return await _view_response(core, dono)


async def post_cancel(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, CANCEL)
    await cancel(core, dono, req.refund)
    return await _view_response(core, dono)


async def post_gift(request):
    core, dono = request.app.state.core, user_id(request)
    await accept_gift(core, dono)
    return await _view_response(core, dono)


# ---- Leitura ----


async def view(core, con, dono: UUID) -> dict:
    atual = await plans.current(core, con, dono)
    pagamentos = await con.fetch(
        """SELECT p.*, s.plan, s.cycle FROM payment p JOIN subscription s ON s.id = p.subscription_id
           WHERE s.user_id = $1 ORDER BY p.created_at DESC""",
        dono,
    )
    cedido = await plans.grant_of(core, con, dono)
    return {
        "plan": await plans.plan_of(core, con, dono),
        "grant": {"plan": cedido["plan"], "until": cedido["ends_at"]} if cedido else None,
        "subscription": {**_subscription_view(core, atual), "gift": await _gift_view(core, con, atual)}
        if atual
        else None,
        "payments": [
            {
                "id": p["id"],
                "plan": p["plan"],
                "cycle": p["cycle"],
                "status": p["status"],
                "method": p["method"],
                "amountCents": p["amount_cents"],
                "date": p["paid_at"] or p["created_at"],
            }
            for p in pagamentos
        ],
    }


def _subscription_view(core, s: Subscription) -> dict:
    return {
        "id": s.id,
        "plan": s.plan,
        "cycle": s.cycle,
        "status": s.status,
        "amountCents": s.amount_cents,
        "periodEnd": s.period_end,
        "renews": s.recurring,
        "refundable": _refundable(core, s),
        "refundUntil": refund_deadline(s),
        "confirming": s.activated_at is None,
    }


async def _gift_view(core, con, s: Subscription) -> dict | None:
    """O mês grátis que a tela de desistência pode oferecer; None para quem já usou."""
    pagamento = await retention.eligible_payment(core, con, s.user_id, s, _refundable(core, s))
    if pagamento is None:
        return None
    devolve = pagamento["amount_cents"] if s.cycle is Cycle.MENSAL else 0
    return {"until": retention.gifted_until(s), "refundCents": devolve}


def refund_deadline(s: Subscription) -> datetime | None:
    """O dia do pagamento não conta, e o sétimo dia vale inteiro, no horário de Brasília."""
    if s.activated_at is None:
        return None
    dia = s.activated_at.astimezone(SAO_PAULO) + timedelta(days=REFUND_DAYS + 1)
    return dia.replace(hour=0, minute=0, second=0, microsecond=0)


def _refundable(core, s: Subscription) -> bool:
    if s.gift_at is not None and s.cycle is Cycle.MENSAL:
        return False  # o mês grátis já devolveu a mensalidade
    prazo = refund_deadline(s)
    return prazo is not None and core.now() < prazo and s.status in (Status.ATIVA, Status.CANCELADA)


# ---- Contratar ----


async def checkout(core, dono: UUID, plan: Plan, cycle: Cycle, payer_email: str, ip: str | None = None) -> str:
    """Endereço da página de pagamento."""
    if not plan.paid:
        raise bad_request("Escolha o plano Pro ou o Negócios.")
    async with core.pool.acquire() as con:
        atual = await plans.current(core, con, dono)
        if atual:
            _reject_duplicate(core, atual, plan, cycle)
        async with con.transaction():
            s = await open_subscription(core, con, dono, plan, cycle)
            await legal.record(core, con, dono, "COMPRA", ip, s.id)
    pagina = await core.gateway.open_checkout(s, payer_email)
    if not pagina.url.startswith("http"):
        raise bad_gateway("O Mercado Pago não devolveu a página de pagamento. Tente de novo.")
    async with open_ledger(core) as livro:
        await livro.attach_ref(s.id, pagina.ref)
    return pagina.url


async def open_subscription(core, con, dono: UUID, plan: Plan, cycle: Cycle) -> Subscription:
    linha = await con.fetchrow(
        """INSERT INTO subscription (id, user_id, plan, cycle, status, provider, amount_cents,
                                     created_at, updated_at)
           VALUES ($1, $2, $3, $4, 'PENDENTE', $5, $6, $7, $7) RETURNING *""",
        uuid4(), dono, plan.name, cycle.name, core.gateway.name, plan.price_cents(cycle), core.now(),
    )  # fmt: skip
    return Subscription(linha)


def _reject_duplicate(core, atual: Subscription, plan: Plan, cycle: Cycle) -> None:
    if atual.plan.level > plan.level:
        raise conflict("Você já tem um plano maior. Cancele a renovação para trocar no fim do período.")
    if atual.plan is not plan or atual.status is Status.CANCELADA:
        return
    if atual.cycle is Cycle.ANUAL:
        perto_do_fim = atual.period_end < core.now() + timedelta(days=30)
        if cycle is Cycle.MENSAL or not perto_do_fim:
            raise conflict("Seu plano anual já está ativo. A renovação abre 30 dias antes do vencimento.")
    elif cycle is Cycle.MENSAL and atual.status is Status.ATIVA:
        raise conflict("Você já assina este plano.")


# ---- Cancelar ----


async def cancel(core, dono: UUID, refund: bool) -> None:
    async with core.pool.acquire() as con:
        s = await plans.current(core, con, dono)
        if s is None:
            raise not_found("Você não tem uma assinatura ativa.")
        if refund and not _refundable(core, s):
            raise bad_request(f"A devolução integral vale por {PRAZO}.")
        if not refund and not s.recurring:
            raise bad_request("Este plano não renova sozinho; não há o que cancelar.")
        user = await con.fetchrow("SELECT * FROM app_user WHERE id = $1", dono)
    devolvido = await _end(core, s, refund)
    mail.send(core, _withdrawn(core, user, s, devolvido) if refund else _canceled(core, user, s))


async def accept_gift(core, dono: UUID) -> None:
    """A pessoa ia desistir e aceitou ficar com um mês grátis."""
    async with core.pool.acquire() as con:
        s = await plans.current(core, con, dono)
        if s is None:
            raise not_found("Você não tem uma assinatura ativa.")
        user = await con.fetchrow("SELECT * FROM app_user WHERE id = $1", dono)
    async with open_ledger(core) as livro:
        devolver = await livro.grant_gift(s.id, _refundable)
        s = await livro.lock(s.id)
    if devolver:
        await _refund_unwanted(core, devolver)
    mail.send(core, _gifted(user, s))


async def _end(core, s: Subscription, refund: bool) -> int:
    """Para a cobrança e, se for desistência, devolve tudo. Devolve os centavos reembolsados.

    Pode ser repetida: se o provedor falhar no meio, a nova tentativa continua de onde parou.
    """
    if s.recurring or s.cancel_pending:
        await _stop_recurring(core, s.provider_ref)
    devolvido = 0
    if refund:
        pagos = await core.pool.fetch(
            """SELECT provider_payment_id, amount_cents, status FROM payment
               WHERE subscription_id = $1 AND status IN ('approved', 'refunded') ORDER BY created_at DESC""",
            s.id,
        )
        for pagamento_id, centavos, status in pagos:
            if status == "approved":
                await _give_back(core, pagamento_id)
            devolvido += centavos
    async with open_ledger(core) as livro:
        await livro.mark_canceled(s.id, refund)
    return devolvido


async def _stop_recurring(core, ref: str) -> None:
    """Cancela no provedor. Já estar cancelada também é sucesso: ele recusa cancelar duas vezes."""
    try:
        await core.gateway.cancel_recurring(ref)
    except ApiError:
        if await core.gateway.get_subscription_status(ref) != "cancelled":
            raise
    await core.pool.execute("UPDATE subscription SET cancel_pending = false WHERE provider_ref = $1", ref)


async def _give_back(core, payment_id: str) -> None:
    try:
        await core.gateway.refund(payment_id)
    except ApiError:
        if (await core.gateway.get_payment(payment_id)).status != "refunded":
            raise
    await core.pool.execute(
        "UPDATE payment SET status = 'refunded', refund_pending = false WHERE provider_payment_id = $1", payment_id
    )


async def stop_all_charges(core, dono: UUID) -> int:
    """Antes de excluir a conta: devolve o que ainda está no prazo de desistência e para o resto.

    Um checkout mensal aberto também conta: ainda poderia ser pago. Devolve os centavos reembolsados.
    """

    devolvido = 0
    # Relê a cada volta: devolver uma troca faz a assinatura anterior valer de novo.
    while no_prazo := next((s for s in await _all(core, dono) if _refundable(core, s)), None):
        devolvido += await _end(core, no_prazo, True)
    for s in await _all(core, dono):
        await _stop_one(core, s)
    return devolvido


async def _all(core, dono: UUID) -> list[Subscription]:
    async with core.pool.acquire() as con:
        return await subscriptions_of(con, dono)


async def _stop_one(core, s: Subscription) -> None:
    """Um checkout mensal aberto também conta: ainda poderia ser pago."""
    aberto = s.cycle is Cycle.MENSAL and s.status is Status.PENDENTE and s.provider_ref is not None
    if aberto or s.cancel_pending:
        await _stop_recurring(core, s.provider_ref)
    if aberto or s.recurring:
        await _end(core, s, False)


async def stop_for_block(core, dono: UUID) -> tuple[int, bool]:
    """Conta bloqueada: para as próximas cobranças e devolve o que ainda está nos 7 dias.

    Quem foi bloqueado não entra mais para desistir, e o bloqueio não tira esse direito. Se o provedor falhar, a
    conferência insiste. Devolve os centavos reembolsados e False quando algo ficou pendente.
    """
    devolvido, tudo_certo = 0, True
    while no_prazo := next((s for s in await _all(core, dono) if _refundable(core, s)), None):
        try:
            devolvido += await _end(core, no_prazo, True)
        except Exception as e:
            tudo_certo = False
            async with open_ledger(core) as livro:
                devolvido += await livro.refund_later(no_prazo.id)
            _tell_team(core, f"A compra {no_prazo.id}, de uma conta bloqueada, ainda não foi devolvida", e)
    for s in await _all(core, dono):
        try:
            await _stop_one(core, s)
        except Exception as e:
            tudo_certo = False
            async with open_ledger(core) as livro:
                await livro.cancel_later(s.id)
            _tell_team(core, f"A assinatura {s.provider_ref}, de uma conta bloqueada, ainda não foi cancelada", e)
    return devolvido, tudo_certo


# ---- Notificações e conferência ----


async def on_notification(core, tipo: str, data_id: str) -> None:
    """O aviso só diz o que mudou; o estado vem sempre de uma consulta nossa ao provedor."""
    if tipo == "payment":
        pagamento = await core.gateway.get_payment(data_id)
        if pagamento.subscription_id is not None:
            async with open_ledger(core) as livro:
                await livro.apply(pagamento.subscription_id, pagamento)
    elif tipo == "subscription_authorized_payment":
        fatura = await core.gateway.get_invoice(data_id)
        if fatura.payment_id is None or fatura.subscription_ref is None:
            return
        if s_id := await _find_by_ref(core, fatura.subscription_ref):
            pagamento = await core.gateway.get_payment(fatura.payment_id)
            async with open_ledger(core) as livro:
                await livro.apply(s_id, pagamento)
    elif tipo == "subscription_preapproval":
        if s_id := await _find_by_ref(core, data_id):
            status = await core.gateway.get_subscription_status(data_id)
            async with open_ledger(core) as livro:
                await livro.apply_remote_status(s_id, status)


async def _find_by_ref(core, ref: str) -> UUID | None:
    return await core.pool.fetchval("SELECT id FROM subscription WHERE provider_ref = $1 LIMIT 1", ref)


async def sync(core, dono: UUID) -> None:
    """A pessoa voltou do pagamento: confere na hora, sem esperar o aviso do provedor."""
    async with core.pool.acquire() as con:
        assinaturas = await subscriptions_of(con, dono)
    pendentes = [
        s
        for s in assinaturas
        if s.provider_ref is not None
        and s.provider == core.gateway.name
        and (s.status is Status.PENDENTE or s.recurring)
    ]
    for s in pendentes[:3]:
        await _reconcile(core, s)


async def _reconcile(core, s: Subscription) -> None:
    if s.cycle is Cycle.MENSAL:
        status = await core.gateway.get_subscription_status(s.provider_ref)
        async with open_ledger(core) as livro:
            await livro.apply_remote_status(s.id, status)
    for pagamento in await core.gateway.find_payments(s):
        async with open_ledger(core) as livro:
            await livro.apply(s.id, pagamento)


async def reconcile_all(core) -> None:
    """Rede de segurança para avisos perdidos: pendentes recentes e mensais perto de vencer."""
    await settle_pending(core)
    agora = core.now()
    linhas = await core.pool.fetch(
        """SELECT * FROM subscription
           WHERE provider_ref IS NOT NULL AND provider = $1 AND (
                 (status = 'PENDENTE' AND created_at > $2)
              OR (cycle = 'MENSAL' AND status IN ('ATIVA', 'ATRASADA') AND period_end < $3))
             AND (period_end IS NULL OR period_end >= $4)""",  # há mais de 40 dias o provedor já resolveu
        core.gateway.name, agora - timedelta(days=3), agora + timedelta(days=1), agora - timedelta(days=40),
    )  # fmt: skip
    for linha in linhas:
        try:
            await _reconcile(core, Subscription(linha))
        except Exception as e:
            log.warning("Reconciliação da assinatura %s falhou: %s", linha["id"], e)


async def settle_pending(core) -> None:
    """Insiste no que o provedor ainda não confirmou: cancelamentos de planos trocados e devoluções."""
    for linha in await core.pool.fetch(
        "SELECT * FROM subscription WHERE cancel_pending AND provider = $1", core.gateway.name
    ):
        s = Subscription(linha)
        try:
            await _stop_recurring(core, s.provider_ref)
            for pagamento in await core.gateway.find_payments(s):  # cobrou enquanto isso? volta para a pessoa
                async with open_ledger(core) as livro:
                    await livro.apply(s.id, pagamento)
        except Exception as e:
            _tell_team(core, f"A assinatura antiga {s.provider_ref} ainda não foi cancelada", e)
    for (pagamento_id,) in await core.pool.fetch("SELECT provider_payment_id FROM payment WHERE refund_pending"):
        await _refund_unwanted(core, pagamento_id)


async def _refund_unwanted(core, payment_id: str) -> None:
    try:
        await _give_back(core, payment_id)
    except Exception as e:
        return _tell_team(core, f"O pagamento {payment_id} ainda não foi devolvido", e)
    if await core.pool.fetchval(
        "SELECT EXISTS (SELECT 1 FROM retention_gift WHERE provider_payment_id = $1)", payment_id
    ):
        return  # mês grátis: o e-mail do presente já contou
    p = await core.pool.fetchrow(
        """SELECT p.amount_cents, u.email FROM payment p JOIN subscription s ON s.id = p.subscription_id
           JOIN app_user u ON u.id = s.user_id WHERE p.provider_payment_id = $1""",
        payment_id,
    )
    if p:  # conta excluída não tem mais e-mail
        mail.send(
            core,
            mail.Message(
                p["email"],
                "Devolvemos uma cobrança do Ramo",
                "Uma cobrança a mais voltou para você",
                ["O Mercado Pago cobrou um pagamento que não devia. Já pedimos a devolução inteira."],
                "Ver meus pagamentos",
                "/painel/plano",
                "recibo",
                [("valores", [("Valor devolvido", reais(p["amount_cents"]))])],
                "Seu plano atual não muda.",
            ),
        )


def _tell_team(core, problema: str, erro: Exception) -> None:
    """Dinheiro de cliente parado não pode ficar só no log."""
    log.error("%s: %s", problema, erro)
    if core.cfg.support_email:
        mail.send(
            core,
            mail.Message(
                core.cfg.support_email,
                "Cobrança do Ramo precisa de atenção",
                problema,
                ["Tentamos de novo a cada 3 horas. Se continuar, resolva pelo site do Mercado Pago."],
                "Abrir o Ramo",
                "/",
                "recusado",
                why="você cuida do Ramo",
            ),
        )


# ---- Webhooks ----


async def mercadopago_webhook(request):
    core = request.app.state.core
    bruto = await read_body(request)
    corpo = loads(bruto) if bruto.strip() else None
    corpo = corpo if isinstance(corpo, dict) else {}
    dados = corpo.get("data") if isinstance(corpo.get("data"), dict) else {}
    data_id = request.query_params.get("data.id", dados.get("id"))
    tipo = request.query_params.get("type", corpo.get("type"))
    if not isinstance(data_id, (str, int)) or not isinstance(tipo, str):
        return Response(status_code=200)  # formato antigo (IPN): vem sem assinatura e é ignorado
    data_id = str(data_id)
    if not mercadopago.is_authentic(
        request.headers.get("x-signature"),
        request.headers.get("x-request-id"),
        data_id,
        core.cfg.mp_webhook_secret,
    ):
        log.warning("Webhook do Mercado Pago com assinatura inválida (tipo %s)", re.sub(r"[^\w.]", "?", tipo)[:60])
        return Response(status_code=401)
    await on_notification(core, tipo, data_id)
    return Response(status_code=200)


async def simulated_payment(request):
    """Botões do checkout simulado. A rota só é registrada fora de produção."""
    core, s_id = request.app.state.core, parse_uuid(request.path_params["id"])
    resposta = request.query_params.get("approved", "true").lower()
    if resposta not in ("true", "false", "1", "0", "yes", "no", "on", "off"):
        raise malformed()
    linha = await core.pool.fetchrow("SELECT * FROM subscription WHERE id = $1", s_id)
    if linha is None:
        raise not_found("Assinatura não encontrada.")
    aprovado = resposta in ("true", "1", "yes", "on")
    pagamento = core.gateway.pay(Subscription(linha), "approved" if aprovado else "rejected", core.now())
    await on_notification(core, "payment", pagamento.id)
    return Response(status_code=204)


# ---- Depois do commit ----


async def deliver(core, evento) -> None:
    if isinstance(evento, Superseded):
        for ref in evento.refs:
            await _cancel_superseded(core, ref)
        return
    if isinstance(evento, RefundDue):
        return await _refund_unwanted(core, evento.payment_id)
    user = await core.pool.fetchrow("SELECT * FROM app_user WHERE id = $1", evento.user_id)
    if user is not None:
        mail.send(core, _receipt(core, user, evento) if isinstance(evento, PaymentApproved) else _failure(user, evento))


async def _cancel_superseded(core, ref: str) -> None:
    """Quem trocou de plano não pode continuar pagando o antigo."""
    for tentativa in range(1, 4):
        try:
            return await _stop_recurring(core, ref)
        except Exception as e:
            log.error("Tentativa %d de cancelar a assinatura substituída %s falhou", tentativa, ref)
            erro = e
    _tell_team(core, f"A assinatura antiga {ref} ainda não foi cancelada", erro)


def reais(centavos: int) -> str:
    return f"R$ {centavos / 100:.2f}".replace(".", ",")


def _nome(s) -> str:
    return f"{s.plan.label} {'mensal' if s.cycle is Cycle.MENSAL else 'anual'}"


def _dia(instante: datetime) -> str:
    return f"{instante.astimezone(SAO_PAULO):%d/%m/%Y}"


def _withdrawn(core, user, s: Subscription, centavos: int) -> mail.Message:
    return mail.Message(
        user["email"],
        "Confirmamos sua desistência do plano",
        "Desistência confirmada",
        ["Pedimos ao Mercado Pago a devolução do valor inteiro. O prazo para aparecer depende do meio de pagamento."],
        "Ver meu plano",
        "/painel/plano",
        "recibo",
        [("valores", [("Plano", _nome(s)), ("Valor devolvido", reais(centavos)), ("Pedido em", _dia(core.now()))])],
        "Nada da sua página foi apagado.",
    )


def _canceled(core, user, s: Subscription) -> mail.Message:
    pago = s.activated_at is not None  # cancelou antes da primeira cobrança: não há período pago
    return mail.Message(
        user["email"],
        "Confirmamos o cancelamento da sua assinatura",
        "Assinatura cancelada",
        ["Não haverá novas cobranças." + (" O plano continua até o fim do período já pago." if pago else "")],
        "Ver meu plano",
        "/painel/plano",
        "recibo",
        [
            (
                "valores",
                [
                    ("Plano", _nome(s)),
                    *([("Vale até", _dia(s.period_end))] if pago else []),
                    ("Pedido em", _dia(core.now())),
                ],
            )
        ],
        "Nada da sua página é apagado quando o plano acaba.",
    )


def _gifted(user, s: Subscription) -> mail.Message:
    mensal = s.cycle is Cycle.MENSAL
    return mail.Message(
        user["email"],
        "Seu mês grátis no Ramo está valendo",
        "Que bom que você ficou",
        [
            "Este mês é por nossa conta. Pedimos ao Mercado Pago a devolução da mensalidade, e o plano continua igual. "
            "O prazo para o valor aparecer depende do meio de pagamento."
            if mensal
            else "Somamos um mês ao seu plano anual, sem nenhum custo.",
        ],
        "Abrir minha página",
        "/painel",
        "presente",
        [
            (
                "valores",
                [
                    ("Plano", _nome(s)),
                    *([("Valor devolvido", reais(s.amount_cents))] if mensal else []),
                    ("Próxima cobrança" if mensal else "Vale até", _dia(s.period_end)),
                ],
            )
        ],
        "Para não ser cobrado de novo, cancele a renovação antes dessa data, no painel, em Plano."
        if mensal
        else "O prazo de 7 dias para desistir da compra continua o mesmo.",
    )


PRIMEIROS_PASSOS = {
    Plan.PRO: [
        ("Deixe com a sua cara", "Fotos de fundo e de capa, fundos animados e botões especiais, no Visual."),
        ("Mostre mais produtos", "Agora cabem 50, com pedido direto no WhatsApp."),
        ("Descubra de onde vem cada visita", "Um ano de números, na tela Números."),
    ],
    Plan.NEGOCIOS: [
        ("Use seu próprio domínio", "Sua página no endereço da sua marca, em Conta."),
        ("Coloque a vitrine inteira", "Produtos e contatos sem limite."),
        ("Acompanhe a semana", "Um resumo das visitas chega no seu e-mail."),
    ],
}


def _receipt(core, user, e: PaymentApproved) -> mail.Message:
    return mail.Message(
        user["email"],
        f"Obrigado! Seu Ramo {e.plan.label} está ativo" if e.first else "Recibo da renovação do Ramo",
        f"Obrigado, {user['display_name']}!" if e.first else "Renovação confirmada",
        [
            f"O plano {e.plan.label} é seu e já está valendo. Comece por aqui:"
            if e.first
            else "Recebemos o pagamento. Obrigado por continuar com a gente."
        ],
        "Abrir minha página" if e.first else "Abrir meu painel",
        "/painel" if e.first else "/painel/plano",
        "obrigado" if e.first else "recibo",
        [
            *([("passos", PRIMEIROS_PASSOS[e.plan])] if e.first else []),
            (
                "valores",
                [
                    ("Plano", _nome(e)),
                    ("Valor pago", reais(e.amount_cents)),
                    ("Vale até", _dia(e.until)),
                    *([("Vendido por", core.cfg.legal)] if core.cfg.legal else []),
                ],
            ),
        ],
        (
            "A assinatura renova todo mês, e você cancela quando quiser no painel. "
            if e.cycle is Cycle.MENSAL
            else "O plano anual não renova sozinho: perto do vencimento, você decide. "
        )
        + f"Mudou de ideia? Devolvemos tudo por {PRAZO}. "
        f"O contrato são os termos de uso, versão de {legal.TERMS_VERSION}: {core.cfg.base}/termos",
    )


def _failure(user, e: PaymentFailed) -> mail.Message:
    return mail.Message(
        user["email"],
        f"Não conseguimos renovar seu Ramo {e.plan.label}",
        "O pagamento da renovação foi recusado",
        ["O Mercado Pago vai tentar de novo nos próximos dias. Enquanto isso, nada muda na sua página."],
        "Ver meu plano",
        "/painel/plano",
        "recusado",
        [("valores", [("Plano", e.plan.label), ("Sua página", "não muda nada")])],
        "Para resolver agora, atualize o cartão na sua conta do Mercado Pago ou assine de novo pelo painel.",
    )
