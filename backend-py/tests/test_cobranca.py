"""Vida de uma assinatura de ponta a ponta, com o provedor simulado."""

import asyncio
from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest
from conftest import abrir_checkout, agora, assinatura, dar_plano, dias_ate

from ramo import billing, legal, plans, retention
from ramo.errors import ApiError, bad_gateway
from ramo.gateway import RemotePayment
from ramo.ledger import add_months, open_ledger
from ramo.plans import Cycle, Plan, Status

MENSAL, ANUAL = Cycle.MENSAL, Cycle.ANUAL


class Conta:
    def __init__(self, core, user_id):
        self.core, self.id = core, user_id

    async def abrir(self, plano, ciclo):
        return await abrir_checkout(self.core, self.id, plano, ciclo)

    async def comprar(self, plano, ciclo):
        return await dar_plano(self.core, self.id, plano, ciclo)

    async def avisar(self, s, status, quando=None):
        pagamento = self.core.gateway.pay(s, status, quando)
        await billing.on_notification(self.core, "payment", pagamento.id)
        return pagamento.id

    async def aplicar(self, s, pagamento_id, status, centavos=None, moeda="BRL"):
        remoto = RemotePayment(pagamento_id, status, centavos or s.amount_cents, moeda, s.id, agora(), "credit_card")
        async with open_ledger(self.core) as livro:
            await livro.apply(s.id, remoto)

    async def status_remoto(self, s, status):
        async with open_ledger(self.core) as livro:
            await livro.apply_remote_status(s.id, status)

    async def ler(self, s):
        return await assinatura(self.core, s.id)

    async def plano(self):
        async with self.core.pool.acquire() as con:
            return await plans.plan_of(self.core, con, self.id)

    async def visao(self):
        async with self.core.pool.acquire() as con:
            return await billing.view(self.core, con, self.id)

    async def pagamento_de(self, s):
        return (await self.core.gateway.find_payments(s))[0].id


@pytest.fixture
async def conta(core, criar_conta):
    return Conta(core, (await criar_conta()).id)


async def test_abrir_checkout_nao_libera_nada(conta):
    await conta.abrir(Plan.PRO, ANUAL)
    assert await conta.plano() is Plan.GRATIS


async def test_pagamento_aprovado_libera_uma_vez_so(conta, core):
    s = await conta.abrir(Plan.PRO, MENSAL)
    pagamento = await conta.avisar(s, "approved", agora())
    fim = (await conta.ler(s)).period_end
    for _ in range(2):
        await billing.on_notification(core, "payment", pagamento)
    assert await conta.plano() is Plan.PRO
    assert (await conta.ler(s)).period_end == fim
    assert 27 <= dias_ate(fim) <= 31
    assert len((await conta.visao())["payments"]) == 1


async def test_pagamento_recusado_nao_libera(conta):
    await conta.avisar(await conta.abrir(Plan.PRO, ANUAL), "rejected")
    assert await conta.plano() is Plan.GRATIS


async def test_valor_menor_ou_outra_moeda_nao_libera(conta):
    s = await conta.abrir(Plan.NEGOCIOS, ANUAL)
    await conta.aplicar(s, "baixo", "approved", 100)
    await conta.aplicar(s, "dolar", "approved", 7900, "USD")
    assert await conta.plano() is Plan.GRATIS


async def test_assinatura_autorizada_libera_so_um_dia_ate_a_primeira_cobranca(conta):
    s = await conta.abrir(Plan.PRO, MENSAL)
    await conta.status_remoto(s, "authorized")
    assert await conta.plano() is Plan.PRO
    assert (await conta.ler(s)).entitled_until(5) < agora() + timedelta(hours=25)
    assert (await conta.visao())["subscription"]["confirming"] is True
    await conta.avisar(s, "approved", agora())
    assert (await conta.visao())["subscription"]["confirming"] is False


async def test_renovacao_recusada_mantem_o_plano_durante_a_tolerancia(conta, core):
    s = await conta.abrir(Plan.PRO, MENSAL)
    await conta.avisar(s, "approved", agora() - timedelta(days=32))
    await conta.avisar(s, "rejected")
    assert (await conta.ler(s)).status is Status.ATRASADA
    assert await conta.plano() is Plan.PRO
    await core.drain()
    assert "Não conseguimos renovar" in core.mails[-1].subject
    await conta.avisar(s, "approved", agora())
    assert (await conta.ler(s)).status is Status.ATIVA


