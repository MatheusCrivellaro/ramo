"""PostgreSQL descartável, sem Docker nem instalação: para os testes, a paridade e o desenvolvimento.

    python ferramentas/banco_local.py [porta] [pasta]

Usa os binários do pacote pixeltable-pgserver (requirements-dev.txt). Pare com Ctrl+C.
"""

import contextlib
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path


def _binario(nome: str) -> str:
    import pixeltable_pgserver

    pasta = Path(pixeltable_pgserver.__file__).parent / "pginstall" / "bin"
    return str(pasta / (nome + (".exe" if os.name == "nt" else "")))


@contextlib.contextmanager
def postgres(porta: int, pasta: str | Path | None = None):
    """Sobe um servidor só em 127.0.0.1 e devolve a URL. Usuário e senha: ramo."""
    with contextlib.ExitStack() as saida:
        if pasta is None:
            pasta = saida.enter_context(tempfile.TemporaryDirectory(prefix="ramo-pg-", ignore_cleanup_errors=True))
        dados = Path(pasta) / "dados"
        if not (dados / "PG_VERSION").exists():
            senha = Path(pasta) / "senha.txt"
            senha.write_text("ramo")
            subprocess.run(
                [_binario("initdb"), "-D", str(dados), "-U", "ramo", f"--pwfile={senha}", "-A", "scram-sha-256",
                 "-E", "UTF8", "--no-locale", "--no-sync"],
                check=True, stdout=subprocess.DEVNULL,
            )  # fmt: skip
        opcoes = f"-p {porta} -c listen_addresses=127.0.0.1 -c fsync=off -c unix_socket_directories="
        subprocess.run(
            [_binario("pg_ctl"), "-D", str(dados), "-w", "-l", str(Path(pasta) / "log.txt"), "-o", opcoes, "start"],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )  # fmt: skip
        try:
            yield f"postgresql://127.0.0.1:{porta}/postgres"
        finally:
            subprocess.run(
                [_binario("pg_ctl"), "-D", str(dados), "-m", "immediate", "-w", "stop"],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )  # fmt: skip


if __name__ == "__main__":
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 5433
    with postgres(porta, sys.argv[2] if len(sys.argv) > 2 else None) as url:
        print(f"PostgreSQL no ar. DB_URL={url} DB_USERNAME=ramo DB_PASSWORD=ramo", flush=True)
        with contextlib.suppress(KeyboardInterrupt):
            while True:
                time.sleep(60)
