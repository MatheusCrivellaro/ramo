> **Atualização (12/2026):** novos presets `vitrine` (padrão), `lousa` e `bala`; par de letras `popular`; texturas `azulejo`, `ladrilho` e `xadrez`; capa `toldo` (2 cores). O tema curado antes chamado `vitrine` agora é `fim-de-tarde`. O que é do Pro está em `utils/themePro.ts` e, no backend, em `Plan`.

> **Atualização (21/12/2026):** o toldo deixou de ser o padrão. Página nova nasce **sem banner** (`cover: null`), nenhuma fachada pronta o liga, e ele continua disponível em Fachada > Banner. O `cover` virou um banner completo, entraram `details`, 10 pares de letras, 14 paletas e duas formas de foto.

# Personalização da página pública — guia para backend e painel

> Fase 1 (concluída): o frontend público (`PageRenderer` + motor de tema) suporta todo
> o modelo abaixo; mocks e o playground `/dev/temas` demonstram tudo. **Este documento
> orienta as fases 2 (backend) e 3 (painel).** Fonte de verdade do frontend:
> `frontend/src/types/page.ts`, `frontend/src/data/themeCatalog.ts`,
> `frontend/src/utils/theme.ts`, `frontend/src/utils/contrast.ts` e
> `frontend/src/utils/stemVariants.ts` (geometria do Caule).
>
> **Atualização — Caule (esta rodada):** o Caule ganhou um padrão aprimorado + 3
> variações, expostas pelo novo campo **`stemStyle`**, e dois ajustes de render (o
> "sem caule" agora recolhe o espaço da lateral, e ao dobrar/abrir uma aba o Caule
> se reconstrói com os marcadores certos — aba fechada = 1 marcador no cabeçalho). O
> renderer e o `/dev/temas` já fazem tudo; **falta expor `stemStyle` no backend
> (fase 2) e no painel (fase 3)** — as adições estão marcadas **(Caule)** abaixo.

## 1. Modelo de dados

Todos os campos novos são **opcionais**; ausentes ⇒ comportamento anterior. O backend
deve tratá-los como nullable e omiti-los (ou enviar `null`) quando não configurados.

### `theme` (PageTheme)

| Campo | Tipo | Default | Descrição |
|---|---|---|---|
| `preset` | enum `mata\|noite\|areia\|ipe` | `mata` | Existente — paleta base quando não há `background` |
| `accentColor` | hex | `#d8517e` | Existente — cor de acento |
| `buttonShape` | enum `arredondado\|folha\|reto\|pilula` | `arredondado` | **`pilula` é novo** |
| `fontPair` | enum (19 valores, ver §2) | `organico` | Par de letras |
| `showStem` | boolean | — | Existente — liga/desliga o Caule. Ao desligar, os links recuperam o espaço da lateral (mudança de render desta rodada; sem impacto no dado) |
| `stemStyle` | enum `broto\|trepadeira\|bambu\|orvalho` | `broto` | **Novo (Caule)** — estilo do Caule quando `showStem`; `broto` é o padrão (desenho aprimorado). Ignorado quando `showStem: false` |
| `livingTheme` | boolean | — | Existente, inalterado |
| `background` | objeto (abaixo) | ausente | Fundo da página |
| `buttonStyle` | enum `cartao\|cheio\|contorno\|sombra-dura\|vidro\|flutuante\|degrade` | `cartao` | Preenchimento do cartão de link |
| `buttonHover` | enum `elevar\|encher\|brilho\|pressionar` | `elevar` | Animação de hover/toque |
| `buttonSize` | enum `compacto\|medio\|confortavel` | `medio` | Densidade do cartão |
| `accentColor2` | hex | acento clareado 30% | 2ª cor do botão `degrade` |
| `cardColor` | hex | do preset | Fundo do cartão de link |
| `cardTextColor` | hex | calculado | Texto do cartão (corrigido p/ AA) |
| `textColor` | hex | calculado | Texto da página (corrigido p/ AA) |
| `avatarShape` | enum `circulo\|quadrado\|folha\|arco\|nenhuma` | `circulo` | Forma do avatar; `nenhuma` esconde a foto |
| `avatarFrame` | boolean | `false` | Anel duplo no acento |
| `cover` | objeto (abaixo) | ausente | Banner no alto da página |
| `details` | objeto (abaixo) | ausente | Ajustes finos: nome, foto, botões, redes, entrada |
| `namedTheme` | string (id de §3) | ausente | Tema curado aplicado — só rastreio; o renderer ignora |

### `theme.background` (PageBackground)

