"""Denúncias, suspensão de páginas e retirada de imagens.

A denúncia entra pelo site; quem decide usa `python -m ramo.moderacao`, no servidor. Prazos do Decreto 12.976/2026
em `Kind`. Toda decisão fica em `moderation_log`.
"""

import logging
import secrets
from datetime import timedelta
from enum import Enum
from urllib.parse import urlsplit
from uuid import uuid4

from starlette.responses import Response

from . import domains, http_client, mail, uploads
from .core import user_id
from .errors import bad_request, conflict, not_found
from .responses import JsonResponse
from .text import SAO_PAULO, blank, trim
from .validation import Choice, Schema, Text, body

log = logging.getLogger("ramo.moderation")
_LETRAS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"  # sem as que se confundem ao ditar


_UMA_LINHA = r"[^\x00-\x1f\x7f-\x9f]*"


class Kind(Enum):
    """(rótulo, horas para decidir). Sem horas: analisar com diligência."""

    INTIMA = ("Imagem íntima sem autorização", 2)
    MENOR = ("Risco a criança ou adolescente", 2)
    MULHER = ("Violência contra a mulher", 6)
    GOLPE = ("Golpe ou página falsa", None)
    MARCA = ("Uso indevido de marca, foto ou texto", None)
    ILEGAL = ("Outro conteúdo ilegal", None)
    OUTRO = ("Outro motivo", None)

    def __init__(self, label: str, hours: int | None):
        self.label, self.hours = label, hours


URGENTES = [k.name for k in Kind if k.hours]
REPORT = Schema(
    url=Text("é obrigatório", max=2048, size="é longo demais", pattern=_UMA_LINHA, message="tem caracteres inválidos"),
    kind=Choice(Kind, "é obrigatório"),
    description=Text("é obrigatória", max=2000, size="é longa demais"),
    name=Text(max=80, size="é longo demais", pattern=_UMA_LINHA, message="tem caracteres inválidos"),
    email=Text(max=254, size="é longo demais", email=True),
    website=Text(max=200),
)
APPEAL = Schema(text=Text("é obrigatório", max=2000, size="é longo demais"))


# ---- Pelo site ----


async def submit(request):
    core = request.app.state.core
    req = await body(request, REPORT)
    if req.kind is None:
        raise bad_request("Escolha o motivo da denúncia.")
    protocolo = "R" + "".join(secrets.choice(_LETRAS) for _ in range(8))
    resposta = JsonResponse({"protocol": protocolo}, 201)
    if not blank(req.website):  # armadilha para robôs: a resposta é igual
        return resposta
    email = None if blank(req.email) else trim(req.email).lower()
    async with core.tx() as con:
        page = await _page_of(core, con, req.url)
        # Um robô com o e-mail de outra pessoa não a enche de confirmações.
        avisar = email and not await con.fetchval(
            "SELECT EXISTS (SELECT 1 FROM report WHERE reporter_email = $1 AND created_at > $2)",
            email, core.now() - timedelta(minutes=10),
        )  # fmt: skip
        r = await con.fetchrow(
            """INSERT INTO report (id, protocol, page_id, url, kind, description, reporter_name, reporter_email,
                                   status, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ABERTA', $9) RETURNING *""",
            uuid4(), protocolo, page and page["id"], trim(req.url), req.kind.name, trim(req.description),
            None if blank(req.name) else trim(req.name), email, core.now(),
        )  # fmt: skip
    core.background(_alert(core, [r]))
    if avisar:
        mail.send(core, _received(email, r))
    return resposta


async def _page_of(core, con, url: str):
    """A página que o endereço aponta: ramo.bio/loja, só "loja", um domínio próprio ou uma foto."""
    texto = trim(url)
    if "." not in texto and "/" not in texto:
        return await con.fetchrow("SELECT * FROM page WHERE slug = $1", texto.lower())
    try:
        partes = urlsplit(texto if "://" in texto else "https://" + texto)
        host = domains.normalize(partes.hostname or "")
    except ValueError:
        return None
    pedacos = [p for p in partes.path.split("/") if p]
    if len(pedacos) >= 2 and pedacos[-2] == "arquivos":
        return await con.fetchrow(
            "SELECT p.* FROM page p JOIN upload u ON u.user_id = p.user_id WHERE u.file_name = $1", pedacos[-1]
        )
    if host.removeprefix("www.") == core.cfg.site_host:
        return await con.fetchrow("SELECT * FROM page WHERE slug = $1", pedacos[0].lower()) if pedacos else None
    return await con.fetchrow(
        "SELECT p.* FROM page p JOIN custom_domain d ON d.page_id = p.id WHERE d.host = $1 AND d.verified LIMIT 1",
        host,
    )


