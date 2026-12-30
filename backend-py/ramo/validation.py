"""Leitura e validação dos corpos JSON.

Em duas etapas: primeiro o tipo (qualquer desvio é "requisição malformada"), depois as regras de cada
campo, que juntam todas as mensagens em `errors` no formato "campo: mensagem".
"""

import json
import re
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from enum import Enum
from types import SimpleNamespace
from uuid import UUID

from .errors import bad_request, malformed
from .text import blank, length, safe_http_url, trim, valid_email

MAX_BODY = 1024 * 1024
MAX_DIGITS = 40  # algarismos e casas de um número decimal


class _Ausente:
    """Campo que não veio: diferente de null, que apaga o valor guardado."""

    def __bool__(self):
        return False


MISSING = _Ausente()
_UUID = re.compile(r"[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}")
_NUMERO = re.compile(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]{1,9})?")
_INSTANTE = re.compile(
    r"(\d{4}-\d\d-\d\dT\d\d:\d\d):(\d\d)(?:\.(\d{1,9}))?(Z|[+-]\d\d(?::?\d\d)?)", re.ASCII | re.IGNORECASE
)


def parse_uuid(raw: str) -> UUID:
    if not _UUID.fullmatch(raw):
        raise malformed()
    return UUID(raw)


def limited_decimal(raw: str) -> Decimal:
    """Decimal de tamanho razoável. `1e999999999` cabe em 11 letras, mas uma conta com ele travaria o servidor."""
    valor = Decimal(raw)
    if len(valor.as_tuple().digits) > MAX_DIGITS or abs(valor.as_tuple().exponent) > MAX_DIGITS:
        raise ValueError("número fora do razoável")
    return valor


def parse_decimal(raw: str) -> Decimal | None:
    if len(raw) > 2 * MAX_DIGITS or not _NUMERO.fullmatch(raw):
        return None
    try:
        return limited_decimal(raw)
    except (ValueError, ArithmeticError):
        return None


def parse_day(raw: str) -> date:
    try:
        if re.fullmatch(r"\d{4}-\d\d-\d\d", raw, re.ASCII):
            return date.fromisoformat(raw)
        return parse_instant(raw).date()
    except ValueError:
        raise malformed() from None


def parse_instant(raw: str) -> datetime:
    m = _INSTANTE.fullmatch(raw)
    if m is None:
        raise malformed()
    base, segundos, fracao, fuso = m.groups()
    try:
        instante = datetime.fromisoformat(f"{base}:{segundos}{'+00:00' if fuso in 'Zz' else fuso}")
        return instante.astimezone(UTC).replace(microsecond=int((fracao or "0")[:6].ljust(6, "0")))
    except (ValueError, OverflowError):
        raise malformed() from None


class Field:
    """Base dos campos. `required` é a mensagem usada quando o valor falta."""

    def __init__(self, required: str | None = None, tristate: bool = False):
        self.required, self.tristate = required, tristate

    def read(self, value):
        """Converte o valor recebido; tipo errado vira requisição malformada."""
        raise NotImplementedError

    def check(self, value, path: str, errors: list[str]) -> None:
        if value is None and self.required:
            errors.append(f"{path}: {self.required}")


class Text(Field):
    def __init__(self, required=None, *, min=0, max=None, size=None, pattern=None, message="", url=False, email=False):
        super().__init__(required)
        self.min, self.max, self.url, self.email, self.message = min, max, url, email, message
        self.size = size or f"tamanho deve ser entre {min} e {max}"
        self.pattern = re.compile(pattern, re.ASCII) if pattern else None

    def read(self, value):
        if isinstance(value, bool):
            return "true" if value else "false"
        if isinstance(value, (int, Decimal)):
            return str(value)
        if not isinstance(value, str) or "\0" in value or any("\ud800" <= c <= "\udfff" for c in value):
            raise malformed()
        return value

    def check(self, value, path, errors):
        if self.required and (value is None or not trim(value)):
            errors.append(f"{path}: {self.required}")
        if value is None:
            return
        if self.email and not valid_email(value):
            errors.append(f"{path}: deve ser um e-mail válido")
        if self.url and not blank(value) and not safe_http_url(value):
            errors.append(f"{path}: deve ser uma URL http ou https válida")
        if self.pattern and not self.pattern.fullmatch(value):
            errors.append(f"{path}: {self.message}")
        if self.max is not None and not self.min <= length(value) <= self.max:
            errors.append(f"{path}: {self.size}")


class Bool(Field):
    def __init__(self, default=None):
        super().__init__()
        self.default = default

    def read(self, value):
        if isinstance(value, bool):
            return value
        if isinstance(value, int):
            return value != 0
        if isinstance(value, str):
            texto = trim(value)
            if texto in ("true", "True", "TRUE"):
                return True
            if texto in ("false", "False", "FALSE"):
                return False
            if not texto:
                return self.default
        raise malformed()


