"""O visual da página: o que o painel pode enviar, o que é de plano pago e como fica guardado."""

from .errors import bad_request
from .text import blank, blank_to_none, safe_http_url, trim
from .validation import MISSING, Bool, Int, ListOf, Raw, Schema, Text

HEX = r"#[0-9a-fA-F]{6}"

DEGRADES = {"ipe-ao-sol", "mata-funda", "madrugada", "cerrado", "praia", "orquidea", "ceu-limpo", "brasa"}
TEXTURAS = {"pontinhos", "grade", "listras", "ondas", "papel", "azulejo", "ladrilho", "xadrez"}
ESTAMPAS = {"listras", "xadrez", "bolinhas", "ondas", "confete", "azulejo"}
BOTANICOS = {"folhas", "raminhos", "flores"}
ANIMADOS = {"aurora", "respira"}
ESTILOS = {"degrade": DEGRADES, "textura": TEXTURAS, "botanico": BOTANICOS, "animado": ANIMADOS}

FUNDOS_PRO = {"imagem", "animado", "botanico", "degrade-custom"}
BOTOES_PRO = {"vidro", "degrade"}
ANGULOS = {0, 45, 90, 135, 180, 225, 270, 315}


def _um_de(opcoes: str, message: str) -> Text:
    return Text(pattern=opcoes, message=message)


def _cor(opcional: bool = False) -> Text:
    return Text(pattern=f"(?:{HEX})?" if opcional else HEX, message="cor inválida")


_IMAGEM = dict(url=True, max=2048, size="é longa demais")

BACKGROUND = Schema(
    tristate=True,
    type=_um_de("solido|degrade|degrade-custom|textura|botanico|animado|imagem", "tipo de fundo inválido"),
    cor=_cor(),
    estilo=Text(max=32),
    cores=ListOf(Text(), nulls=True),
    direcao=Raw(),
    imagemUrl=Text(**_IMAGEM),
    veu=Int(min=45, max=70, below="véu fora da faixa", above="véu fora da faixa"),
)
COVER = Schema(
    tristate=True,
    type=_um_de("cor|degrade|estampa|imagem|toldo", "tipo de capa inválido"),
    cor=_cor(),
    cores=ListOf(Text(), nulls=True),
    imagemUrl=Text(**_IMAGEM),
    estilo=Text(max=32),
    altura=_um_de("baixa|media|alta", "altura inválida"),
    forma=_um_de("reto|curva|onda|diagonal|cartao", "recorte inválido"),
    foco=_um_de("topo|centro|base", "posição da foto inválida"),
    veu=Int(min=0, max=70, below="véu fora da faixa", above="véu fora da faixa"),
    avatar=_um_de("sobre|abaixo", "posição do perfil inválida"),
    texto=Text(max=60, size="é longa demais"),
)
DETAILS = Schema(
    tristate=True,
    nameSize=_um_de("pequeno|medio|grande|enorme", "tamanho inválido"),
    nameCase=_um_de("normal|maiusculas", "caixa inválida"),
    nameColor=_cor(),
    align=_um_de("centro|esquerda", "alinhamento inválido"),
    avatarSize=_um_de("pequeno|medio|grande", "tamanho inválido"),
    buttonText=_um_de("esquerda|centro", "alinhamento inválido"),
    buttonArrow=Bool(),
    spacing=_um_de("junto|medio|solto", "espaço inválido"),
    socialStyle=_um_de("contorno|cheio|simples", "estilo inválido"),
    socialPosition=_um_de("fim|topo", "posição inválida"),
    entrance=_um_de("subir|surgir|deslizar|nenhuma", "entrada inválida"),
)
THEME = Schema(
    preset=_um_de("mata|noite|areia|ipe|vitrine|lousa|bala", "preset inválido"),
    accentColor=_cor(),
    buttonShape=_um_de("arredondado|folha|reto|pilula", "forma inválida"),
    fontPair=_um_de(
        "organico|classico|moderno|editorial|amigavel|impacto|tecnico|elegante|popular|manuscrito|delicado"
        "|letreiro|cartaz|revista|geometrico|vintage|retro|autoral|limpo",
        "par tipográfico inválido",
    ),
    showStem=Bool(),
    livingTheme=Bool(),
    stemStyle=_um_de("(?:broto|trepadeira|bambu|orvalho)?", "estilo de caule inválido"),
    buttonStyle=_um_de("cartao|cheio|contorno|sombra-dura|vidro|flutuante|degrade", "estilo de botão inválido"),
    buttonHover=_um_de("elevar|encher|brilho|pressionar", "animação inválida"),
    buttonSize=_um_de("compacto|medio|confortavel", "densidade inválida"),
    accentColor2=_cor(opcional=True),
    cardColor=_cor(opcional=True),
    cardTextColor=_cor(opcional=True),
    textColor=_cor(opcional=True),
    avatarShape=_um_de("circulo|quadrado|folha|arco|nenhuma", "forma de avatar inválida"),
    avatarFrame=Bool(),
    namedTheme=Text(max=32),
    background=BACKGROUND,
    cover=COVER,
    details=DETAILS,
)

