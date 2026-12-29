"""Quem é admin, decidido só no servidor: `docker compose exec api python -m ramo.administracao --help`."""

import argparse
import asyncio
import sys

from . import auth, config, db
from .core import Core
from .errors import ApiError, not_found
from .text import SAO_PAULO, trim


def _argumentos() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="python -m ramo.administracao", description="Quem entra no painel de admin.")
    acoes = p.add_subparsers(dest="acao", required=True)
    for nome, ajuda in (
        ("liberar", "torna admin uma conta que já existe, ou destrava quem errou o código demais"),
        ("remover", "tira o acesso de admin e encerra a sessão dele"),
    ):
        acoes.add_parser(nome, help=ajuda).add_argument("email", metavar="EMAIL")
    acoes.add_parser("listar", help="quem é admin hoje")
    return p


async def executar(core, argv: list[str]) -> str:
    a = _argumentos().parse_args(argv)
    if a.acao == "listar":
        admins = await core.pool.fetch(
            "SELECT email, admin_since FROM app_user WHERE admin_since IS NOT NULL ORDER BY admin_since"
        )
        return "\n".join(f"{u['email']}  desde {u['admin_since'].astimezone(SAO_PAULO):%d/%m/%Y}" for u in admins) or (
            "Nenhum admin."
        )
    async with core.tx() as con:
        achado = await auth.find_by_email(con, trim(a.email))
        user = await auth.lock_user(con, achado["id"]) if achado else None
        if user is None:
            raise not_found("Não há conta com esse e-mail. Crie a conta no site e rode de novo.")
        await con.execute("DELETE FROM admin_code WHERE user_id = $1", user["id"])
        if a.acao == "liberar":
            if user["blocked_at"] is not None:
                raise SystemExit("Esta conta está bloqueada. Desbloqueie antes.")
            await con.execute(
                "UPDATE app_user SET admin_since = coalesce(admin_since, $2) WHERE id = $1", user["id"], core.now()
            )
            return f"{user['email']} é admin. Entre no site e abra {core.cfg.base}/admin"
        await con.execute("UPDATE app_user SET admin_since = NULL WHERE id = $1", user["id"])
        await con.execute("DELETE FROM admin_session WHERE user_id = $1", user["id"])
        return f"{user['email']} não é mais admin."


async def _principal() -> None:
    cfg = config.from_env()
    pool = await db.connect(cfg.db_url, cfg.db_username, cfg.db_password, max_size=2)
    core = Core(cfg, pool)
    try:
        print(await executar(core, sys.argv[1:]))
    except ApiError as e:
        raise SystemExit(e.detail) from None
    finally:
        await core.close()
        await pool.close()


if __name__ == "__main__":
    asyncio.run(_principal())
