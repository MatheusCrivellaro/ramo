"""Grupos, links, blocos de texto e produtos do dono."""

import hashlib
import hmac
from uuid import UUID, uuid4

from starlette.responses import Response

from . import plans
from .core import user_id
from .errors import bad_request, not_found, plan_required
from .pages import own_page
from .responses import JsonResponse
from .text import blank, length, safe_http_url, trim
from .validation import MISSING, Bool, Instant, Int, ListOf, Schema, Text, Uuid, body, parse_uuid

_TITULO_GRUPO = dict(max=80, size="é longo demais")
GROUP = Schema(
    title=Text(**_TITULO_GRUPO),
    collapsible=Bool(),
    layout=Text(pattern="lista|grade-2|grade-3", message="layout inválido"),
)
_COMUNS = dict(
    url=Text(url=True, max=2048, size="é longa demais"),
    emoji=Text(max=16),
    highlighted=Bool(),
    highlightOnlyWhenOpen=Bool(),
    badge=Text(max=24),
    publishAt=Instant(),
    expireAt=Instant(),
    imageUrl=Text(url=True, max=2048, size="é longa demais"),
    appearance=Text(pattern="padrao|miniatura|post|destaque", message="apresentação inválida"),
    body=Text(max=500, size="é longo demais"),
    priceCents=Int(min=1, max=99_999_999, below="deve ser maior que zero", above="é alto demais"),
    embedEnabled=Bool(),
)
CREATE_LINK = Schema(
    groupId=Uuid("é obrigatório"),
    title=Text("é obrigatório", max=120, size="é longo demais"),
    kind=Text(pattern="link|texto|produto", message="tipo inválido"),
    **_COMUNS,
)
UPDATE_LINK = Schema(
    groupId=Uuid(),
    title=Text(max=120, size="é longo demais"),
    enabled=Bool(),
    lockCode=Text(max=32, size="é longo demais"),
    lockHint=Text(max=80, size="é longa demais"),
    **{**_COMUNS, "publishAt": Instant(tristate=True), "expireAt": Instant(tristate=True)},  # null tira a data
)
REORDER = Schema(orderedIds=ListOf(Uuid(), "é obrigatória"))

URL_INVALIDA = "A URL deve começar com http:// ou https://."


# ---- Grupos ----


async def list_groups(request):
    async with request.app.state.core.pool.acquire() as con:
        page = await own_page(con, user_id(request))
        return JsonResponse(await groups_view(con, page["id"]))


async def create_group(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, GROUP)
    async with core.tx() as con:
        page = await own_page(con, dono, lock=True)
        grupo = await con.fetchrow(
            """INSERT INTO link_group (id, page_id, title, collapsible, layout, position)
               VALUES ($1, $2, $3, $4, $5,
                       (SELECT coalesce(max(position) + 1, 0) FROM link_group WHERE page_id = $2)) RETURNING *""",
            uuid4(), page["id"], _limpo(req.title), bool(req.collapsible), req.layout,
        )  # fmt: skip
        return JsonResponse(_group_view(grupo, []), 201)


async def update_group(request):
    core, dono, grupo_id = request.app.state.core, user_id(request), parse_uuid(request.path_params["id"])
    req = await body(request, GROUP)
    async with core.tx() as con:
        await own_page(con, dono, lock=True)  # duas mudanças ao mesmo tempo: a segunda parte do que a primeira gravou
        grupo = await _own_group(con, dono, grupo_id)
        grupo = await con.fetchrow(
            "UPDATE link_group SET title = $2, collapsible = $3, layout = $4 WHERE id = $1 RETURNING *",
            grupo_id,
            grupo["title"] if req.title is None else _limpo(req.title),
            grupo["collapsible"] if req.collapsible is None else req.collapsible,
            grupo["layout"] if req.layout is None else req.layout,
        )
        links = await con.fetch("SELECT * FROM link WHERE group_id = $1 ORDER BY position, created_at", grupo_id)
        return JsonResponse(_group_view(grupo, links))


async def delete_group(request):
    core, dono, grupo_id = request.app.state.core, user_id(request), parse_uuid(request.path_params["id"])
    async with core.tx() as con:
        await own_page(con, dono, lock=True)
        await _own_group(con, dono, grupo_id)
        await con.execute("DELETE FROM link_group WHERE id = $1", grupo_id)
    return Response(status_code=204)