async def test_passada_a_tolerancia_volta_ao_gratis(conta):
    await conta.avisar(await conta.abrir(Plan.PRO, MENSAL), "approved", agora() - timedelta(days=40))
    assert await conta.plano() is Plan.GRATIS


async def test_cancelar_mantem_ate_o_fim_e_para_a_cobranca(conta, core):
    s = await conta.comprar(Plan.PRO, MENSAL)
    await billing.cancel(core, conta.id, False)
    assert await conta.plano() is Plan.PRO
    assert await core.gateway.get_subscription_status(s.provider_ref) == "cancelled"
    assert (await conta.visao())["subscription"]["renews"] is False


async def test_arrependimento_devolve_tudo_na_hora(conta, core):
    s = await conta.comprar(Plan.PRO, ANUAL)
    await billing.cancel(core, conta.id, True)
    assert await conta.plano() is Plan.GRATIS
    assert all(p.status == "refunded" for p in await core.gateway.find_payments(s))
    # Notificação atrasada do pagamento original não religa o plano.
    await conta.aplicar(s, await conta.pagamento_de(s), "approved")
    assert await conta.plano() is Plan.GRATIS


async def test_depois_de_sete_dias_nao_ha_reembolso_automatico(conta, core):
    await conta.avisar(await conta.abrir(Plan.PRO, ANUAL), "approved", agora() - timedelta(days=8))
    with pytest.raises(ApiError, match="7 dias"):
        await billing.cancel(core, conta.id, True)
    assert await conta.plano() is Plan.PRO


async def test_contestacao_no_cartao_encerra_o_plano(conta):
    s = await conta.comprar(Plan.PRO, ANUAL)
    await conta.aplicar(s, await conta.pagamento_de(s), "charged_back")
    assert await conta.plano() is Plan.GRATIS


async def test_contestacao_que_passa_por_mediacao_tambem_encerra(conta):
    s = await conta.comprar(Plan.PRO, ANUAL)
    pagamento = await conta.pagamento_de(s)
    await conta.aplicar(s, pagamento, "in_mediation")
    assert await conta.plano() is Plan.PRO
    await conta.aplicar(s, pagamento, "approved")  # disputa ganha: nada muda
    assert (await conta.ler(s)).period_end == s.period_end
    await conta.aplicar(s, pagamento, "in_mediation")
    await conta.aplicar(s, pagamento, "charged_back")
    assert await conta.plano() is Plan.GRATIS


async def test_estorno_do_anual_trocado_retira_o_saldo_convertido(conta):
    velha = await conta.comprar(Plan.PRO, ANUAL)
    nova = await conta.comprar(Plan.NEGOCIOS, ANUAL)
    assert dias_ate(nova.period_end) > 500
    await conta.aplicar(velha, await conta.pagamento_de(velha), "charged_back")
    assert 363 <= dias_ate((await conta.ler(nova)).period_end) <= 367
    assert await conta.plano() is Plan.NEGOCIOS


async def test_dois_anuais_pagos_ao_mesmo_tempo_convertem_o_saldo_uma_vez_so(conta, core):
    velha = await conta.comprar(Plan.PRO, ANUAL)
    novas = [await conta.abrir(Plan.NEGOCIOS, ANUAL) for _ in range(2)]
    pagamentos = [core.gateway.pay(s, "approved", agora()).id for s in novas]
    await asyncio.gather(*(billing.on_notification(core, "payment", p) for p in pagamentos))
    # 365 + 365 dos dois Negócios + ~180 do Pro; o saldo do Pro contado em dobro passaria de 1000.
    assert max([dias_ate((await conta.ler(s)).period_end) for s in novas]) < 920
    assert (await conta.ler(velha)).status is Status.SUBSTITUIDA


