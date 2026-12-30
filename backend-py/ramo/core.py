"""O núcleo: configuração, banco e recursos que os serviços compartilham."""

import asyncio
import contextlib
import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from uuid import UUID

import asyncpg

from . import tokens
from .config import Config
from .ratelimit import RateLimits

log = logging.getLogger("ramo")


class Core:
    def __init__(self, cfg: Config, pool: asyncpg.Pool):
        self.cfg, self.pool = cfg, pool
        self.limits = RateLimits()
        # Contas bloqueadas: a portaria recusa na hora o token que ainda valeria por minutos. Há um processo só.
        self.blocked: set[str] = set()
        self.gateway = _gateway(cfg)
        # BCrypt e imagens ocupam a CPU: ficam em filas próprias para não travar o DNS nem um ao outro.
        # Uma imagem por vez também segura o pico de memória.
        self.passwords = ThreadPoolExecutor(2, "senha")
        self.images = ThreadPoolExecutor(1, "imagem")
        self._tarefas: set[asyncio.Task] = set()

    def now(self) -> datetime:
        return datetime.now(UTC)

    @contextlib.asynccontextmanager
    async def tx(self):
        """Uma conexão dentro de uma transação."""
        async with self.pool.acquire() as con, con.transaction():
            yield con

    # ---- Trabalho depois da resposta ----

    def background(self, coro) -> asyncio.Task:
        """Roda sem segurar a resposta. Falha é registrada, nunca propagada."""

        async def protegida():
            try:
                await coro
            except Exception:
                log.exception("Falha em tarefa de segundo plano")

        tarefa = asyncio.create_task(protegida())
        self._tarefas.add(tarefa)
        tarefa.add_done_callback(self._tarefas.discard)
        return tarefa

    async def drain(self, seconds: float = 20) -> None:
        """Espera as tarefas pendentes (e-mails, cancelamentos), inclusive as que elas criarem."""
        with contextlib.suppress(TimeoutError):
            async with asyncio.timeout(seconds):
                while self._tarefas:
                    await asyncio.wait(set(self._tarefas))

    async def close(self) -> None:
        await self.drain()
        self.passwords.shutdown(wait=False)
        self.images.shutdown(wait=False)

    # ---- CPU fora do laço de eventos ----

    async def in_images(self, func, *args):
        return await asyncio.get_running_loop().run_in_executor(self.images, func, *args)

    async def hash_password(self, raw: str) -> str:
        return await asyncio.get_running_loop().run_in_executor(self.passwords, tokens.hash_password, raw)

    async def check_password(self, raw: str, hashed: str | None) -> bool:
        """Sem hash (conta inexistente), compara com uma isca: o tempo de resposta fica igual."""
        confere = await asyncio.get_running_loop().run_in_executor(
            self.passwords, tokens.check_password, raw, hashed or tokens.DECOY_HASH
        )
        return confere and hashed is not None


def _gateway(cfg: Config):
    if cfg.billing_provider == "mercadopago":
        from .mercadopago import MercadoPago

        return MercadoPago(cfg)
    from .simulated import Simulated

    return Simulated(cfg)


def user_id(request) -> UUID:
    """Dono do token. A portaria já validou a assinatura; aqui só se confere o formato."""
    from .errors import unauthorized

    try:
        return UUID(request.state.sub)
    except (ValueError, TypeError, AttributeError):
        raise unauthorized("Sessão inválida.") from None