# ---- Links ----


async def create_link(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, CREATE_LINK)
    async with core.tx() as con:
        # A trava na página põe em fila as criações simultâneas: posição e limite de plano saem certos.
        page = await own_page(con, dono, lock=True)
        await _own_group(con, dono, req.groupId)
        tipo = req.kind or "link"
        if tipo == "texto":
            if blank(req.body):
                raise bad_request("O texto do bloco é obrigatório.")
        elif tipo == "produto":
            if req.priceCents is None:
                raise bad_request("O preço do produto é obrigatório.")
            await _require_room_for_product(core, con, dono, page["id"])
        else:
            if blank(req.url):
                raise bad_request("A URL é obrigatória.")
            _require_safe(req.url)
        _check_schedule(req.publishAt, req.expireAt)
        if req.publishAt is not None or req.expireAt is not None:
            await _require_schedule(core, con, dono)
        if not blank(req.imageUrl):
            _require_safe(req.imageUrl)
        link = {
            "id": uuid4(),
            "group_id": req.groupId,
            "title": trim(req.title),
            "url": trim(req.url) if tipo == "link" else None,
            "kind": tipo,
            "body": trim(req.body) if tipo == "texto" else None,
            "price_cents": req.priceCents if tipo == "produto" else None,
            "emoji": _limpo(req.emoji),
            "highlighted": bool(req.highlighted),
            "highlight_only_when_open": bool(req.highlightOnlyWhenOpen),
            "badge": _limpo(req.badge),
            "publish_at": req.publishAt,
            "expire_at": req.expireAt,
            "image_url": _limpo(req.imageUrl),
            "appearance": req.appearance,
            "embed_enabled": tipo == "link" and bool(req.embedEnabled),
            "position": await _end_of(con, req.groupId),
            "created_at": core.now(),
        }
        link["updated_at"] = link["created_at"]
        vagas = ", ".join(f"${i}" for i in range(1, len(link) + 1))
        criado = await con.fetchrow(
            f"INSERT INTO link ({', '.join(link)}) VALUES ({vagas}) RETURNING *", *link.values()
        )
        return JsonResponse(link_view(criado), 201)


async def update_link(request):
    core, dono, link_id = request.app.state.core, user_id(request), parse_uuid(request.path_params["id"])
    req = await body(request, UPDATE_LINK)
    async with core.tx() as con:
        page = await own_page(con, dono, lock=True)
        link = await _own_link(con, page["id"], link_id)
        mudou = await _changes(core, con, dono, page["id"], link, req)
        if mudou:
            mudou["updated_at"] = core.now()
            colunas = ", ".join(f"{coluna} = ${i}" for i, coluna in enumerate(mudou, 2))
            link = await con.fetchrow(f"UPDATE link SET {colunas} WHERE id = $1 RETURNING *", link_id, *mudou.values())
        return JsonResponse(link_view(link))