| Campo | Tipo | Quando se aplica |
|---|---|---|
| `type` | enum `solido\|degrade\|degrade-custom\|textura\|botanico\|animado\|imagem` | sempre |
| `cor` | hex | `solido` (a cor), `textura`/`botanico` (base tingida), `animado` (só `aurora`)/`imagem` (fallback) |
| `estilo` | id de catálogo (§2) | `degrade`, `textura`, `botanico`, `animado` |
| `cores` | array de 2–3 hex | `degrade-custom` e `animado/respira` |
| `direcao` | `0\|45\|90\|135\|180\|225\|270\|315` ou `'radial'` | `degrade-custom` (default 180) |
| `imagemUrl` | URL http/https | `imagem` |
| `veu` | inteiro 45–70 | `imagem` (default 50) — % do véu escuro |

### `theme.cover` (PageCover)

| Campo | Tipo | Descrição |
|---|---|---|
| `type` | enum `cor\|degrade\|estampa\|imagem\|toldo` | Tipo do banner; `imagem` é do Pro |
| `cor` | hex | `cor` (e fallback de `imagem`) |
| `cores` | array de 2 hex | `degrade` (135°), `estampa` (fundo, desenho), `toldo` (listras) |
| `imagemUrl` | URL http/https | `imagem` |
| `estilo` | enum `listras\|xadrez\|bolinhas\|ondas\|confete\|azulejo` | só com `estampa`; em outro tipo → 400 |
| `altura` | enum `baixa\|media\|alta` | 88, 132 (padrão) ou 224px |
| `forma` | enum `reto\|curva\|onda\|diagonal\|cartao` | recorte da borda de baixo |
| `foco` | enum `topo\|centro\|base` | parte da foto que aparece |
| `veu` | inteiro 0–70 | quanto escurecer a foto (padrão 25) |
| `avatar` | enum `sobre\|abaixo` | foto de perfil sobre a borda (padrão) ou abaixo |
| `texto` | texto até 60 | frase no banner; sobre foto, estampa e degradê vai numa placa branca, para a leitura não depender da arte |

O toldo ignora `estilo`, `altura`, `forma`, `avatar` e `texto`.

### `theme.details` (PageDetails)

Tudo opcional; `null` = padrão (primeiro valor em negrito). Trocado por inteiro no PATCH, como `cover`.

| Campo | Valores |
|---|---|
| `nameSize` | `pequeno`, **`medio`**, `grande`, `enorme` |
| `nameCase` | **`normal`**, `maiusculas` |
| `nameColor` | hex (corrigido p/ AA sobre o fundo) |
| `align` | **`centro`**, `esquerda` |
| `avatarSize` | `pequeno` (76px), **`medio`** (104px), `grande` (144px) |
| `buttonText` | **`esquerda`**, `centro` |
| `buttonArrow` | **`true`**, `false` |
| `spacing` | `junto`, **`medio`**, `solto` |
| `socialStyle` | **`contorno`**, `cheio`, `simples` |
| `socialPosition` | **`fim`**, `topo` |
| `entrance` | **`subir`**, `surgir`, `deslizar`, `nenhuma` |

Cada valor fora do padrão vira uma classe em `styles/page-theme/detalhes.css`. Tudo em `details` é do plano Grátis.

### `links[]` (LinkItem) e `groups[]` (LinkGroupData)

| Campo | Tipo | Default | Descrição |
|---|---|---|---|
| `link.imageUrl` | URL http/https, nullable | `null` | Imagem do link |
| `link.appearance` | enum `padrao\|miniatura\|post\|destaque` | `padrao` | Ignorado sem `imageUrl` (e quando a imagem falha, o frontend degrada p/ `padrao`) |
| `group.layout` | enum `lista\|grade-2\|grade-3` | `lista` | Grade ignora `appearance` dos links e fica fora do Caule |

## 2. Ids de catálogo (congelados — validar contra estas listas)

- **Degradês prontos** (`background.estilo` com `type: 'degrade'`): `ipe-ao-sol`,
  `mata-funda`, `madrugada`, `cerrado`, `praia`, `orquidea`, `ceu-limpo`, `brasa`.
- **Texturas**: `pontinhos`, `grade`, `listras`, `ondas`, `papel`.
- **Botânicos**: `folhas`, `raminhos`, `flores`.
- **Animados**: `aurora`, `respira`.
- **Estilos do Caule** (`stemStyle`, aplica-se quando `showStem`) **(Caule)**: `broto`
  (padrão, desenho aprimorado), `trepadeira` (folhas alternadas), `bambu` (eixo reto,
  gomos), `orvalho` (fio de gotas). Geometria em `frontend/src/utils/stemVariants.ts`.
