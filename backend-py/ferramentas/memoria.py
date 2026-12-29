"""Mede a memória da API em repouso e depois de carga. Serve para a versão em Python e para a em Java.

    python ferramentas/memoria.py -- python -m ramo
    python ferramentas/memoria.py -- java -Xmx160m -XX:+UseSerialGC -jar ../backend/target/ramo-api-1.0.0.jar

Mede o processo que escuta na porta, não o que foi chamado: `java` e `python` no PATH podem ser atalhos que
abrem outro processo. Usa os dados de demonstração e um PostgreSQL descartável na porta 5443.
"""

import argparse
import asyncio
import io
import os
import random
import subprocess
import sys
import tempfile
import time

import httpx
import psutil
from banco_local import postgres
from PIL import Image

PORTA = 8193
BASE = f"http://127.0.0.1:{PORTA}"
DEMO = {"email": "demo@cafejardim.com.br", "password": "cafejardim123"}
MB = 1024 * 1024


def escuta() -> psutil.Process:
    for c in psutil.net_connections("tcp"):
        if c.status == psutil.CONN_LISTEN and c.laddr.port == PORTA:
            return psutil.Process(c.pid)
    raise SystemExit(f"Ninguém escuta na porta {PORTA}.")


def mostra(nome: str, processo: psutil.Process) -> None:
    m = processo.memory_full_info()
    pico = getattr(m, "peak_wset", 0)
    print(
        f"{nome:<34} residente {m.rss / MB:6.1f} MB   só dele {m.uss / MB:6.1f} MB   pico {pico / MB:6.1f} MB",
        flush=True,
    )


async def repete(vezes: int, juntos: int, pedido) -> None:
    fila, codigos = iter(range(vezes)), {}

    async def trabalhador():
        for i in fila:
            r = await pedido(i)
            codigos[r.status_code] = codigos.get(r.status_code, 0) + 1

    inicio = time.perf_counter()
    await asyncio.gather(*(trabalhador() for _ in range(juntos)))
    print(f"    {vezes} pedidos, {vezes / (time.perf_counter() - inicio):.0f} por segundo, respostas {codigos}")


def foto(formato: str, lado: tuple[int, int]) -> bytes:
    """Pequena no arquivo e grande depois de aberta, que é o que pesa."""
    saida = io.BytesIO()
    Image.linear_gradient("L").resize(lado).convert("RGB").save(saida, formato)
    return saida.getvalue()


async def carga(processo: psutil.Process) -> None:
    def ip() -> dict:  # cada pedido vem de um visitante, senão o limite por IP responde no lugar da API
        return {"X-Forwarded-For": f"100.{random.randrange(128, 256)}.{random.randrange(256)}.{random.randrange(256)}"}

    async with httpx.AsyncClient(base_url=BASE, timeout=120) as http:
        publica = "/api/v1/public/pages/cafejardim"
        await repete(5000, 30, lambda i: http.get(publica, headers=ip()))
        await repete(2000, 30, lambda i: http.post(publica + "/views", headers=ip()))
        mostra("7 mil visitas", processo)
        await repete(60, 10, lambda i: http.post("/api/v1/auth/login", json=DEMO, headers=ip()))
        mostra("60 entradas (BCrypt)", processo)
        await repete(300, 10, lambda i: http.get(publica + "/qr?format=png", headers=ip()))
        await repete(300, 10, lambda i: http.get("/api/v1/public/share/cafejardim/imagem.png", headers=ip()))
        mostra("600 imagens geradas", processo)
        token = (await http.post("/api/v1/auth/login", json=DEMO, headers=ip())).json()["accessToken"]
        for nome, dados in (
            ("foto de celular", foto("JPEG", (4000, 3000))),
            ("PNG de 20 MP", foto("PNG", (5000, 4000))),
        ):
            await repete(
                20,
                4,
                lambda i, dados=dados: http.post(
                    "/api/v1/my/uploads", files={"file": dados}, headers={"Authorization": f"Bearer {token}"}
                ),
            )
            mostra(f"20 envios de {nome}", processo)
    await asyncio.sleep(20)
    mostra("20 s depois da carga", processo)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--h2", action="store_true", help="não informa o banco: o Java em dev usa o H2 dele")
    p.add_argument("comando", nargs="+")
    args = p.parse_args()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as pasta, postgres(5443) as url:
        env = os.environ | {
            "SERVER_PORT": str(PORTA),
            "APP_UPLOADS_DIR": pasta,
            "APP_GUARDIAN_ENABLED": "false",
            "APP_TRUST_FORWARDED_HEADERS": "true",
            "APP_TRUSTED_PROXIES": "127.0.0.1",
        }
        if not args.h2:
            env |= {"DB_URL": url, "DB_USERNAME": "ramo", "DB_PASSWORD": "ramo"}
        api = subprocess.Popen(args.comando, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        processo = None
        try:
            inicio = time.monotonic()
            while True:
                try:
                    if httpx.get(BASE + "/actuator/health/readiness").status_code == 200:
                        break
                except httpx.HTTPError:
                    pass
                if api.poll() is not None or time.monotonic() - inicio > 120:
                    sys.exit("A API não subiu.")
                time.sleep(0.1)
            print(f"no ar em {time.monotonic() - inicio:.1f} s")
            processo = escuta()
            time.sleep(10)
            mostra("repouso", processo)
            asyncio.run(carga(processo))
        finally:
            if processo and processo.is_running():
                processo.kill()
            api.kill()  # não faz nada se já terminou
            api.wait()


if __name__ == "__main__":
    main()