async def test_o_mesmo_aviso_repetido_ao_mesmo_tempo_conta_uma_vez(conta, core):
    s = await conta.abrir(Plan.PRO, MENSAL)
    pagamento = core.gateway.pay(s, "approved", agora()).id
    await asyncio.gather(*(billing.on_notification(core, "payment", pagamento) for _ in range(8)))
    assert 27 <= dias_ate((await conta.ler(s)).period_end) <= 31
    assert len((await conta.visao())["payments"]) == 1
    await core.drain()
    assert len([m for m in core.mails if "está ativo" in m.subject]) == 1


async def test_desistir_do_upgrade_devolve_o_anual_anterior(conta, core):
    velha = await conta.comprar(Plan.PRO, ANUAL)
    await conta.comprar(Plan.NEGOCIOS, ANUAL)
    await billing.cancel(core, conta.id, True)
    assert await conta.plano() is Plan.PRO
    assert 363 <= dias_ate((await conta.ler(velha)).period_end) <= 367


async def test_upgrade_de_mensal_para_de_cobrar_a_antiga(conta, core):
    velha = await conta.comprar(Plan.PRO, MENSAL)
    await conta.comprar(Plan.NEGOCIOS, MENSAL)
    assert await conta.plano() is Plan.NEGOCIOS
    await core.drain()
    assert await core.gateway.get_subscription_status(velha.provider_ref) == "cancelled"


async def test_upgrade_anual_converte_o_que_sobrou_em_dias(conta):
    velha = await conta.comprar(Plan.PRO, ANUAL)
    nova = await conta.comprar(Plan.NEGOCIOS, ANUAL)
    assert 540 <= dias_ate(nova.period_end) <= 548  # R$ 39 intactos valem ~180 dias do plano de R$ 79
    assert (await conta.ler(velha)).status is Status.SUBSTITUIDA


async def test_nao_vende_duas_vezes_o_mesmo_plano(conta, core):
    await conta.comprar(Plan.PRO, MENSAL)
    with pytest.raises(ApiError, match="já assina"):
        await conta.abrir(Plan.PRO, MENSAL)
    await conta.abrir(Plan.PRO, ANUAL)  # trocar para o anual pode
    await conta.comprar(Plan.NEGOCIOS, ANUAL)
    with pytest.raises(ApiError, match="plano maior"):
        await conta.abrir(Plan.PRO, ANUAL)
    with pytest.raises(ApiError, match="Escolha o plano"):
        await conta.abrir(Plan.GRATIS, ANUAL)


async def test_sincronizar_recupera_webhook_perdido(conta, core):
    s = await conta.abrir(Plan.PRO, ANUAL)
    core.gateway.pay(s, "approved", agora())  # pagou, mas a notificação nunca chegou
    await billing.sync(core, conta.id)
    assert await conta.plano() is Plan.PRO


async def test_reconciliacao_agendada_recupera_webhook_perdido(conta, core):
    s = await conta.abrir(Plan.PRO, MENSAL)
    core.gateway.pay(s, "approved", agora())
    await billing.reconcile_all(core)
    assert await conta.plano() is Plan.PRO


async def test_historico_sobrevive_a_exclusao_da_conta(conta, core):
    s = await conta.comprar(Plan.PRO, MENSAL)
    await billing.stop_all_charges(core, conta.id)
    await core.pool.execute("DELETE FROM app_user WHERE id = $1", conta.id)
    assert (await conta.ler(s)).user_id is None
    assert await core.pool.fetchval("SELECT count(*) FROM payment WHERE subscription_id = $1", s.id) == 1
    assert await core.gateway.get_subscription_status(s.provider_ref) == "cancelled"
    # Um aviso que chega depois da exclusão ainda é registrado, sem erro.
    await conta.aplicar(s, await conta.pagamento_de(s), "refunded")
    assert (await conta.ler(s)).status is Status.REEMBOLSADA


async def test_mes_soma_pelo_calendario_de_sao_paulo():
    inicio = agora().replace(year=2027, month=1, day=31, hour=15)
    assert add_months(inicio, 1).date().isoformat() == "2027-02-28"
    assert add_months(inicio, 12).date().isoformat() == "2028-01-31"


# ---- O provedor falha, e o dinheiro do cliente não fica preso ----


