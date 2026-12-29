"""PostgreSQL: conexões, conversões e o executor das migrations.

As colunas de data são `timestamp` sem fuso e guardam UTC; no código os instantes têm sempre fuso.
"""

import hashlib
import json
import logging
import re
from datetime import UTC, datetime, timedelta
from pathlib import Path

import asyncpg

from .responses import to_json

log = logging.getLogger("ramo.db")
MIGRACOES = Path(__file__).parent.parent / "migracoes"
_TRAVA = 7263_1101  # impede duas instâncias de migrarem ao mesmo tempo
_EPOCA = datetime(2000, 1, 1, tzinfo=UTC)


def _instante_para_banco(valor: datetime) -> tuple[int]:
    return ((valor - _EPOCA) // timedelta(microseconds=1),)


def _instante_do_banco(valor: tuple[int]) -> datetime:
    return _EPOCA + timedelta(microseconds=valor[0])


async def _preparar(con: asyncpg.Connection) -> None:
    await con.set_type_codec(
        "timestamp", schema="pg_catalog", encoder=_instante_para_banco, decoder=_instante_do_banco, format="tuple"
    )
    await con.set_type_codec("json", schema="pg_catalog", encoder=lambda v: to_json(v).decode(), decoder=json.loads)


def dsn(url: str) -> str:
    """Aceita o formato JDBC, usado desde sempre em DB_URL."""
    return url.removeprefix("jdbc:")


async def connect(url: str, user: str, password: str, max_size: int = 6) -> asyncpg.Pool:
    return await asyncpg.create_pool(
        dsn(url),
        user=user,
        password=password,
        min_size=1,
        max_size=max_size,
        max_inactive_connection_lifetime=120,
        command_timeout=30,
        init=_preparar,
        server_settings={"application_name": "ramo-api", "timezone": "UTC"},
    )


def migrations() -> list[tuple[int, str, str]]:
    """(versão, arquivo, sql) em ordem numérica."""
    achadas = []
    for arquivo in MIGRACOES.glob("V*__*.sql"):
        versao = int(re.match(r"V(\d+)__", arquivo.name)[1])
        achadas.append((versao, arquivo.name, arquivo.read_text(encoding="utf-8").replace("\r\n", "\n")))
    return sorted(achadas)


async def migrate(pool: asyncpg.Pool) -> int:
    """Aplica o que falta, uma transação por arquivo. Rodar de novo não faz nada."""
    aplicadas = 0
    async with pool.acquire() as con:
        await con.execute("SELECT pg_advisory_lock($1)", _TRAVA)
        try:
            await con.execute(
                """CREATE TABLE IF NOT EXISTS schema_migracao (
                     versao      integer PRIMARY KEY,
                     arquivo     varchar(200) NOT NULL,
                     sha256      varchar(64)  NOT NULL,
                     aplicada_em timestamp    NOT NULL DEFAULT now())"""
            )
            feitas = {r["versao"]: r["sha256"] for r in await con.fetch("SELECT versao, sha256 FROM schema_migracao")}
            if not feitas and await con.fetchval("SELECT to_regclass('flyway_schema_history') IS NOT NULL"):
                feitas = await _herdar_do_flyway(con)
            for versao, arquivo, sql in migrations():
                resumo = hashlib.sha256(sql.encode()).hexdigest()
                if versao in feitas:
                    if feitas[versao] != resumo:
                        raise RuntimeError(f"A migration {arquivo} mudou depois de aplicada. Crie uma nova.")
                    continue
                async with con.transaction():
                    await con.execute(sql)
                    await _registrar(con, versao, arquivo, resumo)
                aplicadas += 1
        finally:
            await con.execute("SELECT pg_advisory_unlock($1)", _TRAVA)
    if aplicadas:
        log.info("Banco: %d migrations aplicadas", aplicadas)
    return aplicadas


async def _registrar(con, versao: int, arquivo: str, resumo: str) -> None:
    await con.execute(
        "INSERT INTO schema_migracao (versao, arquivo, sha256) VALUES ($1, $2, $3)", versao, arquivo, resumo
    )


async def _herdar_do_flyway(con) -> dict[int, str]:
    """Banco criado pela versão em Java: as migrations são as mesmas, só o registro muda de lugar."""
    versoes = {
        int(r["version"])
        for r in await con.fetch("SELECT version FROM flyway_schema_history WHERE success AND version IS NOT NULL")
    }
    feitas = {}
    for versao, arquivo, sql in migrations():
        if versao in versoes:
            feitas[versao] = hashlib.sha256(sql.encode()).hexdigest()
            await _registrar(con, versao, arquivo, feitas[versao])
    return feitas
