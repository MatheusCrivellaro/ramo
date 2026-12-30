"""O roteiro da prova de paridade: a conversa inteira com a API, de sucesso e de erro."""

import hashlib
import hmac
import io

from PIL import Image

SEGREDO_WEBHOOK = "segredo-de-teste"
NENHUM = "00000000-0000-0000-0000-000000000000"
# fmt: off
CORES = ["#112233", "#ffffff"]
IMG = "https://a.com/f.jpg"

TEMAS = [
    {"preset": "vitrine"}, {"preset": "mata"}, {"preset": "inexistente"}, {"preset": ""}, {"preset": None},
    {"accentColor": "#112233"}, {"accentColor": "azul"}, {"accentColor": "#12"}, {"accentColor": ""},
    {"buttonShape": "pilula"}, {"buttonShape": "x"}, {"fontPair": "retro"}, {"fontPair": "y"},
    {"showStem": True}, {"showStem": "talvez"}, {"livingTheme": True},
    {"stemStyle": "bambu"}, {"stemStyle": "galho"}, {"stemStyle": ""},
    {"buttonStyle": "contorno"}, {"buttonStyle": "vidro"}, {"buttonStyle": "degrade"}, {"buttonStyle": "z"},
    {"buttonHover": "elevar"}, {"buttonHover": "z"}, {"buttonSize": "compacto"}, {"buttonSize": "z"},
    {"accentColor2": "#445566"}, {"accentColor2": ""}, {"accentColor2": "z"},
    {"cardColor": "#ffffff", "cardTextColor": "#000000", "textColor": "#111111"}, {"cardColor": "branco"},
    {"avatarShape": "arco"}, {"avatarShape": "z"}, {"avatarFrame": True},
    {"namedTheme": "azulejo"}, {"namedTheme": ""}, {"namedTheme": "z" * 33},
    {"background": {"type": "solido", "cor": "#ffeedd"}}, {"background": {"type": "solido"}},
    {"background": {"type": "solido", "cor": "x"}}, {"background": {"type": "degrade", "estilo": "praia"}},
    {"background": {"type": "degrade", "estilo": "z"}}, {"background": {"type": "textura", "estilo": "ondas"}},
    {"background": {"type": "textura", "estilo": "ondas", "cor": "#ffeedd"}},
    {"background": {"type": "botanico", "estilo": "folhas"}}, {"background": {"type": "animado", "estilo": "aurora"}},
    {"background": {"type": "animado", "estilo": "z"}}, {"background": {"type": "textura"}},
    {"background": {"type": "imagem", "imagemUrl": IMG, "veu": 50}}, {"background": {"type": "imagem", "imagemUrl": IMG}},
    {"background": {"type": "imagem", "imagemUrl": IMG, "veu": 10}}, {"background": {"type": "imagem", "imagemUrl": IMG, "veu": 99}},
    {"background": {"type": "imagem"}}, {"background": {"type": "imagem", "imagemUrl": "javascript:1"}},
    {"background": {"type": "degrade-custom", "cores": CORES, "direcao": 90}},
    {"background": {"type": "degrade-custom", "cores": CORES, "direcao": 17}},
    {"background": {"type": "degrade-custom", "cores": CORES, "direcao": "radial"}},
    {"background": {"type": "degrade-custom", "cores": CORES, "direcao": "90"}},
    {"background": {"type": "degrade-custom", "cores": CORES, "direcao": 90.0}},
    {"background": {"type": "degrade-custom", "cores": CORES}},
    {"background": {"type": "degrade-custom", "cores": ["#112233"], "direcao": 90}},
    {"background": {"type": "degrade-custom", "cores": ["#112233", None], "direcao": 90}},
    {"background": {"type": "z"}}, {"background": {}}, {"background": None}, {"background": ""},
    {"cover": {"type": "toldo", "cores": CORES}}, {"cover": {"type": "toldo"}}, {"cover": {"type": "cor", "cor": "#112233"}},
    {"cover": {"type": "estampa", "estilo": "listras", "cores": CORES}}, {"cover": {"type": "estampa", "estilo": "z"}},
    {"cover": {"type": "estampa", "estilo": "xadrez", "cor": "#112233"}},
    {"cover": {"type": "imagem", "imagemUrl": IMG, "foco": "topo", "veu": 30, "altura": "alta"}}, {"cover": {"type": "imagem"}},
    {"cover": {"type": "degrade", "cores": CORES, "forma": "onda", "avatar": "sobre", "texto": "Olá"}},
    {"cover": {"type": "cor", "cor": "#112233", "texto": "t" * 61}}, {"cover": {"type": "cor", "cor": "#112233", "texto": " "}},
    {"cover": {"type": "cor", "cor": "#112233", "altura": "z", "forma": "z", "foco": "z", "avatar": "z", "veu": 80}},
    {"cover": {"type": "z"}}, {"cover": {}}, {"cover": None},
    {"details": {"nameSize": "grande", "align": "esquerda", "buttonArrow": True}}, {"details": {"nameSize": "z"}},
    {"details": {"nameColor": "#112233", "nameCase": "maiusculas", "avatarSize": "grande", "buttonText": "centro"}},
    {"details": {"spacing": "solto", "socialStyle": "cheio", "socialPosition": "topo", "entrance": "subir"}},
    {"details": {"spacing": "z", "socialStyle": "z", "socialPosition": "z", "entrance": "z", "nameColor": "z"}},
    {"details": {}}, {"details": {"desconhecido": 1}}, {"details": None}, {},
]

