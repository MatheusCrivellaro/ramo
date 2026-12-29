"""Moderação e pedidos de exclusão, no servidor: `docker compose exec api python -m ramo.moderacao --help`."""

import argparse
import asyncio
import sys
import unicodedata

from . import config, contacts, db, moderation
from .core import Core
from .errors import ApiError
from .text import SAO_PAULO

# Marcas que invertem a direção do texto e mudam a ordem do que aparece.
_DIRECAO = {"LRE", "RLE", "LRO", "RLO", "PDF", "LRI", "RLI", "FSI", "PDI"}


def _argumentos() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="python -m ramo.moderacao", description="Denúncias, suspensão e exclusão de dados."
    )
    acoes = p.add_subparsers(dest="acao", required=True)
    a = acoes.add_parser("listar", help="denúncias abertas, das mais urgentes para as demais")
    a.add_argument("--todas", action="store_true", help="inclui as já decididas")
    acoes.add_parser("ver", help="tudo sobre uma denúncia ou uma página").add_argument("alvo", metavar="PROTOCOLO|SLUG")

    def decisao(nome: str, ajuda: str, alvo: str, denuncia: bool = True):
        a = acoes.add_parser(nome, help=ajuda)
        a.add_argument("alvo", metavar=alvo)
        a.add_argument("--motivo", required=True, help="a pessoa afetada recebe este texto por e-mail")
        a.add_argument("--por", required=True, help="quem está decidindo")
        if denuncia:
            a.add_argument("--denuncia", metavar="PROTOCOLO", help="encerra também esta denúncia, como aceita")

    decisao("suspender", "tira a página do ar; o dono não consegue desfazer", "SLUG")
    decisao("remover-foto", "apaga uma foto e impede que ela volte", "ENDERECO_DA_FOTO")
    decisao("reativar", "acaba com a suspensão, ou libera o endereço se a conta foi excluída", "SLUG", denuncia=False)
    decisao("manter", "recusa a denúncia: o conteúdo continua no ar", "PROTOCOLO", denuncia=False)
    decisao("aceitar", "encerra uma denúncia cujo conteúdo já saiu do ar", "PROTOCOLO", denuncia=False)
    a = acoes.add_parser("apagar-contato", help="pedido de titular: acha o contato em todas as páginas")
    a.add_argument("alvo", metavar="EMAIL|TELEFONE")
    a.add_argument("--confirmar", action="store_true", help="apaga de verdade; sem isto, só mostra")
    return p


def _visivel(texto: str | None) -> str:
    """Texto de quem denunciou ou do dono. Um caractere de controle poderia apagar ou forjar o que se lê aqui."""
    return "".join(
        f"\\u{ord(c):04x}"
        if unicodedata.category(c) in ("Cc", "Zl", "Zp") or unicodedata.bidirectional(c) in _DIRECAO
        else c
        for c in texto or ""
    )


def _bloco(texto: str) -> str:
    """Várias linhas, cada uma marcada: nenhuma passa por linha escrita pelo Ramo."""
    return "\n".join("  | " + _visivel(linha) for linha in texto.replace("\r\n", "\n").split("\n"))


def _hora(instante) -> str:
    return f"{instante.astimezone(SAO_PAULO):%d/%m/%Y %H:%M}" if instante else "-"


async def executar(core, argv: list[str]) -> str:
    """Faz o que foi pedido e devolve o texto a mostrar."""
    a = _argumentos().parse_args(argv)
    if a.acao == "listar":
        return await _listar(core, a.todas)
    if a.acao == "ver":
        return await _ver(core, a.alvo)
    if a.acao == "apagar-contato":
        achados = await contacts.erase(core, a.alvo, really=a.confirmar)
        if not achados:
            return "Nenhum contato com esse e-mail ou telefone."
        lista = "\n".join(f"- página {slug}, desde {_hora(desde)}" for slug, desde in achados)
        return f"{lista}\n{'Apagado.' if a.confirmar else 'Nada foi apagado. Repita com --confirmar para apagar.'}"

    limite = 1000 if a.acao in ("manter", "aceitar") else 500
    if len(a.motivo) > limite:
        raise SystemExit(f"O motivo passa de {limite} caracteres.")
    if getattr(a, "denuncia", None) and not await core.pool.fetchval(
        "SELECT EXISTS (SELECT 1 FROM report WHERE protocol = $1)", a.denuncia.upper()
    ):
        raise SystemExit("Denúncia não encontrada; nada foi feito.")
    if a.acao == "suspender":
        await moderation.suspend(core, a.alvo, a.motivo, a.por, a.denuncia)
    elif a.acao == "reativar":
        await moderation.restore(core, a.alvo, a.motivo, a.por)
    elif a.acao == "remover-foto":
        await moderation.remove_photo(core, a.alvo, a.motivo, a.por, a.denuncia)
    else:
        await moderation.decide(core, a.alvo, a.acao == "aceitar", a.motivo, a.por)
    if getattr(a, "denuncia", None):
        await moderation.decide(core, a.denuncia, True, a.motivo, a.por)
    return "Feito."


