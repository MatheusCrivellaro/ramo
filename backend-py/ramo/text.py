"""Texto, URLs, e-mails e slugs: as regras que todo mundo usa."""

import ipaddress
import re
from datetime import UTC, timedelta, timezone, tzinfo
from zoneinfo import ZoneInfo

_CONTROLE = "".join(map(chr, range(33)))  # espaço e tudo que vem antes dele


def trim(s: str) -> str:
    return s.strip(_CONTROLE)


def blank(s: str | None) -> bool:
    return s is None or not s.strip()


def blank_to_none(s: str | None) -> str | None:
    return None if blank(s) else s


def length(s: str) -> int:
    """Tamanho como o navegador conta (UTF-16): um emoji vale 2."""
    return len(s) + sum(c > "\uffff" for c in s)


def digits(s: str) -> str:
    return re.sub(r"[^0-9]", "", s)


# ---- Slugs ----

SLUG = re.compile(r"[a-z0-9][a-z0-9-]{2,29}")
RESERVED_SLUGS = frozenset(
    """admin api app www login logout register auth ramo ajuda suporte sobre termos privacidade contato
    me my public static assets health status root dashboard settings config billing pricing blog docs
    entrar criar painel recursos planos exemplos modelos esqueci redefinir arquivos conta precos assinar
    checkout dev robots sitemap favicon og webhooks denunciar vendas
    fotos cafejardim barbearia-do-nando atelie-da-bia doces-da-lu treina-com-caio trio-mare""".split()
)


def valid_slug(s: str) -> bool:
    return SLUG.fullmatch(s) is not None


# ---- URLs ----

# Caracteres aceitos em uma URL, além de %XX e letras fora do ASCII (sem espaço nem controle).
_OUTROS = r"\u00a1-\u167f\u1681-\u1fff\u2010-\u2027\u2030-\u205e\u2060-\u2fff\u3001-\ud7ff\ue000-\U0010ffff"
_COMUNS = r"A-Za-z0-9_\-.!~'()*,;:$&+=@" + _OUTROS
_URL = re.compile(
    rf"(?P<esquema>https?)://"
    rf"(?:(?:[A-Za-z0-9_\-.!~'()*,;:$&+={_OUTROS}]|%[0-9A-Fa-f]{{2}})*@)?"
    rf"(?P<host>\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9.\-]+)(?::(?P<porta>[0-9]*))?"
    rf"(?P<caminho>(?:/(?:[{_COMUNS}/]|%[0-9A-Fa-f]{{2}})*)?"
    rf"(?:\?(?:[{_COMUNS}/?\[\]]|%[0-9A-Fa-f]{{2}})*)?)"
    rf"(?:\#(?:[{_COMUNS}/?\[\]]|%[0-9A-Fa-f]{{2}})*)?",
    re.IGNORECASE,
)
_ROTULO = re.compile(r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?")


def _host_valido(host: str) -> bool:
    try:
        if host.startswith("["):
            ipaddress.IPv6Address(host[1:-1])
            return True
        if re.fullmatch(r"[0-9.]+", host):
            ipaddress.IPv4Address(host)
            return True
    except ValueError:
        return False
    rotulos = host.removesuffix(".").split(".")
    return all(_ROTULO.fullmatch(r) for r in rotulos) and rotulos[-1][0].isalpha()


def parse_http_url(value: str | None) -> re.Match | None:
    """Partes de uma URL http(s) absoluta e bem formada; None para qualquer outra coisa."""
    if blank(value):
        return None
    m = _URL.fullmatch(trim(value))
    if m is None or not _host_valido(m["host"]) or (m["porta"] and int(m["porta"][:9]) > 65535):
        return None
    return m


def safe_http_url(value: str | None) -> bool:
    return parse_http_url(value) is not None


# ---- E-mail ----

_ATOMO = r"[a-z0-9!#$%&'*+/=?^_`{|}~\u0080-\uffff-]+"
_LOCAL = re.compile(
    rf"{_ATOMO}(?:\.{_ATOMO})*" r'|"[a-z0-9!#$%&\'*.(),<>\[\]:; @+/=?^_`{|}~\u0080-\uffff-]+"', re.IGNORECASE
)
_ROTULO_EMAIL = re.compile(r"[a-z0-9!#$%&'*+/=?^_`{|}~\u0080-\uffff-]+", re.IGNORECASE)


def valid_email(value: str) -> bool:
    if not value:
        return True  # obrigatoriedade é outra regra
    local, arroba, dominio = value.rpartition("@")
    if not arroba or len(local) > 64 or not _LOCAL.fullmatch(local):
        return False
    if m := re.fullmatch(r"\[(?:IPv6:)?([0-9A-Fa-f:.]+)\]", dominio):
        try:
            return bool(ipaddress.ip_address(m[1]))
        except ValueError:
            return False
    if len(dominio) > 255:
        return False
    for rotulo in dominio.split("."):
        if not _ROTULO_EMAIL.fullmatch(rotulo) or rotulo[0] == "-" or rotulo[-1] == "-":
            return False
        if not rotulo.isascii() or len(rotulo) > 63:
            try:
                rotulo.encode("idna")
            except UnicodeError:
                return False
    return True


# ---- Fuso horário ----

SAO_PAULO = ZoneInfo("America/Sao_Paulo")
_DESLOCAMENTO = re.compile(r"(?:UTC|GMT|UT)?([+-])(\d{1,2})(?::?([0-5]\d))?(?::?([0-5]\d))?")


def parse_zone(name: str) -> tzinfo | None:
    """Fuso por nome (America/Sao_Paulo) ou deslocamento (-03:00, GMT-3). None se não existir."""
    if name in ("Z", "UTC", "GMT", "UT"):
        return UTC
    if m := _DESLOCAMENTO.fullmatch(name):
        horas, minutos, segundos = int(m[2]), int(m[3] or 0), int(m[4] or 0)
        total = horas * 3600 + minutos * 60 + segundos
        if total > 18 * 3600:
            return None
        return timezone(timedelta(seconds=-total if m[1] == "-" else total))
    if not re.fullmatch(r"[A-Za-z][A-Za-z0-9~/._+-]+", name) or ".." in name:
        return None
    try:
        zona = ZoneInfo(name)
    except (KeyError, ValueError, OSError):
        return None
    # Em disco que ignora maiúsculas (Windows, macOS) "america/sao_paulo" abriria; aqui não vale.
    return zona if name in _nomes_de_fuso() else None


def _nomes_de_fuso() -> set[str]:
    global _NOMES
    if _NOMES is None:
        from zoneinfo import available_timezones

        _NOMES = available_timezones()
    return _NOMES


_NOMES: set[str] | None = None


def zone_or_default(name: str) -> tzinfo:
    return parse_zone(name) or SAO_PAULO