PAGINA = [
    {"displayName": "Maria & Doces", "bio": "Bolos;\nlinha 2", "published": True},
    {"displayName": " "}, {"displayName": ""}, {"displayName": "N" * 81}, {"displayName": None}, {"displayName": 12},
    {"bio": "b" * 500}, {"bio": "b" * 501}, {"bio": ""}, {"bio": "Bolos"},
    {"avatarUrl": "https://img.exemplo.com/a.png"}, {"avatarUrl": "javascript:alert(1)"}, {"avatarUrl": "ftp://a"},
    {"avatarUrl": "/a.png"}, {"avatarUrl": ""}, {"avatarUrl": "https://"}, {"avatarUrl": "https://a b.com"},
    {"avatarUrl": "https://a.com/" + "x" * 2050},
    {"published": "true"}, {"published": "sim"}, {"published": 1}, {"published": None}, {"published": ""},
    {"openNow": {"enabled": True, "timezone": "America/Manaus"}}, {"openNow": {"timezone": "Marte/Base"}},
    {"openNow": {"timezone": "x" * 65}}, {"openNow": {}}, {"openNow": None}, {"openNow": {"timezone": ""}},
    {"openNow": {"timezone": "America/Sao_Paulo"}},
    {"pix": {"enabled": True, "keyType": "CPF", "key": "529.982.247-25", "merchantName": "Maria"}},
    {"pix": {"keyType": "CPF", "key": "111.111.111-11"}}, {"pix": {"keyType": "CNPJ", "key": "123"}},
    {"pix": {"keyType": "EMAIL", "key": "maria@exemplo.com"}}, {"pix": {"keyType": "EMAIL", "key": "maria"}},
    {"pix": {"keyType": "TELEFONE", "key": "(11) 98888-7777"}}, {"pix": {"keyType": "TELEFONE", "key": "12"}},
    {"pix": {"keyType": "ALEATORIA", "key": "123e4567-e89b-12d3-a456-426614174000"}},
    {"pix": {"keyType": "ALEATORIA", "key": "abc"}}, {"pix": {"keyType": "BOLETO", "key": "abc"}},
    {"pix": {"keyType": "celular", "key": "+5511988887777"}}, {"pix": {"key": ""}}, {"pix": {"key": "x" * 141}},
    {"pix": {"keyType": "EMAIL", "key": "maria@exemplo.com", "suggestedAmounts": ["10", "25,50", "3"]}},
    {"pix": {"suggestedAmounts": ["1", "2", "3", "4"]}}, {"pix": {"suggestedAmounts": ["abc"]}},
    {"pix": {"suggestedAmounts": ["0"]}}, {"pix": {"suggestedAmounts": []}}, {"pix": {"suggestedAmounts": [5, 7.5]}},
    {"pix": {"merchantName": "M" * 141}}, {"pix": {"merchantName": ""}},
    {"vcard": {"enabled": True, "phone": "11 98888-7777", "email": "maria@exemplo.com"}},
    {"vcard": {"phone": "1" * 31}}, {"vcard": {"email": "ruim"}}, {"vcard": {"phone": "", "email": ""}},
    {"social": [{"platform": "instagram", "url": "https://instagram.com/maria"}]},
    {"social": [{"platform": "x", "url": "javascript:1"}]}, {"social": [{"platform": "", "url": "https://a.com"}]},
    {"social": [{"url": "https://a.com"}]}, {"social": [{"platform": "p" * 41, "url": "https://a.com"}]},
    {"social": [{"platform": "x"}]}, {"social": []}, {"social": {}},
    {"seoTitle": "Título"}, {"seoTitle": "", "seoDescription": ""}, {"seoDescription": "d" * 400},
    {"pause": {"enabled": True, "message": "Férias", "until": "2030-01-10"}}, {"pause": {"until": "2030-13-01"}},
    {"pause": {"until": "amanhã"}}, {"pause": {"message": "m" * 400}}, {"pause": {"until": ""}},
    {"pause": {"until": "2020-01-01"}}, {"pause": {"enabled": False, "message": ""}},
    {"google": {"enabled": True, "rating": 4.7, "reviewUrl": "https://g.page/r/abc/review"}},
    {"google": {"rating": 6}}, {"google": {"rating": 0.5}}, {"google": {"rating": 4.75}}, {"google": {"rating": "4,5"}},
    {"google": {"rating": "4.5"}}, {"google": {"rating": ""}}, {"google": {"rating": None}}, {"google": {"rating": 0}},
    {"google": {"reviewUrl": "javascript:1"}}, {"google": {"reviewUrl": ""}}, {"google": {"enabled": False}},
    {"contactCapture": {"enabled": True}}, {"contactCapture": None}, {"desconhecido": 1}, {}, {"slug": "outro"},
    {"displayName": "x" * 90, "bio": "b" * 600, "avatarUrl": "zz"},
]


def _hora(dia, abre, fecha):
    return {"dayOfWeek": dia, "opensAt": abre, "closesAt": fecha}


