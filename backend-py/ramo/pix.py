"""Pix: validação da chave e o "copia e cola" (BR Code)."""

import re
import unicodedata
from decimal import ROUND_HALF_UP, Decimal

from .errors import bad_request
from .text import blank, digits, trim
from .validation import parse_decimal

TIPOS = {"CPF", "CNPJ", "EMAIL", "TELEFONE", "ALEATORIA"}
_VALOR = re.compile(r"[0-9]{1,7}(\.[0-9]{1,2})?")
_UUID = re.compile(r"[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}")
# ASCII e até 77 caracteres: é o que o Banco Central aceita, e o tamanho no código tem só 2 dígitos.
_EMAIL = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
CENTAVOS = Decimal("0.01")


def _sem_acento(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.category(c).startswith("M"))


def canonical_type(raw: str) -> str | None:
    if blank(raw):
        return None
    tipo = _sem_acento(trim(raw)).upper()
    if tipo not in TIPOS:
        raise bad_request("Tipo de chave PIX inválido.")
    return tipo


def validate_key(key_type: str | None, key: str | None) -> None:
    if key_type is None or blank(key):
        raise bad_request("Informe o tipo e a chave PIX para habilitar o PIX.")
    n, chave = len(digits(key)), trim(key)
    confere = {
        "CPF": n == 11,
        "CNPJ": n == 14,
        "TELEFONE": _telefone(chave) is not None,
        "EMAIL": len(chave) <= 77 and _EMAIL.fullmatch(chave) is not None,
        "ALEATORIA": _UUID.fullmatch(chave) is not None,
    }[key_type]
    if not confere:
        raise bad_request("A chave PIX não confere com o tipo selecionado.")


def amounts_csv(amounts: list[str | None]) -> str | None:
    limpos = [trim(a) for a in amounts if not blank(a)]
    if not limpos:
        return None
    if any(not _VALOR.fullmatch(a) or Decimal(a) <= 0 for a in limpos):
        raise bad_request("Sugestão de valor inválida. Use um valor como 10,00.")
    return ",".join(str(Decimal(a).quantize(CENTAVOS)) for a in limpos)


def parse_amount(raw: str | None) -> Decimal | None:
    """Valor digitado pelo visitante; None quando ele não informou."""
    if blank(raw):
        return None
    valor = parse_decimal(trim(raw).replace(",", "."))
    # Mais de 2 casas: "0.001" viraria um código de R$ 0,00.
    if valor is None or not 0 < valor <= Decimal("99999.99") or valor.as_tuple().exponent < -2:
        raise bad_request("Valor inválido.")
    return valor


def payload(key_type: str | None, key: str, merchant: str | None, amount: Decimal | None) -> str:
    codigo = (
        _tlv("00", "01")
        + _tlv("26", _tlv("00", "br.gov.bcb.pix") + _tlv("01", _chave(key_type, key)))
        + _tlv("52", "0000")
        + _tlv("53", "986")
        + (_tlv("54", f"{amount.quantize(CENTAVOS, ROUND_HALF_UP):f}") if amount is not None else "")
        + _tlv("58", "BR")
        + _tlv("59", _nome(merchant))
        + _tlv("60", "BRASIL")
        + _tlv("62", _tlv("05", "***"))
        + "6304"
    )
    return codigo + crc16(codigo)


def _tlv(campo: str, valor: str) -> str:
    return f"{campo}{len(valor):02d}{valor}"


def _nome(nome: str | None) -> str:
    ascii_ = re.sub(r"[^\x20-\x7e]", "", _sem_acento(trim(nome or "")))
    if blank(ascii_):
        return "RAMO"
    return trim(ascii_[:25]) if len(ascii_) > 25 else ascii_


def _telefone(chave: str) -> str | None:
    """DDD e número, sem o zero da operadora nem o 55 do país. None quando não é um telefone brasileiro."""
    n = digits(chave).lstrip("0")
    if len(n) in (12, 13) and n.startswith("55"):
        n = n[2:]
    return n if len(n) in (10, 11) else None


def _chave(key_type: str | None, key: str) -> str:
    chave, tipo = trim(key), (key_type or "").upper()
    if tipo in ("CPF", "CNPJ"):
        return digits(chave)
    if tipo == "TELEFONE":
        return "+55" + (_telefone(chave) or digits(chave))
    return chave.lower() if tipo == "EMAIL" else chave


def crc16(data: str) -> str:
    crc = 0xFFFF
    for byte in data.encode():
        crc ^= byte << 8
        for _ in range(8):
            crc = (crc << 1 ^ 0x1021 if crc & 0x8000 else crc << 1) & 0xFFFF
    return f"{crc:04X}"
