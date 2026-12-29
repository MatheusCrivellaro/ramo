"""Sobe a API: `python -m ramo`."""

import asyncio
import logging
import os

import uvicorn

from . import app, config

log = logging.getLogger("ramo")


async def main() -> None:
    cfg = config.from_env()
    core = await app.start(cfg)
    porta = int(os.environ.get("PORT") or os.environ.get("SERVER_PORT") or 8080)
    servidor = uvicorn.Server(
        uvicorn.Config(
            app.build(core),
            host=os.environ.get("HOST", "0.0.0.0"),
            port=porta,
            http="h11",
            ws="none",
            lifespan="off",
            log_config=None,
            access_log=False,
            server_header=False,
            proxy_headers=False,  # quem decide o IP do visitante é a portaria
            timeout_keep_alive=130,  # mais que o Caddy, que reaproveita as conexões por 2 minutos
            timeout_graceful_shutdown=20,
            h11_max_incomplete_event_size=16_384,
        )
    )
    log.info("Ramo no ar na porta %d (%s)", porta, "produção" if cfg.prod else "desenvolvimento")
    async with app.running(core):
        await servidor.serve()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    logging.getLogger("uvicorn").setLevel(logging.WARNING)
    asyncio.run(main())
