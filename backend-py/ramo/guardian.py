"""Guardião: visita os links publicados e avisa quando um deles para de abrir.

O endereço vem de quem usa o Ramo; quem faz a requisição é o nosso servidor. Por isso a proteção contra SSRF:
só http/https, só IP público, sem seguir redirecionamento, e a conexão vai para o IP que foi conferido (um
DNS malicioso não consegue responder um endereço na checagem e outro na conexão).
"""

import asyncio
import ipaddress
import logging
from uuid import UUID

import h11

from . import alerts, http_client, pages
from .domains import DnsUnavailable
from .domains import lookup as resolve
from .text import parse_http_url, trim

log = logging.getLogger("ramo.guardian")

# Só o que o visitante vê: link fora do período de publicação não é testado.
_NO_AR = f"""link l JOIN link_group g ON g.id = l.group_id JOIN page p ON p.id = g.page_id
    WHERE {pages.ON_AIR} AND l.enabled AND l.url IS NOT NULL
      AND (l.publish_at IS NULL OR l.publish_at <= $1) AND (l.expire_at IS NULL OR l.expire_at > $1)"""
PARALLEL = 12  # um a um, alguns milhares de links lentos não caberiam na janela de 6 horas
RETRY_AFTER = 5  # segundos
# Endereços IPv6 que carregam um IPv4 dentro: levariam a um destino que esta checagem não enxerga.
_TUNEIS = [ipaddress.ip_network(r) for r in ("2001::/32", "2002::/16", "64:ff9b::/96", "::ffff:0:0/96")]


def blocked_ip(ip: str) -> bool:
    try:
        endereco = ipaddress.ip_address(ip)
    except ValueError:
        return True
    return (
        not endereco.is_global
        or endereco.is_multicast
        or endereco.is_reserved
        or any(endereco in rede for rede in _TUNEIS if rede.version == endereco.version)
    )


async def safe_address(url: str | None) -> str | None:
    """IP público para onde conectar, ou None se o endereço não pode ser visitado."""
    partes = parse_http_url(url)
    if partes is None:
        return None
    ips = sorted(await resolve(partes["host"].strip("[]")), key=lambda ip: ":" in ip)  # IPv4 primeiro
    # Um único IP interno na resposta já condena o nome inteiro.
    return None if not ips or any(blocked_ip(ip) for ip in ips) else ips[0]


def classify(code: int) -> str:
    # 401, 403, 429 e 999 (LinkedIn): o site está de pé, só não gosta de robôs.
    return "OK" if 200 <= code < 400 or code in (401, 403, 429, 999) else "BROKEN"


async def check(core, url: str) -> str:
    ip = await safe_address(url)
    if ip is None:
        return "BROKEN"
    codigo = await _visit(core, "HEAD", url, ip)
    if codigo is None or classify(codigo) == "BROKEN":  # há servidores que recusam o HEAD, até com 404
        codigo = await _visit(core, "GET", url, ip)
    return "BROKEN" if codigo is None else classify(codigo)


async def _visit(core, method: str, url: str, ip: str) -> int | None:
    prazo = core.cfg.guardian_timeout_ms / 1000
    try:
        # Fecha sem ler o corpo: poderia ser um arquivo de qualquer tamanho.
        resposta = await http_client.request(
            method,
            trim(url),
            headers={"User-Agent": "RamoGuardian/1.0"},
            ip=ip,
            timeout=prazo,
            connect_timeout=prazo,
            read_body=False,
        )
        return resposta.status
    except (OSError, TimeoutError, ValueError, h11.ProtocolError):
        return None


async def _check_twice(core, url: str) -> str:
    """Uma falha isolada não acusa ninguém, nem a do DNS."""
    try:
        situacao = await check(core, url)
    except DnsUnavailable:
        situacao = "BROKEN"
    if situacao == "OK":
        return situacao
    await asyncio.sleep(RETRY_AFTER)
    return await check(core, url)


async def check_all(core) -> None:
    if not core.cfg.guardian_enabled:
        return
    todos = await core.pool.fetch(
        f"SELECT l.id, l.url FROM {_NO_AR}",
        core.now(),
    )
    log.info("Guardião: checando %d links", len(todos))
    fila = iter(todos)

    async def visitar_fila():
        for link in fila:
            try:
                situacao = await _check_twice(core, link["url"])
                # Se o dono trocou o endereço durante a checagem, este resultado não é do link novo.
                await core.pool.execute(
                    """UPDATE link SET health_status = $2, last_checked_at = $3,
                                       break_alerted = break_alerted AND $5
                       WHERE id = $1 AND url = $4""",
                    link["id"], situacao, core.now(), link["url"], situacao == "BROKEN",
                )  # fmt: skip
            except DnsUnavailable:
                log.warning("Guardião: o DNS não respondeu; a situação do link fica como estava")
            except Exception:
                log.exception("Guardião: falha ao checar um link")

    await asyncio.gather(*(visitar_fila() for _ in range(PARALLEL)))
    # Vem do banco, e não desta ronda: quem quebrou logo depois de um aviso ainda espera o dele.
    quebrados: dict[UUID, list] = {}
    for link in await core.pool.fetch(
        f"""SELECT l.id, l.title, g.page_id FROM {_NO_AR} AND l.health_status = 'BROKEN' AND NOT l.break_alerted
            ORDER BY g.position, l.position""",
        core.now(),
    ):
        quebrados.setdefault(link["page_id"], []).append(link)
    for page_id, links in quebrados.items():
        await alerts.links_broke(core, page_id, links)