HORARIOS = [
    [_hora(1, "08:00", "12:00"), _hora(1, "13:00", "18:00")], [_hora(5, "18:00", "02:00")],
    [_hora(0, "08:00", "12:00")], [_hora(8, "08:00", "12:00")], [_hora(1, "8:00", "12:00")],
    [{"dayOfWeek": 1, "opensAt": "08:00"}], [_hora(1, "08:00", "08:00")], [_hora(1, "24:00", "25:00")],
    [_hora("3", "08:00", "12:00")], [{"opensAt": "08:00", "closesAt": "12:00"}],
    [_hora(d, "00:00", "23:59") for d in range(1, 8)], [],
]


def links_novos(grupo):
    base = {"groupId": grupo, "title": "Loja", "url": "https://loja.exemplo.com"}
    sem_url = base | {"url": None}
    mudancas = [
        {}, {"title": ""}, {"title": None}, {"title": "t" * 121}, {"title": "  Com espaços  "}, {"url": "javascript:1"}, {"url": ""},
        {"url": None}, {"url": "https://exemplo.com/ção?q=á b"}, {"url": " https://exemplo.com "}, {"url": "https://exemplo.com/ção?q=á"},
        {"groupId": "abc"}, {"groupId": None}, {"groupId": ""}, {"groupId": 5}, {"groupId": NENHUM},
        {"emoji": "🍰"}, {"emoji": "e" * 17}, {"badge": "novo", "highlighted": True}, {"badge": "b" * 25},
        {"highlightOnlyWhenOpen": True}, {"publishAt": "2020-01-01T00:00:00Z", "expireAt": "2040-01-01T00:00:00Z"},
        {"publishAt": "2040-01-01T00:00:00Z"}, {"publishAt": "2041-01-01T00:00:00Z", "expireAt": "2040-01-01T00:00:00Z"},
        {"publishAt": "ontem"}, {"publishAt": "2020-01-01"}, {"publishAt": "2020-01-01T00:00:00"},
        {"publishAt": "2020-01-01T00:00:00-03:00"}, {"publishAt": 1577836800}, {"publishAt": ""},
        {"publishAt": "2020-01-01T00:00Z"}, {"publishAt": "2020-01-01T00:00:00.123456Z"},
        {"imageUrl": "https://a.com/i.png"}, {"imageUrl": "zz"}, {"appearance": "destaque"}, {"appearance": "z"},
        {"embedEnabled": True, "url": "https://youtu.be/dQw4w9WgXcQ"}, {"embedEnabled": True}, {"kind": "z"}, {"kind": ""},
        {"priceCents": 100}, {"body": "corpo em link"}, {"lockCode": "1234"},
    ]
    especiais = [
        {"kind": "texto", "body": "Olá"}, {"kind": "texto"}, {"kind": "texto", "body": " "}, {"kind": "texto", "body": "b" * 501},
        {"kind": "produto", "priceCents": 1500}, {"kind": "produto"}, {"kind": "produto", "priceCents": 0},
        {"kind": "produto", "priceCents": -1}, {"kind": "produto", "priceCents": 99999999999},
        {"kind": "produto", "priceCents": 100000000}, {"kind": "produto", "priceCents": "12"}, {"kind": "produto", "priceCents": 1.5},
        {"kind": "produto", "priceCents": 900, "body": "Bolo", "imageUrl": "https://a.com/b.png"},
    ]
    return [{}] + [base | m for m in mudancas] + [sem_url | m for m in especiais]


def links_mudancas(grupo, outro):
    return [
        {"title": "Loja nova"}, {"title": ""}, {"title": " "}, {"title": "t" * 121}, {"url": "https://nova.exemplo.com"},
        {"url": "x"}, {"url": ""}, {"url": None}, {"emoji": "🎂"}, {"emoji": ""}, {"highlighted": True}, {"badge": "x"}, {"badge": ""},
        {"publishAt": "2020-01-01T00:00:00Z"}, {"expireAt": "2019-01-01T00:00:00Z"}, {"publishAt": None},
        {"expireAt": "2040-01-01T10:00:00.5Z"}, {"expireAt": ""}, {"publishAt": ""},
        {"imageUrl": "https://a.com/x.png"}, {"imageUrl": ""}, {"imageUrl": "z"}, {"appearance": "miniatura"}, {"appearance": "z"},
        {"appearance": ""}, {"enabled": False}, {"enabled": True}, {"enabled": None}, {"lockCode": "abcd"}, {"lockHint": "dica"},
        {"lockHint": ""}, {"lockHint": "h" * 81}, {"lockCode": ""}, {"lockHint": "sem código"}, {"lockCode": "1"}, {"lockCode": "1" * 33},
        {"lockCode": ""}, {"embedEnabled": True}, {"kind": "texto"}, {"kind": "produto", "priceCents": 5}, {"body": "corpo"},
        {"priceCents": 10}, {"priceCents": -5}, {"groupId": outro}, {"groupId": NENHUM}, {"groupId": "x"}, {"groupId": grupo}, {},
    ]
# fmt: on


def foto(formato="PNG", modo="RGB", lado=(320, 200)) -> bytes:
    saida = io.BytesIO()
    Image.linear_gradient("L").resize(lado).convert(modo).save(saida, formato)
    return saida.getvalue()


