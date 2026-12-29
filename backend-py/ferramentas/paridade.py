"""Prova de paridade: a mesma conversa com o Java e com o Python, comparada resposta a resposta.

    python ferramentas/paridade.py caminho/ramo-api-1.0.0.jar [--java caminho/java] [--logs pasta]

Sobe os dois do zero (Java na 8191 com H2, Python na 8192 com PostgreSQL descartável), repete o roteiro e
compara status, corpo e cabeçalhos. Identificadores e horas mudam de um para o outro: são trocados pela ordem
em que aparecem. Diferença conhecida e aceita fica em ACEITAS, com o motivo.
"""

import argparse
import contextlib
import io
import os
import re
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx
import roteiro
import segno
from banco_local import postgres
from PIL import Image, ImageChops

RAIZ = Path(__file__).resolve().parent.parent
CABECALHOS = """content-type cache-control content-disposition x-content-type-options x-frame-options pragma
    expires content-security-policy referrer-policy permissions-policy x-xss-protection location allow vary
    access-control-allow-origin access-control-allow-credentials access-control-allow-methods
    access-control-allow-headers access-control-expose-headers access-control-max-age""".split()

ACEITAS = {
    "caminho-barra-dupla": "caminho ambíguo: o Python responde 400 em português; o Java, 401",
    "caminho-ponto-e-virgula": "caminho ambíguo: o Python responde 400 em português; o Java, 401",
    "caminho-barra-codificada": "caminho ambíguo: mesmo 400, mas o Java devolve o HTML do Tomcat",
    "cadastro-senha-73-bytes": "o Java estoura com 500; o Python explica com 400",
    "demo-contatos": "no Java os dois contatos de demonstração podem nascer no mesmo instante",
    "dominio-publico": "o Spring manda um Content-Disposition inofensivo por causa do .br no caminho",
    "dominio-nao-verificado": "o Spring manda um Content-Disposition inofensivo por causa do ponto no caminho",
    "envio-json": "o Java estoura com 500; o Python responde 400",
    "pagina-remendo-17": "o Java estoura com 500 (endereço longo demais para o banco); o Python explica com 400",
    "pagina-social-nulo": "o Java estoura com 500; o Python responde 400",
}


POSICAO = "ao mudar um link de grupo, o Java conta o próprio link e pula um número; a ordem é a mesma"


class Cliente:
    """Fala com um dos servidores e anota tudo que ouve."""

    def __init__(self, base: str):
        self.http = httpx.Client(base_url=base, timeout=60)
        self.notas: list[tuple[str, str, httpx.Response]] = []
        self.token: str | None = None

    def __call__(self, nome, metodo, caminho, corpo=None, *, token=True, cookie=None, ip=None, bruto=None, **kw):
        n = len(self.notas)
        # Um visitante por pedido: os limites por IP só entram onde o roteiro quer testá-los.
        cabecalhos = {"X-Forwarded-For": ip or f"200.1.{n // 250}.{n % 250 + 1}"} | kw.pop("headers", {})
        if token:
            cabecalhos["Authorization"] = f"Bearer {token if isinstance(token, str) else self.token}"
        if cookie:
            cabecalhos["Cookie"] = f"ramo_refresh={cookie}"
        if corpo is not None:
            kw["json"] = corpo
        if bruto is not None:
            kw["content"] = bruto
            cabecalhos["Content-Type"] = "application/json"
        try:
            r = self.http.request(metodo, caminho, headers=cabecalhos, **kw)
        except httpx.TransportError:  # o Tomcat às vezes derruba a conexão no meio de um envio grande demais
            print(f"{self.http.base_url}: conexão derrubada em {nome}; repetindo")
            r = self.http.request(metodo, caminho, headers=cabecalhos, **kw)
        while r.status_code == 429 and not nome.startswith("limite"):  # o roteiro é mais rápido que uma pessoa
            time.sleep(3)
            r = self.http.request(metodo, caminho, headers=cabecalhos, **kw)
        self.http.cookies.clear()
        self.notas.append((nome, f"{metodo} {caminho} {str(corpo or bruto or '')[:160]}", r))
        return r

    def entrar(self, email, senha):
        r = self("login", "POST", "/api/v1/auth/login", {"email": email, "password": senha}, token=False)
        self.token = r.json()["accessToken"]


# ---- Comparação ----

_UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
_INSTANTE = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z")


