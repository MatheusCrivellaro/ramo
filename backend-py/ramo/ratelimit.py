"""Limite de requisições: um balde de fichas por chave, com reposição contínua."""

import time
from collections import OrderedDict

MAX_KEYS = 50_000
IDLE_SECONDS = 600  # maior que a janela dos baldes: esquecer uma chave parada não dá fichas a mais


class Limiter:
    def __init__(self, per_minute: int, max_keys: int = MAX_KEYS, clock=time.monotonic):
        self.capacity, self.max_keys, self.clock = per_minute, max_keys, clock
        self._baldes: OrderedDict[str, tuple[float, float]] = OrderedDict()  # chave -> (fichas, último uso)

    def allow(self, key: str | None) -> bool:
        chave, agora = (key or "unknown")[:200], self.clock()
        fichas, antes = self._baldes.pop(chave, (float(self.capacity), agora))
        fichas = min(self.capacity, fichas + (agora - antes) * self.capacity / 60)
        permitido = fichas >= 1
        self._baldes[chave] = (fichas - 1 if permitido else fichas, agora)
        self._limpar(agora)
        return permitido

    def _limpar(self, agora: float) -> None:
        """A chave mais antiga fica na frente: basta olhar o começo da fila."""
        while self._baldes:
            chave, (_, uso) = next(iter(self._baldes.items()))
            if len(self._baldes) <= self.max_keys and agora - uso < IDLE_SECONDS:
                return
            del self._baldes[chave]

    @property
    def keys(self) -> int:
        """Não é `__len__` de propósito: um limite ainda sem chaves seria "falso" em um if."""
        return len(self._baldes)


class RateLimits:
    def __init__(self):
        self.auth = Limiter(10)
        self.refresh = Limiter(60)
        self.unlock = Limiter(5)
        self.contact = Limiter(5)
        self.report = Limiter(5)
        self.analytics = Limiter(60)
        self.public_read = Limiter(120)
        self.user_write = Limiter(120)
        self.places = Limiter(60)

    def for_visitor(self, method: str, path: str) -> Limiter | None:
        """Limite por IP da rota; None para rotas sem limite."""
        if path == "/api/v1/auth/refresh":
            return self.refresh
        if path.startswith("/api/v1/auth/"):
            return self.auth
        if path == "/api/v1/public/reports":
            return self.report
        if method == "POST" and path.startswith("/api/v1/public/pages/"):
            if path.endswith("/unlock"):
                return self.unlock
            if path.endswith("/contacts"):
                return self.contact
            if path.endswith(("/views", "/clicks")):
                return self.analytics
        # tls-check é chamado pelo Caddy, não pelo visitante.
        if method in ("GET", "HEAD") and path.startswith("/api/v1/public/") and path != "/api/v1/public/tls-check":
            return self.public_read
        return None