def executa(api) -> None:
    api.entrar("demo@cafejardim.com.br", "cafejardim123")
    demo = api.token
    publico(api)
    cadastro(api)
    painel_pagina(api)
    painel_links(api)
    painel_contatos(api)
    conta(api)
    cobranca(api)
    dominio(api)
    infraestrutura(api, demo)


def publico(api):
    p = "/api/v1/public/pages/cafejardim"
    pagina = api("publica", "GET", p, token=False).json()
    links = [link["id"] for grupo in pagina["groups"] for link in grupo["links"]]
    produto = pagina["groups"][2]["links"][0]["id"]
    api("publica-inexistente", "GET", "/api/v1/public/pages/nao-existe", token=False)
    api("publica-maiuscula", "GET", "/api/v1/public/pages/CafeJardim", token=False)
    api("publica-token-ruim", "GET", p, token="abc.def.ghi")
    for origem in ("instagram", "INSTAGRAM", "qr", "qualquer", "", None):
        api(f"visita-{origem}", "POST", f"{p}/views", token=False, params={} if origem is None else {"origem": origem})
    api("visita-inexistente", "POST", "/api/v1/public/pages/nada/views", token=False)
    for nome, alvo in {"link": links[0], "produto": produto, "ruim": "xyz", "inexistente": NENHUM}.items():
        api(f"clique-{nome}", "POST", f"{p}/links/{alvo}/clicks", token=False)
    for nome, corpo in {"sem-trava": {"code": "1234"}, "vazio": {}, "longo": {"code": "1" * 33}}.items():
        api(f"destravar-{nome}", "POST", f"{p}/links/{links[0]}/unlock", corpo, token=False)
    for q in ("", "?format=png", "?format=PNG", "?format=", "?format=gif"):
        api(f"qr{q}", "GET", f"{p}/qr{q}", token=False)
    api("vcard", "GET", f"{p}/vcard", token=False)
    for v in (None, "10", "10,50", "1.234,56", "1e1", "0", "-1", "abc", "", "99999999999", ".5", "10.555", " 10 "):
        api(f"pix-{v}", "GET", f"{p}/pix/brcode", token=False, params={} if v is None else {"valor": v})
    s = "/api/v1/public/share"
    for caminho in ("/cafejardim", "/nada", "/cafejardim/imagem.png", "/nada/imagem.png", "", "?host=x.com.br"):
        api(f"share{caminho}", "GET", s + caminho, token=False)
    api("dominio-publico", "GET", "/api/v1/public/domains/x.com.br", token=False)
    api("tls-sem-dominio", "GET", "/api/v1/public/tls-check", token=False)
    api("tls-desconhecido", "GET", "/api/v1/public/tls-check?domain=x.com.br", token=False)
    for slug in ("cafejardim", "livre-123", "painel", "ab", "CAFEJARDIM", "tem_sublinhado", "x" * 31, "-abc"):
        api(f"slug-{slug}", "GET", f"/api/v1/public/slugs/{slug}", token=False)
    contatos = [
        {"name": "Zeca", "phone": "(11) 98888-0001", "consent": True},
        {"name": "Zeca", "phone": "11988880001", "consent": True},
        {"name": " Lia ", "email": "Lia@Exemplo.com", "consent": True},
        {"name": "Lia", "email": "lia@exemplo.com", "consent": True},
        {"name": "Lia", "email": " lia@exemplo.com ", "consent": True},
        {"name": "Robô", "email": "robo@exemplo.com", "consent": True, "website": "http://spam"},
        {"name": "Sem aceite", "email": "a@b.com", "consent": False},
        {"name": "Sem aceite", "email": "a@b.com"},
        {"name": "Sem nada", "consent": True},
        {"name": "Fone curto", "phone": "123", "consent": True},
        {"name": "", "email": "a@b.com", "consent": True},
        {"name": "Email ruim", "email": "nao-e-email", "consent": True},
        {"name": "N" * 81, "email": "a@b.com", "consent": True},
        {"name": "Fone longo", "phone": "1" * 21, "consent": True},
    ]
    for i, corpo in enumerate(contatos):
        api(f"contato-{i}", "POST", f"{p}/contacts", corpo, token=False)
    api("contato-sem-corpo", "POST", f"{p}/contacts", token=False)


