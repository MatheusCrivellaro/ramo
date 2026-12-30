"""Imagens enviadas pelo painel. Tudo é redesenhado em JPEG: o arquivo original nunca é servido."""

import hashlib
import io
import logging
import re
from datetime import timedelta
from pathlib import Path
from uuid import UUID, uuid4

from starlette.datastructures import UploadFile
from starlette.exceptions import HTTPException
from starlette.responses import FileResponse

from . import links
from .core import user_id
from .errors import bad_request, conflict, malformed, not_found, too_large
from .responses import JsonResponse

log = logging.getLogger("ramo.uploads")

MAX_FILES = 150
MAX_FILE = 6 * 1024 * 1024
MAX_REQUEST = 7 * 1024 * 1024
MAX_SIDE = 1600
# Bomba de descompressão. O JPEG é decodificado já reduzido; o PNG abre inteiro, com 4 bytes por pixel.
# MPO é o JPEG de alguns celulares, com mais de uma foto dentro: vale a primeira.
MAX_PIXELS = {"JPEG": 40_000_000, "MPO": 40_000_000, "PNG": 20_000_000}
# Uma hora: foto retirada do ar não pode continuar abrindo de um cache. Igual no Caddyfile.
CACHE = "public, max-age=3600"
HIDDEN = "suspensas"  # subpasta que nem a API nem o Caddy servem
FILE_NAME = re.compile(r"[0-9a-f-]{36}\.jpg")
FORMATO_INVALIDO = "Envie uma imagem JPG ou PNG."


async def upload(request):
    core, dono = request.app.state.core, user_id(request)
    conteudo = await _read_file(request)
    if not conteudo:
        raise bad_request("Escolha uma imagem para enviar.")
    return JsonResponse({"url": await store(core, dono, conteudo)}, 201)


async def _read_file(request) -> bytes:
    if not request.headers.get("content-type", "").lower().startswith("multipart/form-data"):
        raise malformed()
    if int(re.sub(r"[^0-9]", "", request.headers.get("content-length", ""))[:12] or 0) > MAX_REQUEST:
        raise too_large()
    receber, total = request._receive, 0

    async def com_teto():  # o Content-Length pode mentir ou faltar
        nonlocal total
        mensagem = await receber()
        total += len(mensagem.get("body", b""))
        if total > MAX_REQUEST:
            raise too_large()
        return mensagem

    request._receive = com_teto
    try:
        async with request.form(max_files=1, max_fields=5) as form:
            arquivo = form.get("file")
            if not isinstance(arquivo, UploadFile):
                raise malformed()
            if (arquivo.size or 0) > MAX_FILE:
                raise too_large()
            return await arquivo.read()
    except HTTPException:
        raise malformed() from None


async def serve(request):
    core, nome = request.app.state.core, request.path_params["name"]
    arquivo = Path(core.cfg.uploads_dir) / nome
    # O padrão do nome não deixa sair da pasta.
    if not FILE_NAME.fullmatch(nome) or not arquivo.is_file():
        raise not_found("Arquivo não encontrado.")
    return FileResponse(arquivo, media_type="image/jpeg", headers={"cache-control": CACHE})


async def store(core, owner: UUID, content: bytes) -> str:
    quantas = await core.pool.fetchval("SELECT count(*) FROM upload WHERE user_id = $1", owner)
    if quantas >= MAX_FILES and await _purge_unused(core, owner) == 0:
        raise bad_request("Você chegou ao limite de imagens. Remova alguma da página e tente de novo.")
    jpeg = await core.in_images(to_jpeg, content)
    if await _blocked(core, jpeg):
        raise bad_request("Esta imagem foi retirada do Ramo e não pode ser enviada de novo.")
    nome = f"{uuid4()}.jpg"
    async with core.tx() as con:
        # A trava faz a suspensão esperar este envio, e aí ela também esconde esta foto.
        if await con.fetchval("SELECT suspended_at FROM page WHERE user_id = $1 FOR SHARE", owner) is not None:
            raise conflict("Com a página suspensa, não dá para enviar fotos.")
        if await con.fetchval("SELECT blocked_at FROM app_user WHERE id = $1", owner) is not None:
            raise conflict("Com a conta bloqueada, não dá para enviar fotos.")
        await con.execute(
            "INSERT INTO upload (id, user_id, file_name, size_bytes, created_at) VALUES ($1, $2, $3, $4, $5)",
            uuid4(), owner, nome, len(jpeg), core.now(),
        )  # fmt: skip
        (Path(core.cfg.uploads_dir) / nome).write_bytes(jpeg)
    return f"{core.cfg.uploads_base_url.removesuffix('/')}/arquivos/{nome}"


async def _blocked(core, jpeg: bytes) -> bool:
    bloqueadas = await core.pool.fetch("SELECT sha256, look FROM blocked_image")
    if not bloqueadas:
        return False
    exata, aparencia = await core.in_images(fingerprint, jpeg)
    return any(b["sha256"] == exata or _look_alike(aparencia, b["look"]) for b in bloqueadas)


def fingerprint(jpeg: bytes) -> tuple[str, str | None]:
    """(resumo exato, aparência). A aparência resiste a salvar de novo e a mudar o tamanho; a recorte, não."""
    from PIL import Image

    with Image.open(io.BytesIO(jpeg)) as img:
        pontos = img.convert("L").resize((17, 16), Image.Resampling.BOX).tobytes()
    exata = hashlib.sha256(jpeg).hexdigest()
    if max(pontos) - min(pontos) < 16:  # imagem lisa: pareceria igual a qualquer outra imagem lisa
        return exata, None
    bits = (pontos[y * 17 + x] > pontos[y * 17 + x + 1] for y in range(16) for x in range(16))
    return exata, f"{int(''.join('01'[b] for b in bits), 2):064x}"