- **Pares tipográficos** (`fontPair`): `organico`, `classico`, `moderno`, `editorial`
  (Playfair Display + Lora), `amigavel` (Baloo 2 + Nunito), `impacto` (Archivo Black +
  Archivo), `tecnico` (Space Mono + IBM Plex Sans), `elegante` (Cormorant Garamond + Jost), `popular`
  (Gabarito + Instrument Sans), `manuscrito` (Caveat + Nunito), `delicado` (Dancing Script + Jost),
  `letreiro` (Lobster + Instrument Sans), `cartaz` (Bebas Neue + Archivo), `revista` (DM Serif Display +
  DM Sans), `geometrico` (Poppins), `vintage` (Abril Fatface + Lora), `retro` (Righteous + Nunito),
  `autoral` (Syne + Inter), `limpo` (DM Sans).
- **Paletas** (`PALETAS` em `themeCatalog.ts`): 14 conjuntos que o painel aplica com `aplicarPaleta`. Não são
  gravadas; o backend só vê as cores.
- **Sugestões de sólidos** (não é validação — o dono pode usar qualquer hex): ver
  `SUGESTOES_SOLIDOS` em `themeCatalog.ts` (24 cores).

## 3. Temas curados

22 combinações, nenhuma com toldo. Ids e valores completos em `TEMAS_CURADOS`
(`frontend/src/data/themeCatalog.ts`). **Aplicar um tema curado é uma operação do
painel** (preenche os campos do `theme` de uma vez via `aplicarTemaCurado` e grava
`namedTheme`); o backend só persiste o resultado — não precisa conhecer os combos.
Se o dono ajustar qualquer campo depois, o painel deve limpar `namedTheme`.

## 4. Proposta de contrato JSON

Extensão de `GET /api/v1/public/pages/{slug}` (e do espelho no painel,
`GET/PATCH /api/v1/me/page` — mesmos nomes). Exemplo completo:

```json
{
  "theme": {
    "preset": "ipe",
    "accentColor": "#e2557b",
    "accentColor2": null,
    "buttonShape": "pilula",
    "fontPair": "moderno",
    "showStem": false,
    "stemStyle": "broto",
    "livingTheme": false,
    "buttonStyle": "vidro",
    "buttonHover": "elevar",
    "buttonSize": "medio",
    "cardColor": null,
    "cardTextColor": null,
    "textColor": null,
    "avatarShape": "circulo",
    "avatarFrame": true,
    "namedTheme": "vitrine",
    "background": { "type": "degrade", "estilo": "ipe-ao-sol" },
    "cover": { "type": "imagem", "imagemUrl": "https://…", "cor": "#e2557b" }
  },
  "groups": [
    {
      "id": "…", "title": "Clipes", "collapsible": false, "layout": "grade-3",
      "links": [
        { "id": "…", "title": "Maré Alta", "url": "https://…",
          "imageUrl": "https://…", "appearance": "padrao" }
      ]
    }
  ]
}
```

No PATCH do painel, `background` e `cover` são substituídos por inteiro (objeto
completo ou `null`) — sem merge parcial de sub-objetos.

## 5. Esboço de migração de banco

**Recomendação: colunas JSONB para os objetos, colunas simples para os enums.**

```sql
-- V<N>__personalizacao_expandida.sql (PostgreSQL; H2 roda em MODE=PostgreSQL)
ALTER TABLE page_theme
  ADD COLUMN button_style   VARCHAR(16),
  ADD COLUMN button_hover   VARCHAR(16),
  ADD COLUMN button_size    VARCHAR(16),
  ADD COLUMN accent_color_2 VARCHAR(9),
  ADD COLUMN card_color     VARCHAR(9),
  ADD COLUMN card_text_color VARCHAR(9),
  ADD COLUMN text_color     VARCHAR(9),
  ADD COLUMN avatar_shape   VARCHAR(16),
  ADD COLUMN avatar_frame   BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN named_theme    VARCHAR(32),
  ADD COLUMN stem_style     VARCHAR(16),   -- (Caule) enum broto|trepadeira|bambu|orvalho
  ADD COLUMN background     JSON,
  ADD COLUMN cover          JSON;

ALTER TABLE links
  ADD COLUMN image_url  VARCHAR(2048),
  ADD COLUMN appearance VARCHAR(16);

ALTER TABLE link_groups
  ADD COLUMN layout VARCHAR(16);
```

Trade-off considerado: colunas planas para tudo (mais fácil de indexar, porém
`background` tem forma variável por `type` — JSONB evita 7 colunas semi-vazias).
`buttonShape` ganha o valor novo `pilula`, `fontPair` os 5 novos e `stemStyle` é um
enum novo de 4 valores **(Caule)** — se houver CHECK constraints/enums no banco ou
Bean Validation com lista fechada, atualizá-los.

## 6. Mapa campo → controle do painel (seção Aparência)

No painel, a seção se chama **Fachada** e mostra uma parte por vez: Prontas, Cores, Letras, Banner, Fundo,
Botões, Foto e nome, Detalhes. As opções visuais usam `VisualPicker` com `Amostra`, que desenha cada uma
com as classes e cores do próprio renderer.