def cadastro(api):
    a = "/api/v1/auth"
    bom = {"email": "Maria@Exemplo.com", "password": "segredo123", "displayName": "Maria Doces", "slug": "mariadoces"}
    ruins = {
        "vazio": {},
        "email-repetido": bom | {"email": "demo@cafejardim.com.br"},
        "slug-repetido": bom | {"slug": "cafejardim"},
        "slug-reservado": bom | {"slug": "painel"},
        "slug-ruim": bom | {"slug": "a b"},
        "slug-maiusculo": bom | {"slug": "OutraMaria", "email": "outra@exemplo.com"},
        "email-ruim": bom | {"email": "maria"},
        "email-espaco": bom | {"email": " maria@exemplo.com "},
        "email-longo": bom | {"email": "m" * 250 + "@a.com"},
        "senha-curta": bom | {"password": "abc12"},
        "senha-so-letras": bom | {"password": "abcdefghij", "email": "l@l.com", "slug": "soletras"},
        "senha-so-numeros": bom | {"password": "1234567890", "email": "n@n.com", "slug": "sonumeros"},
        "senha-longa": bom | {"password": "a1" * 60},
        "senha-73-bytes": bom | {"password": "é" * 35 + "123", "email": "z@z.com", "slug": "zzz"},
        "senha-espacos": bom | {"password": "          "},
        "nome-vazio": bom | {"displayName": " "},
        "nome-longo": bom | {"displayName": "N" * 81},
        "tudo-ruim": {"email": "x", "password": "1", "displayName": "", "slug": "?"},
        "email-numero": bom | {"email": 5},
        "email-lista": bom | {"email": []},
    }
    for nome, corpo in ruins.items():
        api(f"cadastro-{nome}", "POST", f"{a}/register", corpo, token=False)
    for nome, bruto in {"vazio": "", "nulo": "null", "lista": "[]", "quebrado": "{", "texto": '"oi"'}.items():
        api(f"cadastro-bruto-{nome}", "POST", f"{a}/register", bruto=bruto, token=False)
    api("cadastro-form", "POST", f"{a}/register", token=False, data={"email": "a"})
    api("cadastro", "POST", f"{a}/register", bom, token=False)
    api("cadastro-de-novo", "POST", f"{a}/register", bom, token=False)
    for corpo in (
        {"email": "maria@exemplo.com", "password": "errada123"},
        {"email": "ninguem@exemplo.com", "password": "errada123"},
        {"email": "maria@exemplo.com"},
        {},
        {"email": "MARIA@exemplo.com", "password": "segredo123"},
        {"email": " maria@exemplo.com", "password": "segredo123"},
    ):
        api("login-variacao", "POST", f"{a}/login", corpo, token=False)
    entrada = {"email": "maria@exemplo.com", "password": "segredo123"}
    cookie = api("login", "POST", f"{a}/login", entrada, token=False).cookies["ramo_refresh"]
    api("refresh-sem-cookie", "POST", f"{a}/refresh", token=False)
    api("refresh-ruim", "POST", f"{a}/refresh", token=False, cookie="lixo")
    novo = api("refresh", "POST", f"{a}/refresh", token=False, cookie=cookie).cookies["ramo_refresh"]
    api("refresh-corrida", "POST", f"{a}/refresh", token=False, cookie=cookie)
    api("logout", "POST", f"{a}/logout", token=False, cookie=novo)
    api("logout-sem-cookie", "POST", f"{a}/logout", token=False)
    api("refresh-apos-logout", "POST", f"{a}/refresh", token=False, cookie=novo)
    for corpo in ({"email": "maria@exemplo.com"}, {"email": "ninguem@exemplo.com"}, {"email": "xx"}, {}, {"email": ""}):
        api("esqueci", "POST", f"{a}/forgot", corpo, token=False)
    for corpo in (
        {"token": "nao-existe", "password": "outrasenha1"},
        {"token": "nao-existe", "password": "curta"},
        {"password": "outrasenha1"},
        {"token": "x" * 101, "password": "outrasenha1"},
        {},
    ):
        api("redefinir", "POST", f"{a}/reset", corpo, token=False)
    api.entrar("maria@exemplo.com", "segredo123")


def painel_pagina(api):
    p, pub = "/api/v1/my/page", "/api/v1/public/pages/mariadoces"
    api("sem-token", "GET", p, token=False)
    api("pagina", "GET", p)
    api("pagina-fechada", "GET", pub, token=False)
    api("visita-fechada", "POST", f"{pub}/views", token=False)
    for i, corpo in enumerate(PAGINA):
        api(f"pagina-remendo-{i}", "PATCH", p, corpo)
        if i % 10 == 0:
            api(f"pagina-publica-{i}", "GET", pub, token=False)
            api(f"pagina-vcard-{i}", "GET", f"{pub}/vcard", token=False)
            api(f"pagina-brcode-{i}", "GET", f"{pub}/pix/brcode?valor=5", token=False)
    api("pagina-social-nulo", "PATCH", p, {"social": [None]})
    for nome, bruto in {"vazio": "", "nulo": "null", "lista": "[1]", "quebrado": '{"a":'}.items():
        api(f"pagina-bruto-{nome}", "PATCH", p, bruto=bruto)
    for i, lista in enumerate(HORARIOS):
        api(f"horario-{i}", "PUT", f"{p}/hours", {"hours": lista})
        api(f"horario-{i}-publico", "GET", pub, token=False)
    api("horario-sem-lista", "PUT", f"{p}/hours", {})
    api("horario-nulo", "PUT", f"{p}/hours", {"hours": None})
    for i, tema in enumerate(TEMAS):
        api(f"tema-{i}", "PATCH", p, {"theme": tema})
    api("tema-nulo", "PATCH", p, {"theme": None})
    api("tema-texto", "PATCH", p, {"theme": ""})
    api("tema-publico", "GET", pub, token=False)
    api("tema-share", "GET", "/api/v1/public/share/mariadoces/imagem.png", token=False)