class Normaliza:
    """Troca o que muda a cada execução por um nome estável. O dia fica: só a hora exata some."""

    def __init__(self):
        self.ids: dict[str, str] = {}

    def texto(self, s: str) -> str:
        s = _UUID.sub(lambda m: self.ids.setdefault(m[0], f"<id{len(self.ids)}>"), s)
        s = re.sub(r"(\d\d/\d\d/\d{4}) \d\d:\d\d", r"\1 <hora>", s)
        return _INSTANTE.sub(lambda m: m[0] if m[0].startswith(("2019", "2020", "204")) else m[0][:10] + "T<hora>", s)

    def valor(self, v, chave=None):
        if chave in ("accessToken", "txtValue") and v:
            return f"<{chave}>"
        if isinstance(v, dict):
            return {k: self.valor(x, k) for k, x in v.items()}
        if isinstance(v, list):
            return [self.valor(x) for x in v]
        return self.texto(v) if isinstance(v, str) else v

    def resposta(self, r: httpx.Response) -> dict:
        tipo = r.headers.get("content-type", "")
        saida = {"status": r.status_code}
        for h in CABECALHOS:
            if h in r.headers:
                saida[h] = self.texto(", ".join(r.headers.get_list(h))).replace("; ", ";").replace("UTF-8", "utf-8")
        if cookie := r.headers.get("set-cookie"):
            cookie = re.sub(r"=[^;]{20,}?;", "=<valor>;", cookie, count=1).lower()
            cookie = re.sub(r"expires=(?!thu, 01 jan 1970)[^;]+", "expires=<data>", cookie)
            saida["set-cookie"] = sorted(cookie.split("; "))
        if "json" in tipo:
            corpo = r.json()
            saida["corpo"] = self.valor(corpo)
            if isinstance(corpo, dict):
                if "problem" not in tipo and set(corpo) != {"id", "slug"}:  # no cadastro o Java sorteia a ordem
                    saida["ordem dos campos"] = list(corpo)
                if erros := corpo.get("errors"):  # o Java sorteia a ordem dos erros a cada pedido
                    detalhe = "um dos erros" if corpo["detail"] in erros else corpo["detail"]
                    saida["corpo"] |= {"errors": sorted(erros), "detail": detalhe}
                if "qrSvg" in corpo:
                    saida["corpo"]["qrSvg"] = le_qr(Image.open(io.BytesIO(pinta(corpo["qrSvg"]))), corpo["payload"])
        elif "svg" in tipo or ("/qr" in str(r.url) and r.status_code == 200):
            conteudo = "http://localhost:5173/" + str(r.url).split("/")[-2] + "?o=qr"
            saida["corpo"] = le_qr(Image.open(io.BytesIO(r.content if "png" in tipo else pinta(r.text))), conteudo)
        elif tipo.startswith("image/"):
            saida["imagem"] = r.content
        else:
            saida["corpo"] = self.texto(r.text)
        return saida


def pinta(svg: str) -> bytes:
    """O QR em SVG virado em PNG, seja qual for o jeito de escrever o caminho."""
    lado = int(re.search(r'viewBox="0 0 (\d+)', svg)[1])
    img = Image.new("L", (lado, lado), 255)
    for x, y, w, h in re.findall(r"M\s*(\d+)[ ,](\d+)\s*h\s*(\d+)\s*v\s*(\d+)", svg):
        img.paste(0, (int(x), int(y), int(x) + int(w), int(y) + int(h)))
    saida = io.BytesIO()
    img.save(saida, "PNG")
    return saida.getvalue()


def le_qr(img: Image.Image, conteudo: str) -> str:
    """Confere que o desenho é um QR válido do conteúdo, com qualquer das 8 máscaras.

    As duas bibliotecas escolhem máscaras diferentes; a máscara vai anotada no próprio QR e o leitor a desfaz.
    """
    escuros = img.convert("L").point(lambda v: 255 if v < 128 else 0)
    x0, y0, x1, _ = escuros.getbbox()
    for mascara in range(8):
        qr = segno.make(conteudo, error="m", micro=False, boost_error=False, encoding="utf-8", eci=True, mask=mascara)
        n = len(qr.matrix)
        lado = (x1 - x0) / n
        if all(
            bool(escuros.getpixel((int(x0 + (c + 0.5) * lado), int(y0 + (linha + 0.5) * lado)))) == bool(modulo)
            for linha, modulos in enumerate(qr.matrix)
            for c, modulo in enumerate(modulos)
        ):
            return f"QR de {img.width} px, {n} módulos, margem {x0}, com o conteúdo certo"
    return f"QR DIFERENTE: {hash(img.tobytes())}"


def compara_imagem(a: bytes, b: bytes) -> str | None:
    x, y = (Image.open(io.BytesIO(i)).convert("RGB") for i in (a, b))
    if x.size != y.size:
        return f"tamanho {x.size} e {y.size}"
    histograma = ImageChops.difference(x, y).convert("L").histogram()
    media = sum(v * n for v, n in enumerate(histograma)) / (x.width * x.height)
    return None if media < 4 else f"diferença média de {media:.2f} em 255 por pixel"


