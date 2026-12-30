"""Domínio próprio do cliente (plano Negócios) e a consulta que libera o certificado HTTPS."""

import asyncio
import re
import socket
from uuid import uuid4

from starlette.responses import Response

from . import plans, tokens
from .core import user_id
from .errors import bad_request, malformed, not_found
from .pages import ON_AIR, own_page
from .responses import JsonResponse
from .text import trim
from .validation import Schema, Text, body

HOST = re.compile(r"([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]")
DOMAIN = Schema(host=Text("é obrigatório", max=253, size="é longo demais"))
AGUARDE = "A mudança de DNS pode levar algumas horas; tente mais tarde."


# ---- DNS ----


class DnsUnavailable(Exception):
    """O DNS não respondeu. É diferente de responder que o nome não existe."""


async def lookup(host: str) -> set[str]:
    """IPs do nome; vazio quando ele não existe. Levanta DnsUnavailable quando não dá para saber."""
    try:
        achados = await asyncio.get_running_loop().getaddrinfo(host, None, type=socket.SOCK_STREAM)
    except socket.gaierror as e:
        if e.errno == socket.EAI_AGAIN:
            raise DnsUnavailable(host) from e
        return set()
    except (OSError, UnicodeError):
        return set()
    return {info[4][0] for info in achados}


async def resolve(host: str) -> set[str]:
    try:
        return await lookup(host)
    except DnsUnavailable:
        return set()


async def txt_records(name: str) -> set[str]:
    import dns.asyncresolver
    import dns.exception

    try:
        resposta = await dns.asyncresolver.resolve(name, "TXT", lifetime=6)
    except (dns.exception.DNSException, OSError):
        return set()
    return {b"".join(r.strings).decode("utf-8", "replace").strip() for r in resposta}


# ---- Regras ----


def normalize(raw: str) -> str:
    host = trim(raw).lower()
    host = re.sub(r"^https?://", "", host)
    return re.split(r"[/:?#]", host, maxsplit=1)[0].removesuffix(".")


def valid_host(host: str) -> bool:
    return 4 <= len(host) <= 253 and HOST.fullmatch(host) is not None


def _txt_name(host: str) -> str:
    return "_ramo." + host


def _view(core, d) -> dict:
    return {
        "host": d and d["host"],
        "verified": bool(d and d["verified"]),
        "target": core.cfg.site_host,
        "txtName": d and _txt_name(d["host"]),
        "txtValue": d and d["token"],
    }


async def served_by(core, con, raw_host: str) -> tuple[str, str] | None:
    """(domínio, slug) quando o domínio está verificado e a página pode ser servida nele."""
    host = normalize(raw_host)
    page = await con.fetchrow(
        f"""SELECT p.* FROM custom_domain d JOIN page p ON p.id = d.page_id
            WHERE d.host = $1 AND d.verified AND {ON_AIR} LIMIT 1""",
        host,
    )
    if page is None or not (await plans.plan_of(core, con, page["user_id"])).business:
        return None
    return host, page["slug"]


# ---- Painel ----


async def _mine(con, page_id):
    return await con.fetchrow("SELECT * FROM custom_domain WHERE page_id = $1", page_id)


async def get_domain(request):
    core = request.app.state.core
    async with core.pool.acquire() as con:
        page = await own_page(con, user_id(request))
        return JsonResponse(_view(core, await _mine(con, page["id"])))


async def set_domain(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, DOMAIN)
    async with core.tx() as con:
        await plans.require_business(core, con, dono, "Domínio próprio faz parte do plano Negócios.")
        host, site = normalize(req.host), core.cfg.site_host
        if not valid_host(host):
            raise bad_request("Escreva só o domínio, como links.seunegocio.com.br.")
        if host == site or host.endswith("." + site):
            raise bad_request("Use um domínio seu, não um endereço do Ramo.")
        page = await own_page(con, dono, lock=True)
        atual = await _mine(con, page["id"])
        if atual is None or atual["host"] != host:
            await con.execute("DELETE FROM custom_domain WHERE page_id = $1", page["id"])
            atual = await con.fetchrow(
                "INSERT INTO custom_domain (id, page_id, host, token, created_at) VALUES ($1, $2, $3, $4, $5) RETURNING *",
                uuid4(), page["id"], host, tokens.opaque()[:32], core.now(),
            )  # fmt: skip
        return JsonResponse(_view(core, atual))


async def verify_domain(request):
    core, dono = request.app.state.core, user_id(request)
    async with core.pool.acquire() as con:
        await plans.require_business(core, con, dono, "Domínio próprio faz parte do plano Negócios.")
        dominio = await _mine(con, (await own_page(con, dono))["id"])
    if dominio is None:
        raise not_found("Cadastre um domínio primeiro.")
    # As consultas de DNS podem demorar: nenhuma conexão com o banco fica presa durante elas.
    host = dominio["host"]
    if dominio["token"] not in await txt_records(_txt_name(host)):
        raise bad_request(f"Ainda não encontramos o registro TXT {_txt_name(host)}. {AGUARDE}")
    if not await resolve(host) & await resolve(core.cfg.site_host):
        raise bad_request(f"O TXT está certo, mas o domínio ainda não aponta para o Ramo. {AGUARDE}")
    async with core.tx() as con:
        await con.execute("SELECT pg_advisory_xact_lock(hashtext($1))", host)  # um por vez neste domínio
        # Só vale para o mesmo registro conferido: ele pode ter sido trocado durante a consulta.
        verificado = await con.fetchrow(
            "UPDATE custom_domain SET verified = true WHERE id = $1 RETURNING *", dominio["id"]
        )
        if verificado is None:
            raise not_found("Cadastre um domínio primeiro.")
        # Quem controla o DNS hoje fica com o domínio, mesmo que outra conta já o tivesse verificado.
        await con.execute("DELETE FROM custom_domain WHERE host = $1 AND verified AND id <> $2", host, dominio["id"])
        return JsonResponse(_view(core, verificado))


async def remove_domain(request):
    core = request.app.state.core
    async with core.tx() as con:
        page = await own_page(con, user_id(request))
        await con.execute("DELETE FROM custom_domain WHERE page_id = $1", page["id"])
    return Response(status_code=204)


# ---- Público ----


async def slug_of_domain(request):
    core = request.app.state.core
    async with core.pool.acquire() as con:
        servido = await served_by(core, con, request.path_params["host"])
    if servido is None:
        raise not_found("Domínio não encontrado.")
    return JsonResponse({"slug": servido[1]})


async def tls_check(request):
    """O Caddy pergunta aqui antes de emitir um certificado: só domínio verificado recebe 200."""
    core, dominio = request.app.state.core, request.query_params.get("domain")
    if dominio is None:
        raise malformed()
    async with core.pool.acquire() as con:
        servido = await served_by(core, con, dominio)
    return Response(status_code=200 if servido else 404)