@pytest.fixture
def falha(core, monkeypatch):
    """Faz um método do provedor falhar até `falha.para()`."""
    originais = {}

    def quebrar(metodo):
        async def fora(*_):
            raise bad_gateway("fora do ar")

        originais[metodo] = getattr(core.gateway, metodo)
        monkeypatch.setattr(core.gateway, metodo, fora)

    def consertar():
        for metodo, original in originais.items():
            monkeypatch.setattr(core.gateway, metodo, original)

    quebrar.para = consertar
    return quebrar


async def test_troca_insiste_no_cancelamento_e_devolve_o_que_cobrar_no_meio(conta, core, falha):
    velha = await conta.comprar(Plan.PRO, MENSAL)
    falha("cancel_recurring")
    nova = await conta.comprar(Plan.NEGOCIOS, MENSAL)
    await core.drain()
    assert (await conta.ler(velha)).cancel_pending is True
    assert any(m.to == "suporte@exemplo.com" for m in core.mails)
    cobrada = core.gateway.pay(velha, "approved", agora() + timedelta(minutes=1)).id
    falha.para()
    await billing.reconcile_all(core)
    await core.drain()
    assert (await conta.ler(velha)).cancel_pending is False
    assert await core.gateway.get_subscription_status(velha.provider_ref) == "cancelled"
    assert (await core.gateway.get_payment(cobrada)).status == "refunded"
    assert any("Devolvemos" in m.subject for m in core.mails)
    assert await conta.plano() is Plan.NEGOCIOS
    assert (await conta.ler(nova)).status is Status.ATIVA
    # O primeiro mês, pago antes da troca, não foi devolvido sozinho.
    assert sum(p.status == "refunded" for p in await core.gateway.find_payments(velha)) == 1


async def test_cancelar_o_que_o_provedor_ja_cancelou_da_certo(conta, core, falha):
    s = await conta.comprar(Plan.PRO, MENSAL)
    core.gateway.subscriptions[s.provider_ref] = "cancelled"
    falha("cancel_recurring")
    await billing.cancel(core, conta.id, False)
    assert (await conta.ler(s)).status is Status.CANCELADA


async def test_desistencia_que_falha_no_reembolso_pode_ser_repetida(conta, core, falha):
    s = await conta.comprar(Plan.PRO, MENSAL)
    falha("refund")
    with pytest.raises(ApiError):
        await billing.cancel(core, conta.id, True)
    assert await conta.plano() is Plan.PRO and (await conta.visao())["subscription"]["refundable"] is True
    falha.para()
    await billing.cancel(core, conta.id, True)
    await core.drain()
    assert (await conta.ler(s)).status is Status.REEMBOLSADA
    assert ("Valor devolvido", "R$ 4,90") in core.mails[-1].blocks[0][1]


async def test_segundo_pagamento_do_mesmo_anual_volta_sem_tirar_o_plano(conta, core, falha):
    s = await conta.comprar(Plan.PRO, ANUAL)
    falha("refund")
    segundo = await conta.avisar(s, "approved", agora())
    await core.drain()
    assert await core.pool.fetchval("SELECT refund_pending FROM payment WHERE provider_payment_id = $1", segundo)
    falha.para()
    await billing.settle_pending(core)
    await billing.on_notification(core, "payment", segundo)
    assert (await core.gateway.get_payment(segundo)).status == "refunded"
    assert await conta.plano() is Plan.PRO and (await conta.ler(s)).period_end == s.period_end


# ---- Duas páginas de pagamento abertas ao mesmo tempo ----


@pytest.mark.parametrize("ciclo", [MENSAL, ANUAL])
async def test_pagar_a_pagina_antiga_depois_da_nova_devolve_o_repetido(conta, core, ciclo):
    antiga, nova = [await conta.abrir(Plan.PRO, ciclo) for _ in range(2)]
    await conta.avisar(nova, "approved", agora())
    fim = (await conta.ler(nova)).period_end
    repetido = await conta.avisar(antiga, "approved", agora())
    await core.drain()
    assert (await core.gateway.get_payment(repetido)).status == "refunded"
    assert not (await conta.ler(antiga)).recurring and (await conta.ler(antiga)).cancel_pending is False
    if ciclo is MENSAL:
        assert await core.gateway.get_subscription_status(antiga.provider_ref) == "cancelled"
    atual = await conta.ler(nova)
    assert (atual.status, atual.period_end) == (Status.ATIVA, fim)
    assert await conta.plano() is Plan.PRO
    # O aviso repetido e uma cobrança seguinte também não religam a antiga.
    await billing.on_notification(core, "payment", repetido)
    outra = await conta.avisar(antiga, "approved", agora() + timedelta(minutes=1))
    await core.drain()
    assert (await core.gateway.get_payment(outra)).status == "refunded"
    assert (await conta.ler(antiga)).status is Status.CANCELADA