async def appeal(request):
    """O dono contesta a suspensão. Uma vez por suspensão."""
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, APPEAL)
    async with core.tx() as con:
        page = await con.fetchrow("SELECT * FROM page WHERE user_id = $1 FOR UPDATE", dono)
        if page is None or page["suspended_at"] is None:
            raise bad_request("Sua página não está suspensa.")
        if page["appealed_at"] is not None:
            raise conflict("Já recebemos a sua contestação. A resposta vai para o seu e-mail.")
        await con.execute("UPDATE page SET appealed_at = $2 WHERE id = $1", page["id"], core.now())
        await _log(core, con, page["slug"], "CONTESTACAO", trim(req.text), "dono da página")
    for para in core.cfg.oncall_emails:
        mail.send(
            core,
            mail.Message(
                para,
                f"Contestação da página {page['slug']}",
                "Um dono contestou a suspensão",
                ["Responda em até 24 horas. Para ler: python -m ramo.moderacao ver " + page["slug"]],
                "Abrir o Ramo",
                "/",
                "recusado",
                [("valores", [("Página", page["slug"])])],
                why="você cuida das denúncias do Ramo",
            ),
        )
    return Response(status_code=204)


# ---- Avisos a quem está de plantão ----


async def remind(core) -> None:
    """De meia em meia hora, enquanto houver denúncia urgente sem decisão."""
    abertas = await core.pool.fetch(
        "SELECT * FROM report WHERE status = 'ABERTA' AND kind = ANY($1::varchar[]) ORDER BY created_at", URGENTES
    )
    if abertas:
        await _alert(core, abertas)


async def _alert(core, reports: list) -> None:
    urgente = any(r["kind"] in URGENTES for r in reports)
    linhas = [f"{r['protocol']} · {Kind[r['kind']].label} · {_deadline(r)}" for r in reports]
    titulo = "URGENTE: denúncia no Ramo" if urgente else "Nova denúncia no Ramo"
    for para in core.cfg.oncall_emails:
        mail.send(
            core,
            mail.Message(
                para,
                f"{titulo} ({reports[0]['protocol']})" if len(reports) == 1 else f"{titulo} ({len(reports)} abertas)",
                "Há denúncia esperando decisão",
                ["Para ler e decidir, no servidor: python -m ramo.moderacao ver PROTOCOLO"],
                "Abrir o Ramo",
                "/",
                "recusado",
                [("itens", linhas)],
                why="você cuida das denúncias do Ramo",
            ),
        )
    if urgente and core.cfg.oncall_webhook:
        # Vai para um serviço de fora: só o protocolo e o prazo, nunca o endereço nem quem denunciou.
        texto = f"{titulo}\n" + "\n".join(f"{r['protocol']}: {_deadline(r)}" for r in reports)
        await http_client.request(
            "POST", core.cfg.oncall_webhook, headers={"Content-Type": "text/plain; charset=utf-8"}, body=texto.encode()
        )


def _deadline(r) -> str:
    horas = Kind[r["kind"]].hours
    if horas is None:
        return "sem prazo em horas"
    return f"decidir até {(r['created_at'] + timedelta(hours=horas)).astimezone(SAO_PAULO):%d/%m às %H:%M}"


def _received(email: str, r) -> mail.Message:
    tipo = Kind[r["kind"]]
    prazo = f"Vamos analisar em até {tipo.hours} horas." if tipo.hours else "Vamos analisar assim que possível."
    nota = "Em situação de violência contra a mulher, ligue 180. Em emergência, 190." if tipo.hours else ""
    return mail.Message(
        email,
        f"Recebemos sua denúncia ({r['protocol']})",
        "Recebemos sua denúncia",
        [f"{prazo} A decisão, com o motivo, chega neste e-mail."],
        "Ver as regras do Ramo",
        "/termos",
        "recibo",
        [("valores", [("Protocolo", r["protocol"]), ("Motivo", tipo.label)])],
        nota,
        why="este endereço foi informado em uma denúncia",
    )


# ---- Decisões ----


async def suspend(core, slug: str, reason: str, actor: str, protocol: str | None = None) -> None:
    async with core.tx() as con:
        page = await _locked(con, slug)
        await con.execute(
            "UPDATE page SET suspended_at = $2, suspended_reason = $3, appealed_at = NULL WHERE id = $1",
            page["id"], core.now(), reason,
        )  # fmt: skip
        await _log(core, con, slug, "SUSPENSAO", reason, actor, protocol)
        email = await con.fetchval("SELECT email FROM app_user WHERE id = $1", page["user_id"])
    # Depois de gravar: se o disco falhar, a página já saiu do ar e basta repetir o comando.
    await uploads.set_hidden(core, core.pool, page["user_id"], True)
    mail.send(
        core,
        mail.Message(
            email,
            "Sua página no Ramo foi suspensa",
            "Tiramos sua página do ar",
            [f"Motivo: {reason}", "Se você não concorda, conteste pelo painel. Uma pessoa vai rever a decisão."],
            "Contestar a decisão",
            "/painel",
            "recusado",
            [("destaque", ("Página", slug))],
        ),
    )