def painel_links(api):
    g, url = "/api/v1/my/groups", "/api/v1/my/links"
    api("grupos", "GET", g)
    ids = []
    for i, corpo in enumerate(
        [{"title": "Principal"}, {"title": "", "collapsible": True}, {}, {"title": "g" * 81}, {"layout": "grade-2"},
         {"layout": "z"}, {"layout": ""}, {"title": "Outro", "layout": "lista", "collapsible": None}]
    ):  # fmt: skip
        r = api(f"grupo-novo-{i}", "POST", g, corpo)
        if r.status_code == 201:
            ids.append(r.json()["id"])
    grupo, outro, extra = ids[:3]
    for i, corpo in enumerate(
        [{"title": "Novo nome"}, {"title": ""}, {"title": None}, {"collapsible": True}, {"layout": "z"}, {"layout": ""},
         {"position": 1}, {"layout": "grade-3"}, {}]
    ):  # fmt: skip
        api(f"grupo-muda-{i}", "PATCH", f"{g}/{outro}", corpo)
    api("grupo-uuid-ruim", "PATCH", f"{g}/abc", {})
    api("grupo-inexistente", "PATCH", f"{g}/{NENHUM}", {"title": "x"})
    api("grupo-apaga", "DELETE", f"{g}/{extra}")
    api("grupo-apaga-de-novo", "DELETE", f"{g}/{extra}")
    criados = []
    for i, corpo in enumerate(links_novos(grupo)):
        r = api(f"link-novo-{i}", "POST", url, corpo)
        if r.status_code == 201:
            criados.append(r.json()["id"])
    for i in range(8):  # passa do limite de produtos do plano grátis
        corpo = {"groupId": grupo, "title": f"P{i}", "kind": "produto", "priceCents": 100}
        api(f"link-produto-{i}", "POST", url, corpo)
    alvo, travado = criados[0], criados[1]
    for i, corpo in enumerate(links_mudancas(grupo, outro)):
        api(f"link-muda-{i}", "PATCH", f"{url}/{alvo}", corpo)
    api("link-inexistente", "PATCH", f"{url}/{NENHUM}", {"title": "x"})
    cheios = api("grupos-cheios", "GET", g).json()
    ordem = [link["id"] for link in next(x for x in cheios if x["id"] == grupo)["links"]]
    for i, corpo in enumerate(
        [{"orderedIds": ordem[::-1]}, {}, {"orderedIds": []}, {"orderedIds": ["x"]}, {"orderedIds": ordem[:2]},
         {"orderedIds": [ordem[0]] * 2}, {"orderedIds": [NENHUM]}, {"orderedIds": None}]
    ):  # fmt: skip
        api(f"ordena-{i}", "PATCH", f"{url}/reorder", corpo)
    api("ordena-tudo", "PATCH", f"{url}/reorder", {"orderedIds": ordem})  # desfaz os empates de posição
    api("ordena-lido", "GET", g)
    api("saude", "GET", f"{url}/health")
    pub = "/api/v1/public/pages/mariadoces"
    api("trava", "PATCH", f"{url}/{travado}", {"lockCode": "1234", "lockHint": "Ano"})
    api("publica-com-links", "GET", pub, token=False)
    api("destravar", "POST", f"{pub}/links/{travado}/unlock", {"code": "1234"}, token=False)
    api("destravar-errado", "POST", f"{pub}/links/{travado}/unlock", {"code": "9999"}, token=False)
    api("link-apaga", "DELETE", f"{url}/{alvo}")
    api("link-apaga-de-novo", "DELETE", f"{url}/{alvo}")
    api("link-apaga-ruim", "DELETE", f"{url}/x")


def painel_contatos(api):
    c, pub = "/api/v1/my/contacts", "/api/v1/public/pages/mariadoces"
    api("contatos-ligar", "PATCH", "/api/v1/my/page", {"contactCapture": {"enabled": True}})
    pessoas = [
        {"name": "=HYPERLINK(1)", "email": "formula@exemplo.com"},
        {"name": 'Aspas " e ;', "email": "as@exemplo.com"},
    ]
    pessoas += [{"name": f"Pessoa {i}", "phone": f"119{i:08d}"} for i in range(51)]
    for corpo in pessoas:
        api("contato-em-massa", "POST", f"{pub}/contacts", corpo | {"consent": True}, token=False)
    lista = api("contatos", "GET", c).json()
    api("contato-apaga", "DELETE", f"{c}/{lista[0]['id']}")
    api("contato-apaga-de-novo", "DELETE", f"{c}/{lista[0]['id']}")
    api("contato-apaga-ruim", "DELETE", f"{c}/x")
    api("contatos-planilha-gratis", "GET", f"{c}/export")
    for q in ("", "?from=2020-01-01", "?from=2030-01-01&to=2020-01-01", "?from=x", "?to=", "?to=2020-01-01",
              "?from=2020-01-01&to=2020-01-31"):  # fmt: skip
        api(f"metricas{q}", "GET", f"/api/v1/my/analytics{q}")
    for origem in ("instagram", "qr", "qr"):
        api("visita-maria", "POST", f"{pub}/views?origem={origem}", token=False)


