"""Gera as ilustrações dos e-mails (ramo/artes_email/) a partir de artes_email.html.

Precisa do Chrome e do Pillow (pip install pillow), que não fazem parte do sistema.
Uso: python ferramentas/artes_email.py [caminho do chrome]
"""

import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).resolve().parent
SAIDA = AQUI.parent / "ramo" / "artes_email"
ARTES = ("boas-vindas", "senha", "link-parado", "semana", "recibo", "recusado", "obrigado", "presente")
CHROME = sys.argv[1] if len(sys.argv) > 1 else r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def gera(nome: str) -> str:
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as pasta:
        foto = Path(pasta) / "a.png"
        subprocess.run(
            [CHROME, "--headless=new", f"--user-data-dir={pasta}/perfil", "--allow-file-access-from-files",
             "--hide-scrollbars", "--force-device-scale-factor=2", "--window-size=600,400",
             "--virtual-time-budget=3000", f"--screenshot={foto}", f"{(AQUI / 'artes_email.html').as_uri()}#{nome}"],
            check=True, capture_output=True, timeout=50,
        )  # fmt: skip
        with Image.open(foto) as img:
            img.convert("RGB").crop((0, 0, 1200, 500)).save(
                SAIDA / f"{nome}.jpg", quality=84, optimize=True, subsampling=0
            )
    return f"{nome}: {(SAIDA / f'{nome}.jpg').stat().st_size // 1024} KB"


with ThreadPoolExecutor(3) as fila:
    print("\n".join(fila.map(gera, ARTES)))