async def test_pagina_antiga_de_plano_menor_tambem_volta(conta, core):
    menor, maior = await conta.abrir(Plan.PRO, MENSAL), await conta.abrir(Plan.NEGOCIOS, MENSAL)
    await conta.avisar(maior, "approved", agora())
    repetido = await conta.avisar(menor, "approved", agora())
    await core.drain()
    assert (await core.gateway.get_payment(repetido)).status == "refunded"
    assert await conta.plano() is Plan.NEGOCIOS
    assert (await conta.ler(maior)).recurring


async def test_pagina_antiga_de_plano_maior_substitui_a_nova(conta, core):
    maior, menor = await conta.abrir(Plan.NEGOCIOS, MENSAL), await conta.abrir(Plan.PRO, MENSAL)
    await conta.avisar(menor, "approved", agora())
    pagamento = await conta.avisar(maior, "approved", agora())
    await core.drain()
    assert (await core.gateway.get_payment(pagamento)).status == "approved"
    assert await core.gateway.get_subscription_status(menor.provider_ref) == "cancelled"
    assert (await conta.ler(maior)).recurring and not (await conta.ler(menor)).recurring
    assert await conta.plano() is Plan.NEGOCIOS


async def test_pagina_antiga_do_anual_substitui_o_mensal(conta, core):
    anual, mensal = await conta.abrir(Plan.PRO, ANUAL), await conta.abrir(Plan.PRO, MENSAL)
    await conta.avisar(mensal, "approved", agora())
    await conta.avisar(anual, "approved", agora())
    await core.drain()
    assert await core.gateway.get_subscription_status(mensal.provider_ref) == "cancelled"
    assert dias_ate((await conta.ler(anual)).period_end) >= 363


async def test_renovar_a_assinatura_nao_mexe_na_pagina_nova_so_aberta(conta, core):
    s = await conta.comprar(Plan.PRO, MENSAL)
    nova = await conta.abrir(Plan.NEGOCIOS, MENSAL)
    await conta.avisar(s, "approved", agora() + timedelta(minutes=1))
    await core.drain()
    assert (await conta.ler(nova)).status is Status.PENDENTE and (await conta.ler(s)).recurring


async def test_mensal_contestado_para_de_cobrar(conta, core):
    s = await conta.comprar(Plan.PRO, MENSAL)
    await conta.aplicar(s, await conta.pagamento_de(s), "charged_back")
    await billing.settle_pending(core)
    assert await core.gateway.get_subscription_status(s.provider_ref) == "cancelled"


# ---- Prazo de desistência ----


@pytest.mark.parametrize(
    ("pago", "prazo"),
    [("2027-03-01T03:00Z", "2027-03-09T03:00Z"), ("2027-03-02T02:59Z", "2027-03-09T03:00Z")],
)
def test_o_setimo_dia_vale_inteiro_no_horario_de_brasilia(pago, prazo):
    s = SimpleNamespace(activated_at=datetime.fromisoformat(pago))
    assert billing.refund_deadline(s) == datetime.fromisoformat(prazo)


async def test_quem_cancelou_a_renovacao_ainda_pode_desistir(conta, core):
    await conta.comprar(Plan.PRO, MENSAL)
    await billing.cancel(core, conta.id, False)
    assert (await conta.visao())["subscription"]["refundable"] is True
    await billing.cancel(core, conta.id, True)
    assert await conta.plano() is Plan.GRATIS


