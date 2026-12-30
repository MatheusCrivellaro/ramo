"""O que sai na rede para o Mercado Pago, conferido contra um servidor local, e a assinatura do webhook."""

import asyncio
import json
from datetime import UTC, datetime
from types import SimpleNamespace
from uuid import uuid4

import pytest
from conftest import Api

from ramo import config
from ramo.core import Core
from ramo.errors import ApiError
from ramo.mercadopago import MercadoPago, is_authentic, sign
from ramo.plans import Cycle, Plan

SEGREDO = "segredo-de-teste"


@pytest.fixture
async def mp():
    """Servidor HTTP mínimo: anota os pedidos e devolve `resposta`."""
    falso = SimpleNamespace(pedidos=[], status=200, resposta="{}")

    async def atender(leitor, escritor):
        cabeca = (await leitor.readuntil(b"\r\n\r\n")).decode()
        linha, *cabecalhos = cabeca.strip().split("\r\n")
        cabecalhos = {k.lower(): v for k, v in (c.split(": ", 1) for c in cabecalhos)}
        corpo = await leitor.readexactly(int(cabecalhos.get("content-length", 0)))
        metodo, uri, _ = linha.split()
        falso.pedidos.append(SimpleNamespace(metodo=metodo, uri=uri, cabecalhos=cabecalhos, corpo=corpo.decode()))
        dados = falso.resposta.encode()
        escritor.write(f"HTTP/1.1 {falso.status} X\r\nContent-Length: {len(dados)}\r\n\r\n".encode() + dados)
        await escritor.drain()
        escritor.close()

    servidor = await asyncio.start_server(atender, "127.0.0.1", 0)
    falso.gateway = MercadoPago(
        config.Config(
            public_base_url="https://ramo.bio/",
            billing_provider="mercadopago",
            mp_access_token="TOKEN",
            mp_webhook_secret="S",
            mp_api_base_url=f"http://127.0.0.1:{servidor.sockets[0].getsockname()[1]}",
        )
    )
    yield falso
    servidor.close()


def nova(plano, ciclo):
    return SimpleNamespace(
        id=uuid4(), plan=plano, cycle=ciclo, amount_cents=plano.price_cents(ciclo), provider_ref="pre1"
    )


async def test_mensal_abre_assinatura_pendente(mp):
    mp.resposta = '{"id":"pre1","init_point":"https://mp/pre1"}'
    s = nova(Plan.PRO, Cycle.MENSAL)
    pagina = await mp.gateway.open_checkout(s, "a@b.com")
    assert (pagina.ref, pagina.url) == ("pre1", "https://mp/pre1")
    pedido, corpo = mp.pedidos[0], json.loads(mp.pedidos[0].corpo)
    assert (pedido.metodo, pedido.uri) == ("POST", "/preapproval")
    assert pedido.cabecalhos["authorization"] == "Bearer TOKEN"
    assert pedido.cabecalhos["x-idempotency-key"] == str(s.id)
    assert corpo["status"] == "pending" and corpo["payer_email"] == "a@b.com"
    assert corpo["external_reference"] == str(s.id)
    assert corpo["back_url"].startswith("https://ramo.bio/painel/plano?retorno=")
    assert corpo["auto_recurring"] == {
        "frequency": 1,
        "frequency_type": "months",
        "transaction_amount": 4.90,
        "currency_id": "BRL",
    }


async def test_anual_abre_checkout_avulso_sem_boleto(mp):
    mp.resposta = '{"id":"pref1","init_point":"https://mp/pref1"}'
    await mp.gateway.open_checkout(nova(Plan.NEGOCIOS, Cycle.ANUAL), "a@b.com")
    corpo = json.loads(mp.pedidos[0].corpo)
    assert mp.pedidos[0].uri == "/checkout/preferences"
    assert corpo["items"][0]["unit_price"] == 79
    assert corpo["notification_url"] == "https://ramo.bio/api/v1/public/webhooks/mercadopago"
    assert corpo["payment_methods"]["excluded_payment_types"] == [{"id": "ticket"}]


async def test_le_pagamento_sem_errar_centavos(mp):
    ref = uuid4()
    mp.resposta = json.dumps(
        {"id": 123, "status": "approved", "transaction_amount": 4.9, "currency_id": "BRL",
         "external_reference": str(ref), "date_approved": "2026-12-21T10:00:00.000-04:00",
         "payment_type_id": "credit_card"}
    )  # fmt: skip
    p = await mp.gateway.get_payment("123")
    assert (p.id, p.amount_cents, p.subscription_id) == ("123", 490, ref)
    assert p.approved_at == datetime(2026, 12, 21, 14, tzinfo=UTC)


async def test_referencia_de_outro_sistema_vira_nulo(mp):
    mp.resposta = '{"id":1,"status":"approved","transaction_amount":10,"external_reference":"pedido-7"}'
    assert (await mp.gateway.get_payment("1")).subscription_id is None


async def test_cancela_e_reembolsa_com_chave_fixa(mp):
    await mp.gateway.cancel_recurring("pre1")
    await mp.gateway.refund("55")
    assert mp.pedidos[0].metodo == "PUT" and "cancelled" in mp.pedidos[0].corpo
    assert mp.pedidos[1].uri == "/v1/payments/55/refunds"
    assert mp.pedidos[1].cabecalhos["x-idempotency-key"] == "ramo-reembolso-55"


async def test_identificador_externo_nao_muda_o_caminho_da_chamada(mp):
    await mp.gateway.get_payment("1/../../users/me?x=1")
    assert mp.pedidos[0].uri == "/v1/payments/1%2F..%2F..%2Fusers%2Fme%3Fx%3D1"