class Int(Field):
    def __init__(self, required=None, *, min=None, max=None, below="", above=""):
        super().__init__(required)
        self.min, self.max = min, max
        self.below = below or f"deve ser maior que ou igual à {min}"
        self.above = above or f"deve ser menor que ou igual à {max}"

    def read(self, value):
        if isinstance(value, str):
            if not (value := trim(value)):
                return None
            if not re.fullmatch(r"[+-]?[0-9]{1,10}", value):
                raise malformed()
        elif isinstance(value, bool) or not isinstance(value, (int, Decimal)) or abs(value) >= 2**31:
            raise malformed()
        value = int(value)
        if not -(2**31) <= value < 2**31:
            raise malformed()
        return value

    def check(self, value, path, errors):
        super().check(value, path, errors)
        if value is None:
            return
        if self.min is not None and value < self.min:
            errors.append(f"{path}: {self.below}")
        if self.max is not None and value > self.max:
            errors.append(f"{path}: {self.above}")


class Number(Field):
    def read(self, value):
        if isinstance(value, str):
            if not (value := trim(value)):
                return None
            value = parse_decimal(value)
        if value is None or isinstance(value, bool) or not isinstance(value, (int, Decimal)):
            raise malformed()
        return Decimal(value)


class Uuid(Field):
    def read(self, value):
        if value == "":
            return None
        if not isinstance(value, str):
            raise malformed()
        return parse_uuid(trim(value))


class Instant(Field):
    def read(self, value):
        if isinstance(value, str):
            return parse_instant(trim(value)) if trim(value) else None
        if isinstance(value, bool) or not isinstance(value, (int, Decimal)):
            raise malformed()
        if abs(value) >= 10**12:  # muito além do ano 9999: recusado antes de qualquer conta
            raise malformed()
        try:
            return datetime(1970, 1, 1, tzinfo=UTC) + timedelta(microseconds=int(value * 1_000_000))
        except (OverflowError, ArithmeticError):
            raise malformed() from None


class Day(Field):
    def read(self, value):
        if isinstance(value, str):
            return parse_day(trim(value)) if trim(value) else None
        if isinstance(value, bool) or not isinstance(value, int):
            raise malformed()
        try:
            return date(1970, 1, 1) + timedelta(days=value)
        except OverflowError:
            raise malformed() from None


class Choice(Field):
    def __init__(self, kind: type[Enum], required=None):
        super().__init__(required)
        self.kind = kind

    def read(self, value):
        if isinstance(value, str) and value in self.kind.__members__:
            return self.kind[value]
        raise malformed()


class Raw(Field):
    def read(self, value):
        return value


class ListOf(Field):
    def __init__(self, item: Field, required=None, *, max=None, size="", nulls=False):
        super().__init__(required)
        self.item, self.max, self.size, self.nulls = item, max, size, nulls

    def read(self, value):
        if not isinstance(value, list):
            raise malformed()
        itens = [None if v is None else self.item.read(v) for v in value]
        if not self.nulls and None in itens:
            raise malformed()
        return itens

    def check(self, value, path, errors):
        super().check(value, path, errors)
        if value is None:
            return
        if self.max is not None and len(value) > self.max:
            errors.append(f"{path}: {self.size}")
        for i, item in enumerate(value):
            if item is not None:
                self.item.check(item, f"{path}[{i}]", errors)


class Schema(Field):
    """Um objeto JSON. Campos desconhecidos são ignorados; `parse` devolve os valores como atributos."""

    def __init__(self, tristate: bool = False, **fields: Field):
        super().__init__(tristate=tristate)
        self.fields = fields

    def read(self, value):
        if not isinstance(value, dict):
            raise malformed()
        lido = SimpleNamespace()
        for nome, campo in self.fields.items():
            bruto = value.get(nome, MISSING)
            if bruto is MISSING:
                pronto = MISSING if campo.tristate else getattr(campo, "default", None)
            elif bruto == "" and campo.tristate:
                pronto = MISSING  # vazio não apaga; quem apaga é o null
            elif bruto is None:
                pronto = getattr(campo, "default", None)
            else:
                pronto = campo.read(bruto)
            setattr(lido, nome, pronto)
        return lido

    def check(self, value, path, errors):
        if value is None or value is MISSING:
            return
        for nome, campo in self.fields.items():
            valor = getattr(value, nome)
            if valor is not MISSING:
                campo.check(valor, f"{path}.{nome}" if path else nome, errors)

    def parse(self, value) -> SimpleNamespace:
        lido = self.read(value)
        errors: list[str] = []
        self.check(lido, "", errors)
        if errors:
            raise bad_request(errors[0], errors=errors)
        return lido


def _constante_invalida(_):
    raise ValueError("NaN e Infinity não são JSON")


def loads(raw: bytes):
    try:
        return json.loads(raw.decode(), parse_float=limited_decimal, parse_constant=_constante_invalida)
    except (ValueError, RecursionError, ArithmeticError):
        raise malformed() from None


async def read_body(request) -> bytes:
    """Corpo inteiro na memória, com teto."""
    partes, total = [], 0
    async for parte in request.stream():
        total += len(parte)
        if total > MAX_BODY:
            raise malformed()
        partes.append(parte)
    return b"".join(partes)


async def body(request, schema: Schema) -> SimpleNamespace:
    tipo = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if tipo != "application/json" and not re.fullmatch(r"application/[a-z0-9.\-]+\+json", tipo):
        raise malformed()
    corpo = loads(await read_body(request))
    if isinstance(corpo, dict):  # só os nomes, para o registro do admin
        request.state.campos = [nome for nome in schema.fields if nome in corpo]
    return schema.parse(corpo)
