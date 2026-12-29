"""QR Code em SVG e PNG, sempre 512 x 512."""

import struct
import zlib

TAMANHO = 512
MARGEM = 2  # módulos em branco em volta


def _matriz(conteudo: str) -> tuple[list[list[int]], int, int]:
    """(módulos, pixels por módulo, deslocamento até o primeiro módulo)."""
    import segno

    codigo = segno.make(conteudo, error="m", boost_error=False, micro=False, encoding="utf-8", eci=True)
    modulos = [list(linha) for linha in codigo.matrix]
    lado = len(modulos)
    escala = TAMANHO // (lado + 2 * MARGEM)
    return modulos, escala, (TAMANHO - lado * escala) // 2


def svg(conteudo: str) -> str:
    modulos, escala, inicio = _matriz(conteudo)
    tracos = []
    for y, linha in enumerate(modulos):
        x = 0
        while x < len(linha):
            fim = x
            while fim < len(linha) and linha[fim]:
                fim += 1
            if fim > x:  # módulos vizinhos viram um traço só: o arquivo fica 100 vezes menor
                largura = (fim - x) * escala
                tracos.append(f"M{inicio + x * escala} {inicio + y * escala}h{largura}v{escala}h-{largura}z")
            x = fim + 1
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{TAMANHO}" height="{TAMANHO}" '
        f'viewBox="0 0 {TAMANHO} {TAMANHO}" shape-rendering="crispEdges">'
        f'<rect width="{TAMANHO}" height="{TAMANHO}" fill="#ffffff"/>'
        f'<path fill="#141A3A" d="{"".join(tracos)}"/></svg>'
    )


def png(conteudo: str) -> bytes:
    """PNG de 1 bit por pixel, montado à mão: dispensa carregar a biblioteca de imagens."""
    modulos, escala, inicio = _matriz(conteudo)
    branca = b"\0" + b"\xff" * (TAMANHO // 8)
    linhas = [branca] * inicio
    for modulo in modulos:
        bits = 0
        for escuro in modulo:
            bits = bits << escala | (0 if escuro else (1 << escala) - 1)
        direita = TAMANHO - inicio - len(modulo) * escala
        bits = ((1 << inicio) - 1) << (TAMANHO - inicio) | bits << direita | (1 << direita) - 1
        linhas += [b"\0" + bits.to_bytes(TAMANHO // 8)] * escala
    linhas += [branca] * (TAMANHO - len(linhas))
    cabecalho = struct.pack(">IIBBBBB", TAMANHO, TAMANHO, 1, 0, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _bloco(b"IHDR", cabecalho)
        + _bloco(b"IDAT", zlib.compress(b"".join(linhas), 9))
        + _bloco(b"IEND", b"")
    )


def _bloco(tipo: bytes, dados: bytes) -> bytes:
    return struct.pack(">I", len(dados)) + tipo + dados + struct.pack(">I", zlib.crc32(tipo + dados))