def conta(api):
    api("eu", "GET", "/api/v1/me")
    for corpo in (
        {"displayName": "Maria S"},
        {"displayName": ""},
        {"displayName": "n" * 81},
        {"weeklyReport": False},
        {},
    ):
        api("eu-muda", "PATCH", "/api/v1/me", corpo)
    a = "/api/v1/my/account"
    for slug in ("mariadoces", "cafejardim", "painel", "a", "", None, "x" * 31, "Maria-Nova"):
        api(f"endereco-{slug}", "PUT", f"{a}/slug", {"slug": slug})
    api("endereco-volta", "PUT", f"{a}/slug", {"slug": "mariadoces"})
    for atual, nova in (("errada", "novasenha1"), ("segredo123", "curta"), ("", ""), ("segredo123", "segredo456")):
        api("senha", "POST", f"{a}/password", {"currentPassword": atual, "newPassword": nova})
    api.entrar("maria@exemplo.com", "segredo456")
    api("exporta", "GET", f"{a}/export")
    api("exclui-senha-errada", "POST", f"{a}/delete", {"password": "nao"})
    api("exclui-sem-senha", "POST", f"{a}/delete", {})

    def enviar(nome, dados, tipo="image/png"):
        return api(f"envio-{nome}", "POST", "/api/v1/my/uploads", files={"file": ("foto.png", dados, tipo)})

    enviados = [
        enviar("png", foto()),
        enviar("jpeg", foto("JPEG", lado=(3000, 1000)), "image/jpeg"),
        enviar("transparente", foto(modo="RGBA")),
        enviar("paleta", foto(modo="P")),
    ]
    enviar("gif", foto("GIF", "P"))
    enviar("texto", b"nao sou imagem")
    enviar("vazio", b"")
    enviar("grande", b"\xff" * (6 * 1024 * 1024 + 10))
    api("envio-json", "POST", "/api/v1/my/uploads", {"file": "x"})
    api("envio-sem-campo", "POST", "/api/v1/my/uploads", files={"outro": ("a.png", foto(), "image/png")})
    for i, r in enumerate(enviados):
        api(f"arquivo-{i}", "GET", "/arquivos/" + r.json()["url"].rsplit("/", 1)[-1], token=False)
    api("arquivo-inexistente", "GET", f"/arquivos/{NENHUM}.jpg", token=False)
    api("arquivo-ruim", "GET", "/arquivos/senha.txt", token=False)


def cobranca(api):
    b = "/api/v1/my/billing"
    api("cobranca", "GET", b)
    bom = {"plan": "PRO", "cycle": "MENSAL", "payerEmail": "maria@exemplo.com"}
    for i, muda in enumerate(
        [{"plan": "GRATIS"}, {"plan": "OURO"}, {"plan": "pro"}, {"plan": ""}, {"plan": None}, {"cycle": None},
         {"payerEmail": None}, {"payerEmail": "x"}, {"payerEmail": ""}, {"plan": None, "cycle": None, "payerEmail": None}]
    ):  # fmt: skip
        api(f"contrata-ruim-{i}", "POST", f"{b}/checkout", bom | muda)
    api("cancela-sem-plano", "POST", f"{b}/cancel", {"refund": False})
    api("sincroniza-sem-plano", "POST", f"{b}/sync")

    def contrata(plano, ciclo, aprovado="true"):
        nome = f"contrata-{plano}-{ciclo}"
        r = api(nome, "POST", f"{b}/checkout", bom | {"plan": plano, "cycle": ciclo})
        if r.status_code == 200:
            ref = r.json()["url"].rsplit("=", 1)[-1]
            api(f"paga-{nome}", "POST", f"/api/v1/public/webhooks/simulado/{ref}?approved={aprovado}", token=False)
            api(f"depois-{nome}", "GET", b)

    contrata("PRO", "MENSAL", "false")
    contrata("PRO", "MENSAL")
    contrata("PRO", "MENSAL")
    api("contatos-planilha", "GET", "/api/v1/my/contacts/export")
    api("metricas-pro", "GET", "/api/v1/my/analytics")
    api("seo-pro", "PATCH", "/api/v1/my/page", {"seoTitle": "Título", "seoDescription": "Descrição"})
    for i, tema in enumerate(TEMAS):
        api(f"tema-pro-{i}", "PATCH", "/api/v1/my/page", {"theme": tema})
        if i % 4 == 0:
            api(f"tema-pro-publico-{i}", "GET", "/api/v1/public/pages/mariadoces", token=False)
        if "cover" in tema:
            api(f"tema-pro-imagem-{i}", "GET", "/api/v1/public/share/mariadoces/imagem.png", token=False)
    api("share-pro", "GET", "/api/v1/public/share/mariadoces", token=False)
    contrata("PRO", "ANUAL")
    contrata("PRO", "ANUAL")
    api("cancela-anual", "POST", f"{b}/cancel", {"refund": False})
    contrata("NEGOCIOS", "ANUAL")
    contrata("PRO", "ANUAL")
    api("sincroniza", "POST", f"{b}/sync")
    api("reembolsa", "POST", f"{b}/cancel", {"refund": True})
    contrata("NEGOCIOS", "MENSAL")
    api("cancela-mensal", "POST", f"{b}/cancel", {})
    api("cancela-de-novo", "POST", f"{b}/cancel", {"refund": False})
    api("cobranca-final", "GET", b)
    api("simulado-inexistente", "POST", f"/api/v1/public/webhooks/simulado/{NENHUM}", token=False)
    api("simulado-ruim", "POST", "/api/v1/public/webhooks/simulado/x", token=False)

    w = "/api/v1/public/webhooks/mercadopago"
    corpo = {"type": "payment", "data": {"id": "999"}}

    def assina(data_id, segredo=SEGREDO_WEBHOOK):
        manifesto = f"id:{data_id};request-id:r1;ts:1700000000;"
        v1 = hmac.new(segredo.encode(), manifesto.encode(), hashlib.sha256).hexdigest()
        return {"x-signature": f"ts=1700000000,v1={v1}", "x-request-id": "r1"}

    api("webhook-sem-assinatura", "POST", f"{w}?data.id=999&type=payment", corpo, token=False)
    api("webhook-assinatura-errada", "POST", w, corpo, token=False, headers=assina("999", "outro"))
    api("webhook-desconhecido", "POST", w, corpo, token=False, headers=assina("999"))
    api("webhook-tipo-ignorado", "POST", w, corpo | {"type": "plan"}, token=False, headers=assina("999"))
    api("webhook-antigo", "POST", f"{w}?topic=payment&id=1", token=False)
    api("webhook-vazio", "POST", w, {}, token=False)
    api("webhook-quebrado", "POST", w, bruto="{", token=False)