async def _changes(core, con, dono: UUID, page_id: UUID, link, req) -> dict:
    mudou: dict = {}
    tipo = link["kind"]

    if req.groupId is not None and req.groupId != link["group_id"]:
        await _own_group(con, dono, req.groupId)
        mudou["group_id"] = req.groupId
        mudou["position"] = await _end_of(con, req.groupId)
    if not blank(req.title):
        mudou["title"] = trim(req.title)
    if req.url is not None and tipo == "link":
        _require_safe(req.url)
        # Endereço novo: a saúde volta a ser desconhecida até o guardião passar.
        mudou.update(url=trim(req.url), health_status="UNCHECKED", last_checked_at=None, break_alerted=False)
    if req.body is not None and tipo == "texto":
        if blank(req.body):
            raise bad_request("O texto do bloco é obrigatório.")
        mudou["body"] = trim(req.body)
    if req.priceCents is not None and tipo == "produto":
        mudou["price_cents"] = req.priceCents
    for campo, coluna in (("emoji", "emoji"), ("badge", "badge"), ("appearance", "appearance")):
        if (texto := getattr(req, campo)) is not None:
            mudou[coluna] = _limpo(texto)
    if req.imageUrl is not None:
        if not blank(req.imageUrl):
            _require_safe(req.imageUrl)
        mudou["image_url"] = _limpo(req.imageUrl)
    for campo, coluna in (
        ("highlighted", "highlighted"),
        ("highlightOnlyWhenOpen", "highlight_only_when_open"),
        ("enabled", "enabled"),
    ):
        if (valor := getattr(req, campo)) is not None:
            mudou[coluna] = valor
    # Como na senha: agendar é do Pro, mas quem já tinha data muda ou tira em qualquer plano.
    datas = {"publish_at": req.publishAt, "expire_at": req.expireAt}
    datas = {coluna: valor for coluna, valor in datas.items() if valor is not MISSING}
    if any(datas.values()) and link["publish_at"] is None and link["expire_at"] is None:
        await _require_schedule(core, con, dono)
    mudou.update(datas)
    if req.embedEnabled is not None and tipo == "link":
        mudou["embed_enabled"] = req.embedEnabled

    # Senha no link é um atrito intencional, não segurança. Trocar ou tirar a senha de um link já
    # protegido é livre em qualquer plano: voltar ao Grátis nunca expõe o que estava fechado.
    trancado = link["lock_code_hash"] is not None
    if req.lockCode is not None and tipo == "link":
        if blank(req.lockCode):
            mudou.update(lock_code_hash=None, lock_hint=None)
            trancado = False
        else:
            if not trancado:
                await plans.require_paid(core, con, dono, "Link com senha faz parte do plano Pro.")
            codigo = trim(req.lockCode)
            if length(codigo) < 3:
                raise bad_request("O código deve ter entre 3 e 32 caracteres.")
            mudou["lock_code_hash"] = lock_hash(page_id, codigo)
            trancado = True
    if req.lockHint is not None and tipo == "link" and trancado:
        mudou["lock_hint"] = _limpo(req.lockHint)

    _check_schedule(mudou.get("publish_at", link["publish_at"]), mudou.get("expire_at", link["expire_at"]))
    return mudou


async def delete_link(request):
    core, dono, link_id = request.app.state.core, user_id(request), parse_uuid(request.path_params["id"])
    async with core.tx() as con:
        page = await own_page(con, dono, lock=True)  # quem estiver mudando este item termina antes
        await _own_link(con, page["id"], link_id)
        await con.execute("DELETE FROM link WHERE id = $1", link_id)
    return Response(status_code=204)


async def reorder(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, REORDER)
    async with core.tx() as con:
        page = await own_page(con, dono, lock=True)
        grupo_de = {r["id"]: r["group_id"] for r in await _page_links(con, page["id"])}
        # A posição é contada dentro de cada grupo, como na criação; uma numeração única colidiria com ela.
        proxima: dict[UUID, int] = {}
        posicoes: dict[UUID, int] = {}
        for link_id in req.orderedIds:
            if link_id not in grupo_de:
                raise bad_request("Link inválido na reordenação.")
            grupo = grupo_de[link_id]
            posicoes[link_id] = proxima.get(grupo, 0)
            proxima[grupo] = posicoes[link_id] + 1
        agora = core.now()
        await con.executemany(
            "UPDATE link SET position = $2, updated_at = $3 WHERE id = $1",
            [(link_id, posicao, agora) for link_id, posicao in posicoes.items()],
        )
    return Response(status_code=204)


async def health(request):
    """O que o guardião viu em cada link do dono."""
    async with request.app.state.core.pool.acquire() as con:
        page = await own_page(con, user_id(request))
        return JsonResponse(
            [
                {
                    "linkId": r["id"],
                    "title": r["title"],
                    "url": r["url"],
                    "status": r["health_status"],
                    "lastCheckedAt": r["last_checked_at"],
                }
                for r in await _page_links(con, page["id"])
                if r["url"] is not None
            ]
        )


# ---- Apoio ----


def lock_hash(page_id: UUID, code: str) -> str:
    return hashlib.sha256(f"{page_id}:{trim(code)}".encode()).hexdigest()


def lock_matches(page_id: UUID, code: str | None, stored: str | None) -> bool:
    if code is None or stored is None:
        return False
    return hmac.compare_digest(lock_hash(page_id, code), stored)


def _limpo(s: str | None) -> str | None:
    return None if blank(s) else trim(s)


def _require_safe(url: str) -> None:
    # Barreira dupla (invariante do projeto): a URL é conferida no corpo e de novo aqui.
    if not safe_http_url(url):
        raise bad_request(URL_INVALIDA)