def _look_alike(a: str | None, b: str | None) -> bool:
    return a is not None and b is not None and (int(a, 16) ^ int(b, 16)).bit_count() <= 12


async def detach(con, page, file_name: str) -> None:
    """Tira da página o que usa esta foto."""
    fim = "%/" + file_name
    await con.execute("UPDATE page SET avatar_url = NULL WHERE id = $1 AND avatar_url LIKE $2", page["id"], fim)
    for coluna in ("theme_background", "theme_cover"):
        if ((page[coluna] or {}).get("imagemUrl") or "").endswith("/" + file_name):
            await con.execute(f"UPDATE page SET {coluna} = NULL WHERE id = $1", page["id"])
    await con.execute(
        """UPDATE link SET image_url = NULL WHERE image_url LIKE $2
           AND group_id IN (SELECT id FROM link_group WHERE page_id = $1)""",
        page["id"], fim,
    )  # fmt: skip


def locate(core, file_name: str) -> Path:
    """Onde o arquivo está: na pasta servida ou, com a página suspensa ou a conta bloqueada, na escondida."""
    pasta = Path(core.cfg.uploads_dir)
    escondido = pasta / HIDDEN / file_name
    return escondido if escondido.is_file() else pasta / file_name


async def set_hidden(core, con, owner: UUID, hidden: bool) -> None:
    """Tira do ar, ou devolve, todas as fotos da conta. Pode repetir sem problema."""
    servida = Path(core.cfg.uploads_dir)
    escondida = servida / HIDDEN
    escondida.mkdir(exist_ok=True)
    de, para = (servida, escondida) if hidden else (escondida, servida)
    for u in await con.fetch("SELECT file_name FROM upload WHERE user_id = $1", owner):
        if (de / u["file_name"]).is_file():
            (de / u["file_name"]).replace(para / u["file_name"])


async def delete_all(core, owner: UUID) -> None:
    await _delete(core, await core.pool.fetch("SELECT * FROM upload WHERE user_id = $1", owner))


async def _purge_unused(core, owner: UUID) -> int:
    """Apaga imagens que a página não usa mais. As da última hora ficam: podem estar em edição."""
    async with core.pool.acquire() as con:
        page = await con.fetchrow("SELECT * FROM page WHERE user_id = $1", owner)
        if page is None:
            return 0
        urls = [page["avatar_url"]]
        urls += [(page[coluna] or {}).get("imagemUrl") for coluna in ("theme_background", "theme_cover")]
        urls += [link["image_url"] for _, lista in await links.grouped(con, page["id"]) for link in lista]
        em_uso = {url.rsplit("/", 1)[-1] for url in urls if url}
        velhas = await con.fetch(
            "SELECT * FROM upload WHERE user_id = $1 AND created_at < $2", owner, core.now() - timedelta(hours=1)
        )
    sobras = [u for u in velhas if u["file_name"] not in em_uso]
    await _delete(core, sobras)
    return len(sobras)


async def _delete(core, uploads) -> None:
    for u in uploads:
        try:
            locate(core, u["file_name"]).unlink(missing_ok=True)
        except OSError:
            log.warning("Não foi possível apagar %s", u["file_name"])
        await core.pool.execute("DELETE FROM upload WHERE id = $1", u["id"])


def to_jpeg(content: bytes) -> bytes:
    """Reduz para no máximo 1600 px, põe fundo branco na transparência e descarta metadados."""
    from PIL import Image

    Image.MAX_IMAGE_PIXELS = None  # o teto é o nosso, conferido antes de decodificar
    try:
        with Image.open(io.BytesIO(content), formats=("JPEG", "PNG")) as img:
            largura, altura = img.size
            if largura * altura > MAX_PIXELS[img.format]:
                raise bad_request("A imagem é grande demais. Use uma foto menor.")
            k = min(1.0, MAX_SIDE / max(largura, altura))
            tamanho = max(1, round(largura * k)), max(1, round(altura * k))
            img.draft("RGB", tamanho)  # JPEG: já decodifica reduzido, com uma fração da memória
            if img.mode in ("RGBA", "LA", "PA", "La", "RGBa") or "transparency" in img.info:
                pronta = img if img.mode == "RGBA" else img.convert("RGBA")
                if pronta.size != tamanho:
                    pronta = pronta.resize(tamanho, Image.Resampling.BICUBIC)
                fundo = Image.new("RGB", tamanho, "white")
                fundo.paste(pronta, mask=pronta.getchannel("A"))
                pronta = fundo
            else:
                pronta = _rgb(img)
                if pronta.size != tamanho:
                    pronta = pronta.resize(tamanho, Image.Resampling.BICUBIC)
            saida = io.BytesIO()
            pronta.save(saida, "JPEG", quality=86)
            return saida.getvalue()
    except (OSError, ValueError, SyntaxError, IndexError):
        raise bad_request(FORMATO_INVALIDO) from None


def _rgb(img):
    if img.mode.startswith("I"):  # PNG de 16 bits em tons de cinza: sem dividir, tudo estouraria em branco
        img = img.point(lambda v: v / 256).convert("L")
    return img if img.mode == "RGB" else img.convert("RGB")