# Campo do JSON -> coluna de `page`, na ordem da resposta.
COLUNAS = {
    "preset": "theme_preset",
    "accentColor": "theme_accent_color",
    "buttonShape": "theme_button_shape",
    "fontPair": "theme_font_pair",
    "showStem": "theme_show_stem",
    "livingTheme": "theme_living",
    "stemStyle": "theme_stem_style",
    "buttonStyle": "theme_button_style",
    "buttonHover": "theme_button_hover",
    "buttonSize": "theme_button_size",
    "accentColor2": "theme_accent_color_2",
    "cardColor": "theme_card_color",
    "cardTextColor": "theme_card_text_color",
    "textColor": "theme_text_color",
    "avatarShape": "theme_avatar_shape",
    "avatarFrame": "theme_avatar_frame",
    "namedTheme": "theme_named_theme",
    "background": "theme_background",
    "cover": "theme_cover",
    "details": "theme_details",
}
# Nestes, texto vazio apaga o valor.
_APAGAVEIS = {"stemStyle", "accentColor2", "cardColor", "cardTextColor", "textColor", "namedTheme"}


def changes(t) -> dict:
    """Colunas a gravar para um pedido de mudança. Campo ausente não muda.

    Em background, cover e details, null apaga e um objeto substitui o anterior por inteiro.
    """
    if t is None:
        return {}
    mudou = {}
    for campo, coluna in COLUNAS.items():
        valor = getattr(t, campo)
        if campo in _MONTAR:
            if valor is not MISSING:
                mudou[coluna] = valor and _MONTAR[campo](valor)
        elif valor is not None:
            mudou[coluna] = blank_to_none(trim(valor)) if campo in _APAGAVEIS else valor
    return mudou


def _exigir_cor(cor) -> None:
    from re import fullmatch

    if cor is None or not fullmatch(HEX, cor):
        raise bad_request("Cor inválida.")


def _exigir_imagem(url) -> None:
    if not blank(url) and not safe_http_url(url):
        raise bad_request("A URL da imagem deve começar com http:// ou https://.")


def _background(b) -> dict:
    if b.type is None:
        raise bad_request("Tipo de fundo inválido.")
    _exigir_imagem(b.imagemUrl)
    if b.cores is not None:
        if not 2 <= len(b.cores) <= 3:
            raise bad_request("O degradê precisa de 2 ou 3 cores.")
        for cor in b.cores:
            _exigir_cor(cor)
    if not _direcao_valida(b.direcao):
        raise bad_request("Direção de degradê inválida.")
    if b.estilo is not None and b.estilo not in ESTILOS.get(b.type, ()):
        raise bad_request("Estilo de fundo inválido para o tipo selecionado.")
    return vars(b)


def _direcao_valida(direcao) -> bool:
    if direcao is None or direcao == "radial":
        return True
    if isinstance(direcao, (bool, str, list, dict)):
        return False
    return abs(direcao) < 1000 and int(direcao) in ANGULOS


def _cover(c) -> dict:
    if c.type is None:
        raise bad_request("Tipo de capa inválido.")
    _exigir_imagem(c.imagemUrl)
    if c.cores is not None:
        if len(c.cores) != 2:
            raise bad_request("A capa precisa de exatamente 2 cores.")
        for cor in c.cores:
            _exigir_cor(cor)
    if c.estilo is not None and not (c.type == "estampa" and c.estilo in ESTAMPAS):
        raise bad_request("Estampa inválida para o banner.")
    return vars(c) | {"texto": None if blank(c.texto) else trim(c.texto)}


_MONTAR = {"background": _background, "cover": _cover, "details": vars}


def is_premium(page) -> bool:
    fundo, capa = page["theme_background"], page["theme_cover"]
    return (
        (fundo is not None and fundo["type"] in FUNDOS_PRO)
        or page["theme_button_style"] in BOTOES_PRO
        or (capa is not None and capa["type"] == "imagem")
    )


def view(page) -> dict:
    """O tema como o dono o escolheu."""
    return {campo: page[coluna] for campo, coluna in COLUNAS.items()}


def public_view(page, paid: bool) -> dict:
    """O tema como o visitante o vê: sem plano pago, o visual pago volta ao básico."""
    tema = view(page)
    if paid or not is_premium(page):
        return tema
    tema.update(buttonStyle="cartao", cardColor=None, cardTextColor=None, textColor=None, background=None)
    if tema["cover"] and tema["cover"]["type"] == "imagem":
        tema["cover"] = None
    return tema