def diferencas(a, b, onde="") -> list[str]:
    if isinstance(a, dict) and isinstance(b, dict):
        saida = []
        for k in [*a, *(k for k in b if k not in a)]:
            if k not in a or k not in b:
                saida.append(f"{onde}{k}: java={a.get(k, '(falta)')!r:.200} python={b.get(k, '(falta)')!r:.200}")
            elif k == "imagem":
                saida += [f"imagem: {motivo}"] if (motivo := compara_imagem(a[k], b[k])) else []
            else:
                saida += diferencas(a[k], b[k], f"{onde}{k}.")
        return saida
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        return [d for i, (x, y) in enumerate(zip(a, b)) for d in diferencas(x, y, f"{onde}{i}.")]
    return [] if a == b and type(a) is type(b) else [f"{onde[:-1]}: java={a!r:.300} python={b!r:.300}"]


def compara(java: Cliente, py: Cliente) -> int:
    nj, np = Normaliza(), Normaliza()
    ruins, aceitas = 0, set()
    if len(java.notas) != len(py.notas):
        print(f"ROTEIROS DE TAMANHO DIFERENTE: java={len(java.notas)} python={len(py.notas)}")
        ruins += 1
    for (nome, pedido, rj), (nome_py, _, rp) in zip(java.notas, py.notas):
        lista = diferencas(nj.resposta(rj), np.resposta(rp))
        if nome != nome_py:
            lista.insert(0, f"passos fora de ordem: {nome} e {nome_py}")
        so_posicao = nome.startswith(("link-muda-", "grupos-cheios")) and all("position: " in d for d in lista)
        if lista and (nome in ACEITAS or so_posicao):
            aceitas.add(nome)
        elif lista:
            ruins += 1
            print(f"\n[{nome}] {pedido}")
            for d in lista[:12]:
                print("   ", d)
    print(f"\n{len(java.notas)} requisições comparadas: {ruins} diferentes, {len(aceitas)} com diferença aceita.")
    for nome in sorted(aceitas):
        print(f"  aceita: {nome}: {ACEITAS.get(nome, POSICAO)}")
    return ruins


# ---- Servidores ----


@contextlib.contextmanager
def servidor(nome, comando, porta, pasta, env):
    registro = pasta / f"{nome}.log"
    with open(registro, "wb") as log:
        processo = subprocess.Popen(comando, stdout=log, stderr=log, env=os.environ | env, cwd=RAIZ)
        try:
            for _ in range(240):
                with contextlib.suppress(httpx.HTTPError):
                    if httpx.get(f"http://127.0.0.1:{porta}/actuator/health/readiness").status_code == 200:
                        break
                if processo.poll() is not None:
                    raise SystemExit(f"{nome} não subiu:\n" + registro.read_text("utf-8", "replace")[-3000:])
                time.sleep(0.5)
            yield processo
        finally:
            processo.terminate()
            processo.wait(20)


def main() -> int:
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("jar")
    args.add_argument("--java", default="java")
    args.add_argument("--logs", help="pasta para guardar os logs dos dois servidores")
    op = args.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    with contextlib.ExitStack() as pilha:
        pasta = Path(op.logs or pilha.enter_context(tempfile.TemporaryDirectory(ignore_cleanup_errors=True)))
        pasta.mkdir(parents=True, exist_ok=True)
        jar = [op.java, "-Xmx300m", "-jar", str(Path(op.jar).resolve()), "--server.port=8191",
               "--app.trust-forwarded-headers=true", "--app.trusted-proxies=127.0.0.1", "--app.guardian.enabled=false",
               f"--app.billing.webhook-secret={roteiro.SEGREDO_WEBHOOK}"]  # fmt: skip
        python = {
            "DB_URL": pilha.enter_context(postgres(5441)),
            "DB_USERNAME": "ramo",
            "DB_PASSWORD": "ramo",
            "HOST": "127.0.0.1",
            "PORT": "8192",
            "APP_TRUST_FORWARDED_HEADERS": "true",
            "APP_TRUSTED_PROXIES": "127.0.0.1",
            "APP_GUARDIAN_ENABLED": "false",
            "APP_MP_WEBHOOK_SECRET": roteiro.SEGREDO_WEBHOOK,
            "PYTHONUTF8": "1",
        }
        pilha.enter_context(servidor("java", jar, 8191, pasta, {"APP_UPLOADS_DIR": str(pasta / "arquivos-java")}))
        python["APP_UPLOADS_DIR"] = str(pasta / "arquivos-python")
        pilha.enter_context(servidor("python", [sys.executable, "-m", "ramo"], 8192, pasta, python))
        with ThreadPoolExecutor(2) as dupla:
            return compara(*dupla.map(conversar, (8191, 8192)))


def conversar(porta: int) -> Cliente:
    api = Cliente(f"http://127.0.0.1:{porta}")
    try:
        roteiro.executa(api)
    except (KeyError, StopIteration, ValueError, IndexError) as e:
        nome, _, r = api.notas[-1]
        print(f"O roteiro parou na porta {porta}, em {nome}: {e!r}\n{r.text[:500]}")
    return api


if __name__ == "__main__":
    sys.exit(1 if main() else 0)