async def test_excluir_no_prazo_devolve_tudo_ate_a_troca(conta, core):
    velha = await conta.comprar(Plan.PRO, ANUAL)
    nova = await conta.comprar(Plan.NEGOCIOS, MENSAL)
    assert await billing.stop_all_charges(core, conta.id) == 3900 + 990
    for s in (velha, nova):
        assert all(p.status == "refunded" for p in await core.gateway.find_payments(s))
    assert await core.gateway.get_subscription_status(nova.provider_ref) == "cancelled"


async def test_excluir_fora_do_prazo_so_para_a_cobranca(conta, core):
    s = await conta.abrir(Plan.PRO, MENSAL)
    await conta.avisar(s, "approved", agora() - timedelta(days=9))
    assert await billing.stop_all_charges(core, conta.id) == 0
    assert await core.gateway.get_subscription_status(s.provider_ref) == "cancelled"


async def test_pagamento_de_conta_excluida_volta(conta, core):
    s = await conta.abrir(Plan.PRO, ANUAL)
    await core.pool.execute("DELETE FROM app_user WHERE id = $1", conta.id)
    pagamento = await conta.avisar(s, "approved", agora())
    await core.drain()
    assert (await core.gateway.get_payment(pagamento)).status == "refunded"


async def test_emails_de_compra_e_cancelamento(conta, core):
    await conta.comprar(Plan.PRO, MENSAL)
    await core.drain()
    recibo = core.mails[-1]
    assert ("Vendido por", core.cfg.legal) in recibo.blocks[-1][1]
    assert legal.TERMS_VERSION in repr(recibo) and billing.PRAZO in repr(recibo)
    await billing.cancel(core, conta.id, False)
    await core.drain()
    assert "cancelamento" in core.mails[-1].subject and "Vale até" in repr(core.mails[-1])


# ---- Pela API ----


async def test_cobranca_exige_login(visitante):
    await visitante("GET", "/api/v1/my/billing", espera=401)
    await visitante("POST", "/api/v1/my/billing/checkout", {}, espera=401)


async def test_compra_pela_api_liga_o_plano(dono):
    pedido = {"plan": "PRO", "cycle": "ANUAL", "payerEmail": dono.email}
    url = (await dono("POST", "/api/v1/my/billing/checkout", pedido, espera=200)).json()["url"]
    await dono("POST", "/api/v1/public/webhooks/simulado/" + url.split("=")[1], espera=204)
    visao = (await dono("GET", "/api/v1/my/billing", espera=200)).json()
    assert visao["plan"] == "PRO" and visao["subscription"]["refundable"] is True
    assert visao["subscription"]["refundUntil"]
    await dono("POST", "/api/v1/my/billing/checkout", pedido | {"payerEmail": "nao-e-email"}, espera=400)
    await dono("POST", "/api/v1/my/billing/checkout", pedido | {"termsVersion": "2020-01-01"}, espera=409)
    aceite = await dono.core.pool.fetchrow("SELECT * FROM legal_acceptance WHERE occasion = 'COMPRA'")
    assert aceite["version"] == legal.TERMS_VERSION and aceite["ip"] == "203.0.113.7"


# ---- O mês grátis de quem ia desistir ----


async def test_presente_no_anual_soma_um_mes_e_mantem_o_prazo_de_desistir(conta, core):
    s = await conta.comprar(Plan.PRO, ANUAL)
    oferta = (await conta.visao())["subscription"]["gift"]
    assert oferta == {"until": add_months(s.period_end, 1), "refundCents": 0}
    await billing.accept_gift(core, conta.id)
    assert (await conta.ler(s)).period_end == oferta["until"]
    visao = (await conta.visao())["subscription"]
    assert visao["gift"] is None and visao["refundable"] is True
    await core.drain()
    assert "mês grátis" in core.mails[-1].subject
    await billing.cancel(core, conta.id, True)
    assert await conta.plano() is Plan.GRATIS