def dominio(api):
    d = "/api/v1/my/domain"
    api("dominio", "GET", d)
    for host in ("links.exemplo.invalid", "https://Links.Exemplo.invalid/x", "localhost", "ramo", "", None, "a" * 254):
        api(f"dominio-{str(host)[:30]}", "PUT", d, {"host": host})
    api("dominio-lido", "GET", d)
    api("dominio-verifica", "POST", f"{d}/verify")
    api("dominio-nao-verificado", "GET", "/api/v1/public/domains/links.exemplo.invalid", token=False)
    api("dominio-tls", "GET", "/api/v1/public/tls-check?domain=links.exemplo.invalid", token=False)
    api("dominio-remove", "DELETE", d)
    api("dominio-remove-de-novo", "DELETE", d)
    api("dominio-verifica-sem", "POST", f"{d}/verify")


def infraestrutura(api, demo):
    api("demo-dominio-gratis", "PUT", "/api/v1/my/domain", {"host": "a.com.br"}, token=demo)
    api("demo-verifica-gratis", "POST", "/api/v1/my/domain/verify", token=demo)
    api("demo-contatos", "GET", "/api/v1/my/contacts", token=demo)
    for u in ("", "/readiness", "/liveness", "/nada"):
        api(f"saude{u}", "GET", f"/actuator/health{u}", token=False)
    for caminho in ("/", "/actuator", "/actuator/env", "/error", "/api/v1/my/page", "/api/v1/nada"):
        api(f"anonimo{caminho}", "GET", caminho, token=False)
    p = "/api/v1/public/pages/cafejardim"
    api("rota-inexistente", "GET", "/api/v1/nada")
    api("rota-publica-inexistente", "GET", "/api/v1/public/nada", token=False)
    api("barra-final", "GET", "/api/v1/my/page/")
    api("metodo-errado", "DELETE", "/api/v1/my/page")
    api("metodo-errado-publico", "PUT", p, token=False)
    api("caminho-barra-dupla", "GET", "/api/v1/public//pages/cafejardim", token=False)
    api("caminho-ponto-e-virgula", "GET", f"{p};x=1", token=False)
    api("caminho-barra-codificada", "GET", "/api/v1/public/pages/cafe%2Fjardim", token=False)
    for origem in ("http://localhost:5173", "https://mau.exemplo", "null"):
        api(f"cors-{origem}", "GET", p, token=False, headers={"Origin": origem})
        pre = {"Access-Control-Request-Method": "PATCH", "Access-Control-Request-Headers": "content-type,authorization"}
        api(f"preflight-{origem}", "OPTIONS", "/api/v1/my/page", token=False, headers=pre | {"Origin": origem})
    api("options-simples", "OPTIONS", p, token=False)
    api("basic", "GET", "/api/v1/my/page", token=False, headers={"Authorization": "Basic abc"})
    # Limites por IP: a mesma rota até estourar, sempre do mesmo endereço.
    limites = {
        "login": ("/api/v1/auth/login", {"email": "a@a.com", "password": "x"}, 14),
        "cadastro": ("/api/v1/auth/register", {}, 14),
        "esqueci": ("/api/v1/auth/forgot", {"email": "a@a.com"}, 14),
        "contato": (f"{p}/contacts", {"name": "x"}, 14),
        "destravar": (f"{p}/links/{NENHUM}/unlock", {"code": "1"}, 24),
        "visita": (f"{p}/views", None, 130),
    }
    for n, (nome, (caminho, corpo, vezes)) in enumerate(limites.items()):
        for _ in range(vezes):
            api(f"limite-{nome}", "POST", caminho, corpo, token=False, ip=f"201.2.3.{n + 1}")
    api("exclui", "POST", "/api/v1/my/account/delete", {"password": "segredo456"})
    api("eu-excluido", "GET", "/api/v1/me")
    api("pagina-excluida", "GET", "/api/v1/public/pages/mariadoces", token=False)
