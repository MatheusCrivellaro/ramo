"""A versão dos termos que vale hoje e o registro de quem aceitou."""

from uuid import UUID, uuid4

from .errors import conflict

# Igual a TERMOS_VERSAO em frontend/src/data/legal.ts (um teste confere). Mude só quando a mudança for importante:
# toda conta passa a ver o pedido de novo aceite.
TERMS_VERSION = "2026-12-23"


def check_version(shown: str | None) -> None:
    """A tela diz qual versão mostrou. Se já não é a que vale, a pessoa não leu o que estaria aceitando."""
    if shown is not None and shown != TERMS_VERSION:
        raise conflict("Os termos de uso mudaram. Recarregue a página para ler a versão nova.")


async def record(core, con, user_id: UUID, occasion: str, ip: str | None, subscription_id: UUID | None = None) -> None:
    await con.execute(
        """INSERT INTO legal_acceptance (id, user_id, subscription_id, occasion, version, ip, accepted_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)""",
        uuid4(), user_id, subscription_id, occasion, TERMS_VERSION, ip and ip[:45], core.now(),
    )  # fmt: skip


async def pending(con, user_id: UUID) -> bool:
    return not await con.fetchval(
        "SELECT EXISTS (SELECT 1 FROM legal_acceptance WHERE user_id = $1 AND version = $2)", user_id, TERMS_VERSION
    )


async def forget(con, user_id: UUID) -> None:
    """Conta excluída: fica só o aceite ligado a uma compra, sem dono e sem IP, junto do registro financeiro."""
    await con.execute("DELETE FROM legal_acceptance WHERE user_id = $1 AND subscription_id IS NULL", user_id)
    await con.execute("UPDATE legal_acceptance SET ip = NULL WHERE user_id = $1", user_id)