async def test_presente_no_mensal_devolve_a_mensalidade_sem_tirar_o_plano(conta, core):
    s = await conta.comprar(Plan.PRO, MENSAL)
    pagamento = await conta.pagamento_de(s)
    assert (await conta.visao())["subscription"]["gift"]["refundCents"] == 490
    await billing.accept_gift(core, conta.id)
    assert (await core.gateway.get_payment(pagamento)).status == "refunded"
    await billing.on_notification(core, "payment", pagamento)  # o aviso da devolução não encerra o plano
    depois = await conta.ler(s)
    assert depois.status is Status.ATIVA and depois.period_end == s.period_end
    assert await core.gateway.get_subscription_status(s.provider_ref) == "authorized"
    # A mensalidade já voltou: não há o que devolver de novo, só dá para parar a renovação.
    with pytest.raises(ApiError, match="7 dias"):
        await billing.cancel(core, conta.id, True)
    await billing.cancel(core, conta.id, False)
    assert await conta.plano() is Plan.PRO
    await core.drain()
    assert not any("Devolvemos uma cobrança" in m.subject for m in core.mails)


async def test_presente_insiste_na_devolucao_que_falhou(conta, core, falha):
    s = await conta.comprar(Plan.PRO, MENSAL)
    falha("refund")
    await billing.accept_gift(core, conta.id)
    assert await conta.plano() is Plan.PRO
    falha.para()
    await billing.settle_pending(core)
    assert (await core.gateway.get_payment(await conta.pagamento_de(s))).status == "refunded"
    assert await conta.plano() is Plan.PRO


async def test_presente_e_um_so_mesmo_com_cliques_ao_mesmo_tempo(conta, core):
    s = await conta.comprar(Plan.PRO, ANUAL)
    feitos = await asyncio.gather(*(billing.accept_gift(core, conta.id) for _ in range(5)), return_exceptions=True)
    assert sum(f is None for f in feitos) == 1 and all(f is None or isinstance(f, ApiError) for f in feitos)
    assert (await conta.ler(s)).period_end == add_months(s.period_end, 1)


async def test_presente_nao_se_repete_em_outra_compra_nem_em_outra_conta(conta, core, criar_conta):
    await conta.comprar(Plan.PRO, ANUAL)
    await billing.accept_gift(core, conta.id)
    await billing.cancel(core, conta.id, True)
    await conta.comprar(Plan.PRO, ANUAL)
    assert (await conta.visao())["subscription"]["gift"] is None
    with pytest.raises(ApiError, match="não está disponível"):
        await billing.accept_gift(core, conta.id)
    # Excluiu a conta e voltou com o mesmo e-mail.
    email = await core.pool.fetchval("SELECT email FROM app_user WHERE id = $1", conta.id)
    await core.pool.execute("DELETE FROM app_user WHERE id = $1", conta.id)
    volta = Conta(core, (await criar_conta()).id)
    await core.pool.execute("UPDATE app_user SET email = $2 WHERE id = $1", volta.id, email)
    await volta.comprar(Plan.PRO, MENSAL)
    assert (await volta.visao())["subscription"]["gift"] is None


async def test_presente_reconhece_a_mesma_conta_do_mercado_pago(conta, core, criar_conta):
    async def pagar(dona):
        s = await dona.abrir(Plan.PRO, ANUAL)
        remoto = RemotePayment(f"p-{s.id}", "approved", s.amount_cents, "BRL", s.id, agora(), "pix", "pagador-9")
        async with open_ledger(core) as livro:
            await livro.apply(s.id, remoto)

    outra = Conta(core, (await criar_conta("outraconta")).id)
    await pagar(conta)
    await pagar(outra)
    feitos = await asyncio.gather(*(billing.accept_gift(core, c.id) for c in (conta, outra)), return_exceptions=True)
    assert sum(f is None for f in feitos) == 1 and sum(isinstance(f, ApiError) for f in feitos) == 1


async def test_presente_so_para_quem_ainda_pode_sair(conta, core):
    await conta.avisar(await conta.abrir(Plan.PRO, ANUAL), "approved", agora() - timedelta(days=8))
    assert (await conta.visao())["subscription"]["gift"] is None


def test_variacoes_do_mesmo_email_contam_como_a_mesma_pessoa(cfg):
    core = SimpleNamespace(cfg=cfg)
    iguais = {
        retention.email_hash(core, e) for e in ("ana.lima@gmail.com", "AnaLima+2@googlemail.com", "analima@gmail.com ")
    }
    assert len(iguais) == 1
    assert retention.email_hash(core, "ana.lima@loja.com") != retention.email_hash(core, "analima@loja.com")