def _check_schedule(publish_at, expire_at) -> None:
    if publish_at is not None and expire_at is not None and expire_at <= publish_at:
        raise bad_request("A data de expiração deve ser depois da data de publicação.")


async def _require_schedule(core, con, dono: UUID) -> None:
    await plans.require_paid(core, con, dono, "Escolher o dia de entrar e sair do ar faz parte do plano Pro.")


async def _require_room_for_product(core, con, dono: UUID, page_id: UUID) -> None:
    plano = await plans.plan_of(core, con, dono)
    produtos = await con.fetchval(
        """SELECT count(*) FROM link l JOIN link_group g ON g.id = l.group_id
           WHERE g.page_id = $1 AND l.kind = 'produto'""",
        page_id,
    )
    if produtos < plano.max_products:
        return
    if plano.paid:
        raise plan_required("NEGOCIOS", "O plano Pro tem até 50 produtos no catálogo. No Negócios não há limite.")
    raise plan_required("PRO", "O plano Grátis tem até 3 produtos no catálogo. No Pro cabem 50.")


async def _own_group(con, dono: UUID, grupo_id: UUID):
    page = await own_page(con, dono)
    grupo = await con.fetchrow("SELECT * FROM link_group WHERE id = $1 AND page_id = $2", grupo_id, page["id"])
    if grupo is None:
        raise not_found("Grupo não encontrado.")
    return grupo


async def find_link(con, page_id: UUID, link_id: UUID):
    return await con.fetchrow(
        "SELECT l.* FROM link l JOIN link_group g ON g.id = l.group_id WHERE l.id = $1 AND g.page_id = $2",
        link_id, page_id,
    )  # fmt: skip


async def _own_link(con, page_id: UUID, link_id: UUID):
    link = await find_link(con, page_id, link_id)
    if link is None:
        raise not_found("Link não encontrado.")
    return link


async def _end_of(con, group_id: UUID) -> int:
    """Posição de quem entra por último. Contar os links erraria depois de uma exclusão ou mudança de grupo."""
    return await con.fetchval("SELECT coalesce(max(position) + 1, 0) FROM link WHERE group_id = $1", group_id)


async def _page_links(con, page_id: UUID):
    return await con.fetch(
        """SELECT l.* FROM link l JOIN link_group g ON g.id = l.group_id
           WHERE g.page_id = $1 ORDER BY l.position, g.position, l.created_at""",
        page_id,
    )


async def grouped(con, page_id: UUID) -> list[tuple]:
    """[(grupo, links)] na ordem da página."""
    grupos = await con.fetch("SELECT * FROM link_group WHERE page_id = $1 ORDER BY position, id", page_id)
    por_grupo: dict[UUID, list] = {g["id"]: [] for g in grupos}
    for link in await _page_links(con, page_id):
        por_grupo[link["group_id"]].append(link)
    return [(g, por_grupo[g["id"]]) for g in grupos]


async def groups_view(con, page_id: UUID) -> list[dict]:
    return [_group_view(g, links) for g, links in await grouped(con, page_id)]


def _group_view(g, links) -> dict:
    return {
        "id": g["id"],
        "title": g["title"],
        "collapsible": g["collapsible"],
        "layout": g["layout"],
        "position": g["position"],
        "links": [link_view(r) for r in links],
    }


def link_view(r) -> dict:
    return {
        "id": r["id"],
        "groupId": r["group_id"],
        "title": r["title"],
        "url": r["url"],
        "emoji": r["emoji"],
        "highlighted": r["highlighted"],
        "highlightOnlyWhenOpen": r["highlight_only_when_open"],
        "badge": r["badge"],
        "publishAt": r["publish_at"],
        "expireAt": r["expire_at"],
        "position": r["position"],
        "healthStatus": r["health_status"],
        "lastCheckedAt": r["last_checked_at"],
        "imageUrl": r["image_url"],
        "appearance": r["appearance"],
        "enabled": r["enabled"],
        "kind": r["kind"],
        "body": r["body"],
        "priceCents": r["price_cents"],
        "embedEnabled": r["embed_enabled"],
        "locked": r["lock_code_hash"] is not None,
        "lockHint": r["lock_hint"],
    }