async def restore(core, slug: str, reason: str, actor: str) -> None:
    async with core.tx() as con:
        if await con.fetchval("DELETE FROM blocked_slug WHERE slug = $1 RETURNING slug", slug):
            await _log(core, con, slug, "ENDERECO LIBERADO", reason, actor)
            return  # a conta já foi excluída: não há página nem a quem avisar
        page = await _locked(con, slug)
        if page["suspended_at"] is None:
            raise bad_request("Esta página não está suspensa.")
        await con.execute(
            "UPDATE page SET suspended_at = NULL, suspended_reason = NULL, appealed_at = NULL WHERE id = $1",
            page["id"],
        )
        # Com a conta bloqueada, as fotos continuam escondidas até o desbloqueio.
        if await con.fetchval("SELECT blocked_at IS NULL FROM app_user WHERE id = $1", page["user_id"]):
            await uploads.set_hidden(core, con, page["user_id"], False)
        await _log(core, con, slug, "REATIVACAO", reason, actor)
        email = await con.fetchval("SELECT email FROM app_user WHERE id = $1", page["user_id"])
    mail.send(
        core,
        mail.Message(
            email,
            "Sua página no Ramo voltou",
            "A suspensão da sua página acabou",
            [f"Motivo: {reason}"],
            "Abrir meu painel",
            "/painel",
            blocks=[("destaque", ("Página", slug))],
        ),
    )


async def remove_photo(core, address: str, reason: str, actor: str, protocol: str | None = None) -> str | None:
    """Apaga a foto do disco e da página, e impede que ela volte. Devolve o endereço da página."""
    nome = address.split("?")[0].rstrip("/").rsplit("/", 1)[-1]
    if not uploads.FILE_NAME.fullmatch(nome):
        raise bad_request("Informe o endereço da foto, terminado em .jpg. Foto de outro site: suspenda a página.")
    arquivo = uploads.locate(core, nome)
    async with core.tx() as con:
        page = await con.fetchrow(
            "SELECT p.* FROM page p JOIN upload u ON u.user_id = p.user_id WHERE u.file_name = $1 FOR UPDATE OF p", nome
        )
        if page is None and not arquivo.is_file():
            raise not_found("Foto não encontrada.")
        if arquivo.is_file():
            exata, aparencia = await core.in_images(uploads.fingerprint, arquivo.read_bytes())
            await con.execute(
                "INSERT INTO blocked_image (sha256, look, created_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
                exata, aparencia, core.now(),
            )  # fmt: skip
        if page is not None:
            await uploads.detach(con, page, nome)
        await con.execute("DELETE FROM upload WHERE file_name = $1", nome)
        await _log(core, con, page and page["slug"], "FOTO REMOVIDA", f"{nome}: {reason}", actor, protocol)
        arquivo.unlink(missing_ok=True)
        email = page and await con.fetchval("SELECT email FROM app_user WHERE id = $1", page["user_id"])
    if email:
        mail.send(
            core,
            mail.Message(
                email,
                "Retiramos uma foto da sua página no Ramo",
                "Retiramos uma foto da sua página",
                [
                    f"Motivo: {reason}",
                    "O resto da página continua como estava. A mesma foto não pode ser enviada de novo.",
                ],
                "Abrir meu painel",
                "/painel",
                "recusado",
                [("destaque", ("Página", page["slug"]))],
                _review(core),
            ),
        )
    return page and page["slug"]


async def decide(core, protocol: str, accepted: bool, reason: str, actor: str) -> None:
    """Encerra a denúncia e conta a decisão a quem denunciou."""
    async with core.tx() as con:
        r = await con.fetchrow("SELECT * FROM report WHERE protocol = $1 FOR UPDATE", protocol.upper())
        if r is None:
            raise not_found("Denúncia não encontrada.")
        await con.execute(
            "UPDATE report SET status = $2, decision = $3, decided_at = $4 WHERE id = $1",
            r["id"], "ACEITA" if accepted else "RECUSADA", reason, core.now(),
        )  # fmt: skip
        slug = r["page_id"] and await con.fetchval("SELECT slug FROM page WHERE id = $1", r["page_id"])
        await _log(core, con, slug, "ACEITA" if accepted else "RECUSADA", reason, actor, r["protocol"])
    if r["reporter_email"]:
        mail.send(
            core,
            mail.Message(
                r["reporter_email"],
                f"Decidimos sobre a sua denúncia ({r['protocol']})",
                "O conteúdo saiu do ar" if accepted else "O conteúdo continua no ar",
                [f"Motivo: {reason}"],
                "Ver as regras do Ramo",
                "/termos",
                "recibo",
                [("valores", [("Protocolo", r["protocol"])])],
                _review(core),
                why="este endereço foi informado em uma denúncia",
            ),
        )


def _review(core) -> str:
    return f"Não concorda? Escreva para {core.cfg.support_email} e uma pessoa vai rever a decisão."


async def _locked(con, slug: str):
    page = await con.fetchrow("SELECT * FROM page WHERE slug = $1 FOR UPDATE", slug)
    if page is None:
        raise not_found("Página não encontrada.")
    return page


async def _log(core, con, slug, action: str, detail: str, actor: str, protocol: str | None = None) -> None:
    await con.execute(
        """INSERT INTO moderation_log (id, slug, action, detail, actor, protocol, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)""",
        uuid4(), slug, action, detail, actor, protocol and protocol.upper(), core.now(),
    )  # fmt: skip
