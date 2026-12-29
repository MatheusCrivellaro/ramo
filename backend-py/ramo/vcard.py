"""Contato para salvar na agenda (vCard 3.0)."""

from .text import blank


def build(name: str, phone: str | None, email: str | None, url: str) -> str:
    linhas = ["BEGIN:VCARD", "VERSION:3.0", "FN:" + _escapar(name), "N:" + _escapar(name) + ";;;;"]
    if not blank(phone):
        linhas.append("TEL;TYPE=CELL:" + _escapar(phone))
    if not blank(email):
        linhas.append("EMAIL;TYPE=INTERNET:" + _escapar(email))
    if not blank(url):
        linhas.append("URL:" + _escapar(url))
    linhas.append("END:VCARD")
    return "".join(linha + "\r\n" for linha in linhas)


def _escapar(s: str) -> str:
    """Sem isto, um nome com quebra de linha criaria campos novos no contato."""
    for de, para in (("\\", "\\\\"), (";", "\\;"), (",", "\\,"), ("\r", ""), ("\n", "\\n")):
        s = s.replace(de, para)
    return s