async def _listar(core, todas: bool) -> str:
    linhas = await core.pool.fetch(
        """SELECT r.*, p.slug FROM report r LEFT JOIN page p ON p.id = r.page_id
           WHERE $1 OR r.status = 'ABERTA' ORDER BY r.status = 'ABERTA' DESC, r.created_at""",
        todas,
    )
    linhas = sorted(linhas, key=lambda r: (r["status"] != "ABERTA", moderation.Kind[r["kind"]].hours or 99))
    return (
        "\n".join(
            f"{r['protocol']}  {r['status']:9} {_hora(r['created_at'])}  {moderation.Kind[r['kind']].label}"
            f" ({moderation._deadline(r)})  {r['slug'] or _visivel(r['url'])}"
            for r in linhas
        )
        or "Nenhuma denúncia."
    )


async def _ver(core, alvo: str) -> str:
    r = await core.pool.fetchrow(
        "SELECT r.*, p.slug FROM report r LEFT JOIN page p ON p.id = r.page_id WHERE protocol = $1", alvo.upper()
    )
    partes = []
    if r:
        tipo = moderation.Kind[r["kind"]]
        partes.append(
            f"{r['protocol']} · {r['status']} · {tipo.label} ({moderation._deadline(r)})\n"
            f"Recebida: {_hora(r['created_at'])}\nEndereço: {_visivel(r['url'])}\nPágina: {r['slug'] or 'não identificada'}\n"
            f"De: {_visivel(r['reporter_name']) or 'sem nome'} <{_visivel(r['reporter_email']) or 'sem e-mail'}>\n\n"
            f"{_bloco(r['description'])}"
        )
        if r["decision"]:
            partes.append(f"Decisão em {_hora(r['decided_at'])}:\n{_bloco(r['decision'])}")
    slug = r["slug"] if r else alvo.lower()
    page = slug and await core.pool.fetchrow("SELECT * FROM page WHERE slug = $1", slug)
    if page:
        situacao = f"suspensa em {_hora(page['suspended_at'])}" if page["suspended_at"] else "não suspensa"
        partes.append(f"Página {slug}: {situacao}, {'publicada' if page['published'] else 'fora do ar'} pelo dono")
    elif slug and await core.pool.fetchval("SELECT EXISTS (SELECT 1 FROM blocked_slug WHERE slug = $1)", slug):
        partes.append(f"Página {slug}: conta excluída durante a suspensão. Endereço bloqueado; `reativar` libera.")
    historico = await core.pool.fetch(
        "SELECT * FROM moderation_log WHERE slug = $1 OR protocol = $2 ORDER BY created_at", slug, alvo.upper()
    )
    partes += [
        f"{_hora(h['created_at'])} {h['action']} por {_visivel(h['actor'])}:\n{_bloco(h['detail'])}" for h in historico
    ]
    return "\n\n".join(partes) or "Nada encontrado."


async def _principal() -> None:
    cfg = config.from_env()
    pool = await db.connect(cfg.db_url, cfg.db_username, cfg.db_password, max_size=2)
    core = Core(cfg, pool)
    try:
        print(await executar(core, sys.argv[1:]))
    except ApiError as e:
        raise SystemExit(e.detail) from None
    finally:
        await core.close()  # espera os e-mails saírem
        await pool.close()


if __name__ == "__main__":
    asyncio.run(_principal())