async def test_mensal_procura_pagamentos_pelas_faturas(mp):
    mp.resposta = (
        '{"results":[{"preapproval_id":"pre1","payment":{"id":9}},{"payment":null}],"id":9,"status":"approved"}'
    )
    achados = await mp.gateway.find_payments(nova(Plan.PRO, Cycle.MENSAL))
    assert [p.id for p in achados] == ["9"]
    assert mp.pedidos[0].uri == "/authorized_payments/search?preapproval_id=pre1"


async def test_erro_do_provedor_vira_502_sem_vazar_detalhe(mp):
    mp.status, mp.resposta = 400, '{"message":"segredo interno"}'
    with pytest.raises(ApiError) as erro:
        await mp.gateway.get_payment("1")
    assert erro.value.status == 502 and "segredo interno" not in erro.value.detail


@pytest.mark.parametrize(
    "resposta",
    ["<html>", "[]", '{"transaction_amount":1e999999999}', '{"transaction_amount":"x"}', '{"date_approved":"ontem"}'],
)
async def test_resposta_ilegivel_vira_502(mp, resposta):
    mp.resposta = resposta
    with pytest.raises(ApiError) as erro:
        await mp.gateway.get_payment("1")
    assert erro.value.status == 502


async def test_provedor_fora_do_ar_vira_502(cfg):
    cfg.billing_provider, cfg.mp_access_token, cfg.mp_api_base_url = "mercadopago", "T", "http://127.0.0.1:1"
    with pytest.raises(ApiError) as erro:
        await MercadoPago(cfg).get_payment("1")
    assert erro.value.status == 502


# ---- Webhook ----


def test_aceita_assinatura_valida_com_id_em_minusculas():
    v1 = sign("id:abc123;request-id:req-1;ts:1700000000;", SEGREDO)
    assert is_authentic(f"ts=1700000000,v1={v1}", "req-1", "ABC123", SEGREDO)
    assert is_authentic(f" ts=1700000000 , v1={v1}", "req-1", "abc123", SEGREDO)


def test_omite_request_id_ausente():
    assert is_authentic("ts=1,v1=" + sign("id:9;ts:1;", SEGREDO), None, "9", SEGREDO)


def test_recusa_qualquer_parte_trocada():
    ok = "ts=1,v1=" + sign("id:9;request-id:r;ts:1;", SEGREDO)
    assert is_authentic(ok, "r", "9", SEGREDO)
    assert not is_authentic(ok, "r", "10", SEGREDO)
    assert not is_authentic(ok, "outro", "9", SEGREDO)
    assert not is_authentic(ok.replace("ts=1", "ts=2"), "r", "9", SEGREDO)
    assert not is_authentic(ok, "r", "9", "outro-segredo")
    assert not is_authentic(None, "r", "9", SEGREDO)
    assert not is_authentic("lixo", "r", "9", SEGREDO)
    assert not is_authentic("ts=1,v1=não-é-hexa", "r", "9", SEGREDO)
    assert not is_authentic(ok, "r", "9", "")


async def test_webhook_sem_assinatura_valida_e_401(visitante):
    rota = "/api/v1/public/webhooks/mercadopago"
    await visitante("POST", f"{rota}?data.id=1&type=payment", {}, espera=401)
    corpo = {"type": "payment", "data": {"id": "1"}}
    await visitante("POST", rota, corpo, espera=401)
    await visitante("POST", rota, corpo, espera=401, headers={"x-signature": "ts=1,v1=abc"})


async def test_webhook_assinado_consulta_o_provedor_e_ignora_o_corpo(visitante):
    """Corpo dizendo "aprovado" não vale nada: o pagamento é consultado, e este não existe."""
    v1 = sign("id:999;request-id:r;ts:1;", SEGREDO)
    corpo = {"type": "payment", "data": {"id": "999"}, "status": "approved"}
    cabecalhos = {"x-signature": f"ts=1,v1={v1}", "x-request-id": "r"}
    await visitante("POST", "/api/v1/public/webhooks/mercadopago", corpo, espera=404, headers=cabecalhos)


async def test_simulador_nao_existe_em_producao(cfg, pool):
    cfg.billing_provider, cfg.mp_access_token = "mercadopago", "T"
    core = Core(cfg, pool)
    await Api(core)("POST", f"/api/v1/public/webhooks/simulado/{uuid4()}", espera=404)
    await core.close()


def test_producao_nao_sobe_sem_as_variaveis_nem_com_o_simulador():
    with pytest.raises(RuntimeError, match="APP_JWT_SECRET.*APP_MP_WEBHOOK_SECRET"):
        config.from_env({"SPRING_PROFILES_ACTIVE": "prod"})
    completo = dict.fromkeys(
        """DB_URL DB_USERNAME DB_PASSWORD APP_ANALYTICS_SALT APP_MP_ACCESS_TOKEN APP_MP_WEBHOOK_SECRET
           APP_MAIL_FROM SMTP_HOST SMTP_USERNAME SMTP_PASSWORD APP_SUPPORT_EMAIL
           APP_LEGAL_NAME APP_LEGAL_ID APP_LEGAL_ADDRESS""".split(),
        "x",
    ) | {"SPRING_PROFILES_ACTIVE": "prod", "APP_JWT_SECRET": "s" * 32, "APP_BILLING_PROVIDER": "simulado"}
    cfg = config.from_env(completo)
    assert cfg.billing_provider == "mercadopago" and cfg.cookie_secure and not cfg.seed
    with pytest.raises(RuntimeError, match="32 bytes"):
        config.from_env(completo | {"APP_JWT_SECRET": "curto"})
