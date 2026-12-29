"""Leitura dos corpos: números absurdos, tipos trocados e texto que o banco não aceita."""

import time
from datetime import UTC, date, datetime
from decimal import Decimal

import pytest

from ramo.errors import ApiError
from ramo.validation import Day, Instant, Int, ListOf, Number, Schema, Text, loads, parse_decimal

ABSURDOS = ["1e999999999", "1e-999999999", "-1E+99999999", "1e41", "0." + "1" * 41, "1" * 5000]


@pytest.mark.parametrize("numero", ABSURDOS, ids=lambda n: n[:14])
@pytest.mark.parametrize("campo", [Instant(), Int(), Number(), Day()], ids=lambda c: type(c).__name__)
def test_numero_absurdo_e_recusado_na_hora(campo, numero):
    """Um Decimal de expoente enorme viraria um inteiro de um bilhão de algarismos em int()."""
    inicio = time.perf_counter()
    with pytest.raises(ApiError) as erro:
        Schema(quando=campo).parse(loads(b'{"quando":' + numero.encode() + b"}"))
    assert erro.value.status == 400
    assert time.perf_counter() - inicio < 0.5


@pytest.mark.parametrize(
    "numero", [10**12, -(10**12), 10**4000, Decimal("9e39"), 253402300800], ids=lambda n: str(n)[:9]
)
def test_instante_fora_do_calendario_e_recusado(numero):
    with pytest.raises(ApiError):
        Instant().read(numero)


@pytest.mark.parametrize("numero", ABSURDOS, ids=lambda n: n[:14])
def test_texto_com_numero_absurdo_nao_vira_decimal(numero):
    assert parse_decimal(numero) is None


async def test_numero_absurdo_pela_api(dono):
    grupo = await dono.grupo()
    corpo = f'{{"groupId":"{grupo}","title":"a","url":"https://a.com","publishAt":1e999999999}}'
    json = {"content-type": "application/json"}
    r = await dono("POST", "/api/v1/my/links", content=corpo, headers=json, espera=400)
    assert "malformados" in r.json()["detail"]
    nota = '{"google":{"rating":1e-999999999}}'
    await dono("PATCH", "/api/v1/my/page", content=nota, headers=json, espera=400)
    await dono("GET", f"/api/v1/public/pages/{dono.slug}/pix/brcode?valor=1e999999999")


def test_instantes_validos():
    assert Instant().read(1577836800) == datetime(2020, 1, 1, tzinfo=UTC)
    assert Instant().read(Decimal("1577836800.5")) == datetime(2020, 1, 1, microsecond=500_000, tzinfo=UTC)
    assert Instant().read("2020-01-01T00:00:00-03:00") == datetime(2020, 1, 1, 3, tzinfo=UTC)
    assert Day().read("2030-01-10") == date(2030, 1, 10)


@pytest.mark.parametrize("bruto", [b"", b"{", b"[1,]", b'{"a":NaN}', b"\xff\xfe", b"[" * 100_000])
def test_json_quebrado(bruto):
    with pytest.raises(ApiError):
        loads(bruto)


@pytest.mark.parametrize("valor", ["a\0b", "\ud800", [], {}])
def test_texto_que_o_banco_nao_aceita(valor):
    with pytest.raises(ApiError):
        Text().read(valor)


def test_junta_todos_os_erros():
    esquema = Schema(nome=Text("é obrigatório"), itens=ListOf(Schema(url=Text(url=True))))
    with pytest.raises(ApiError) as erro:
        esquema.parse({"nome": " ", "itens": [{"url": "x"}]})
    assert erro.value.extra["errors"] == [
        "nome: é obrigatório",
        "itens[0].url: deve ser uma URL http ou https válida",
    ]


async def test_corpo_gigante_ou_que_nao_e_objeto(dono):
    json = {"content-type": "application/json"}
    for corpo in ("[]", "null", '"oi"', "1", '{"bio":"' + "b" * 1_100_000 + '"}'):
        await dono("PATCH", "/api/v1/my/page", content=corpo, headers=json, espera=400)
    await dono("PATCH", "/api/v1/my/page", content="bio=1", espera=400)