| Controle | Campos | Observações |
|---|---|---|
| Galeria "Temas prontos" | todos de uma vez + `namedTheme` | Porta de entrada; cartões-preview com o nome; "ajustado" limpa `namedTheme` |
| Fundo → tipo (tabs) | `background.type` | preset/sólido/degradê/custom/textura/botânico/animado/imagem |
| Fundo → cor | `background.cor` | Color picker + 24 sugestões (`SUGESTOES_SOLIDOS`) |
| Fundo → degradê pronto | `background.estilo` | Swatches dos 8 |
| Fundo → degradê custom | `background.cores` (2–3) + `direcao` | 2 pickers + botão "3ª cor" + seletor de 8 setas/radial |
| Fundo → imagem | `background.imagemUrl` + `veu` | Input URL + slider 45–70 (upload real é fase posterior) |
| Botões | `buttonShape`, `buttonStyle`, `buttonHover`, `buttonSize`, `accentColor`, `accentColor2` | Preview ao vivo pelo `PageRenderer` já existente |
| Cores avançadas | `cardColor`, `cardTextColor`, `textColor` | Avisar que cores ilegíveis são corrigidas automaticamente |
| Letras | `fontPair`, `details.nameSize`, `details.nameCase` | 19 amostras com o nome do negócio |
| Caule **(Caule)** | `showStem`, `stemStyle` | Toggle liga/desliga + seletor de estilo (4: `broto`/`trepadeira`/`bambu`/`orvalho`), visível só com o Caule ligado; preview ao vivo. Já existe no `/dev/temas` |
| Banner | `cover` | Miniaturas com o componente `Banner` |
| Foto e nome | `avatarShape`, `avatarFrame`, `details.avatarSize`, `details.align` | — |
| Por link | `imageUrl`, `appearance` | No editor de link existente |
| Por grupo | `layout` | No editor de grupo existente |

O preview ao vivo do painel já funciona: `adminPreviewMapper` repassa `page.theme`
inteiro; ao adicionar os campos em `MyPageResponse`, só o mapeamento explícito de
`links` (adicionar `imageUrl`/`appearance`) e `groups` (adicionar `layout`) precisa
de ajuste.

## 7. Validação (backend)

- Hex: `^#[0-9a-fA-F]{6}$` (o frontend também aceita 3 dígitos, mas o canônico é 6).
- `background.cores` / `cover.cores`: arrays de 2–3 (capa: exatamente 2) hex válidos.
- Enums: listas fechadas de §1/§2 (inclui `stemStyle` **(Caule)**: `broto`/`trepadeira`/`bambu`/`orvalho`) — valor desconhecido = 400 (mensagem em pt-BR).
- `veu`: inteiro 45–70.
- `imagemUrl`/`imageUrl`: **mesma sanitização dupla dos links** (Bean Validation +
  camada de serviço, só `http`/`https`) — invariante de segurança existente do projeto.
- `direcao`: um dos 8 ângulos ou `radial`.

## 8. Segurança, LGPD e limitações conhecidas

### URLs de imagem e proxy

URLs de imagem são **conteúdo do usuário** apontando para hosts arbitrários: o
visitante faz hotlink direto (vaza IP/User-Agent para o host da imagem). Para a fase
backend, avaliar proxy/cache de imagens (ou ao menos `img-src` explícito na CSP e
`referrerpolicy="no-referrer"` nos `<img>` públicos).

O Guardian (checador de links) pode ser estendido para verificar `imageUrl` com o
**mesmo guard SSRF** existente.

### Privacidade

Nenhum dado novo de visitante é coletado — a personalização é toda do dono.
Frontend já degrada imagem quebrada (`onError` → apresentação `padrao`) e ignora
URLs de esquema não-http(s) (`urlSegura` em `theme.ts`).

### Limitações conhecidas

- **Fundo de imagem com contraste baixo**: uma imagem de fundo muito clara (próxima ao
  branco) com o overlay/véu escuro não alcança AA para texto claro mesmo no piso
  (45%), porque o motor de tema não consegue amostrar a luminância da imagem remota
  em tempo de render. **Recomendação para backend/painel**: implementar um proxy de
  imagem (com cache) e/ou um scrim textual localizado (overlay semitransparente) atrás
  do texto do cabeçalho.

- **Fundo animado "respira" sem reforço de contraste**: o background tipo `degrade-custom`
  aplica automaticamente um véu de reforço AA quando as cores têm baixo contraste entre
  si. O background `animado/respira` ainda não aplica esse reforço — é um follow-up
  conhecido para garantir que pares de cores baixo-contraste no `respira` também passem
  em AA.
