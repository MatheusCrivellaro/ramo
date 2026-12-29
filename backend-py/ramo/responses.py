"""Respostas JSON e o formato das datas."""

import json
from datetime import UTC, date, datetime
from decimal import Decimal
from enum import Enum
from uuid import UUID

from starlette.responses import Response


def iso(instant: datetime) -> str:
    """Instante em UTC, com a fração só do tamanho necessário (nenhuma, 3 ou 6 casas)."""
    instant = instant.astimezone(UTC)
    texto = f"{instant:%Y-%m-%dT%H:%M:%S}".rjust(19, "0")
    micros = instant.microsecond
    if micros:
        texto += f".{micros // 1000:03d}" if micros % 1000 == 0 else f".{micros:06d}"
    return texto + "Z"


def _converter(valor):
    if isinstance(valor, datetime):
        return iso(valor)
    if isinstance(valor, date):
        return valor.isoformat()
    if isinstance(valor, UUID):
        return str(valor)
    if isinstance(valor, Decimal):
        return float(valor)
    if isinstance(valor, Enum):
        return valor.name
    raise TypeError(f"Sem conversão para JSON: {type(valor)}")


def to_json(valor) -> bytes:
    return json.dumps(valor, ensure_ascii=False, separators=(",", ":"), default=_converter).encode()


class JsonResponse(Response):
    media_type = "application/json"

    def render(self, content) -> bytes:
        return to_json(content)
