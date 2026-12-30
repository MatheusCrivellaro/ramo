# Ramo — Personalização expandida da página pública

> Design validado em brainstorm visual (2026-07-07). Escopo desta fase: **apenas o
> frontend da página pública** (`PageRenderer` e filhos, motor de tema, mocks e um
> playground de desenvolvimento). Backend e painel **não mudam** — o documento
> `docs/personalizacao-pagina.md` (entregável desta fase) orienta essas duas frentes
> futuras. A página pública continua na identidade de produto `--ramo-*` (a migração
> para Ipê Cartaz é outra fase, ver `docs/proximos-passos.md`).

## 1. Problema e objetivo

Hoje a personalização é rasa: 4 presets de cor parecidos, 3 formas de botão, 3 pares
de fonte, uma cor de acento. Links só têm emoji + badge — sem imagem. Objetivo:
catálogo de personalização competitivo com o Linktree (fundos sólidos/degradê/textura/
imagem, degradê customizado, 7 estilos de botão, 8 pares de fonte, links com imagem em
4 apresentações, avatar/capa, cores granulares, temas prontos) mantendo as invariantes
do produto: acessibilidade AA automática, `prefers-reduced-motion`, zero dependências
novas, CSS puro com tokens.

## 2. Arquitetura (abordagem aprovada)

Evolução do motor atual **classes CSS + custom properties inline**:

- Cada item de catálogo (fundo, estilo de botão, fonte, forma de avatar…) vira uma
  classe (`bg-*`, `btn-*`, `font-*`, `avatar-*`) que remapeia tokens semânticos.
- Valores **livres** do dono (cores, paradas de degradê, URLs, véu) entram como
  custom properties inline no elemento raiz, montadas por `themeStyle()` em
  `src/utils/theme.ts` — generalização do `themeAccentStyle()` atual.
- Todos os campos novos de `PageTheme`/`LinkItem`/`LinkGroupData` são **opcionais**
  com default = comportamento atual. Página sem os campos renderiza idêntica a hoje;
  API real e preview do painel seguem funcionando sem tocar em nada
  (`adminPreviewMapper` repassa `page.theme` inteiro).

### Arquivos

| Arquivo | Papel |
|---|---|
| `src/styles/page-theme/backgrounds.css` | Classes de fundo (degradês prontos, texturas CSS, animados, imagem) |
| `src/styles/page-theme/buttons.css` | Estilos, hovers e tamanhos de botão |
| `src/styles/page-theme/link-media.css` | Apresentações de link com imagem + grade de grupo |
| `src/styles/page-theme/profile.css` | Formas de avatar, moldura, capa |
| `src/styles/page-theme/fonts.css` | 5 novos pares tipográficos (`.font-*`) |
| `src/utils/theme.ts` | `themeClassName()` estendido + `themeStyle()` (substitui `themeAccentStyle`) |
| `src/utils/contrast.ts` | Funções puras: luminância, razão WCAG, `readableTextColor()`, `ensureReadable()` |
| `src/utils/svgPatterns.ts` | Gera data-URIs SVG (papel, botânicos) com as cores do tema interpoladas |
| `src/data/themeCatalog.ts` | Dados do catálogo: degradês prontos, sugestões de sólidos, temas curados — o painel futuro importa daqui |
| `src/data/mocks/` | `mockCafeJardim` atualizado + 3 mocks novos |
| `src/pages/dev/ThemePlayground.tsx` | Playground `/dev/temas`, registrado só com `import.meta.env.DEV` |
| `docs/personalizacao-pagina.md` | Documento-guia para backend + painel (ver §12) |

`themes.css` e `tokens.css` recebem no máximo adições compatíveis (nenhum token nem
classe existente muda de valor). `admin.css`, componentes do painel, site de marketing
e backend não são tocados.

## 3. Modelo de dados (frontend `src/types/page.ts`)

```ts
export type ThemePreset = 'mata' | 'noite' | 'areia' | 'ipe';
export type ButtonShape = 'arredondado' | 'folha' | 'reto' | 'pilula';        // +pilula
export type FontPair =
  | 'organico' | 'classico' | 'moderno'                                        // atuais
  | 'editorial' | 'amigavel' | 'impacto' | 'tecnico' | 'elegante';             // novos
export type ButtonStyle =
  | 'cartao' | 'cheio' | 'contorno' | 'sombra-dura' | 'vidro' | 'flutuante' | 'degrade';
export type ButtonHover = 'elevar' | 'encher' | 'brilho' | 'pressionar';
export type ButtonSize = 'compacto' | 'medio' | 'confortavel';
export type AvatarShape = 'circulo' | 'quadrado' | 'folha';

export type BackgroundKind =
  | 'solido' | 'degrade' | 'degrade-custom' | 'textura' | 'botanico' | 'animado' | 'imagem';

export interface PageBackground {
  type: BackgroundKind;
  /** Cor base: o sólido em si; a base tingida de texturas/botânicos; o fallback sob imagem/animado. */
  cor?: string;
  /** Id de catálogo: degradê pronto, textura, botânico ou animado (ver §4). */
  estilo?: string;
  /** Degradê custom: 2 ou 3 cores hex. */
  cores?: string[];
  /** Degradê custom: ângulo em graus (0|45|90|135|180|225|270|315) ou 'radial'. */
  direcao?: number | 'radial';
  /** Fundo de imagem (http/https). */
  imagemUrl?: string;
  /** Opacidade do véu escuro sobre a imagem, 0–70 (%). Default 30. */
  veu?: number;
}

export interface PageCover {
  type: 'cor' | 'degrade' | 'imagem';
  cor?: string;
  cores?: string[];          // 2 cores, degradê 135°
  imagemUrl?: string;
}

export interface PageTheme {
  // ——— existentes, semântica inalterada ———
  preset: ThemePreset;
  accentColor: string;
  buttonShape: ButtonShape;
  fontPair: FontPair;
  showStem: boolean;
  livingTheme: boolean;
  // ——— novos, todos opcionais ———
  background?: PageBackground;   // ausente → cor do preset, como hoje
  buttonStyle?: ButtonStyle;     // default 'cartao'
  buttonHover?: ButtonHover;     // default 'elevar'
  buttonSize?: ButtonSize;       // default 'medio'
  accentColor2?: string;         // 2ª cor do estilo 'degrade' (default: accentColor 30% mais claro)
  cardColor?: string;            // fundo do cartão de link
  cardTextColor?: string;        // texto do cartão
  textColor?: string;            // texto da página (nome, bio)
  avatarShape?: AvatarShape;     // default 'circulo'
  avatarFrame?: boolean;         // moldura na cor de acento, default false
  cover?: PageCover;             // capa atrás do cabeçalho, default ausente
  namedTheme?: string;           // id do tema curado aplicado (rastreio p/ painel; renderer ignora)
}
```

```ts
export interface LinkItem {
  // … campos atuais …
  imageUrl?: string | null;
  /** Como o link se apresenta. Default 'padrao' (cartão atual). */
  appearance?: 'padrao' | 'miniatura' | 'post' | 'destaque';
}

export interface LinkGroupData {
  // … campos atuais …
  /** Default 'lista'. Grades ignoram appearance individual dos links. */
  layout?: 'lista' | 'grade-2' | 'grade-3';
}
```

## 4. Catálogo de fundos

### 4.1 Sólido (`type: 'solido'`)

Cor livre via color picker + **24 sugestões fixas** (aprovado: incluir cores comuns):

| Grupo | Hexes |
|---|---|
| Claros | `#ffffff` `#f1f4ec` `#f5f1e8` `#fbf0f4` `#ffe9ec` `#fdf3d8` `#e4f0e8` `#dceef7` `#ece5f9` `#fde8d7` |
| Vivos | `#e63946` `#f4a261` `#f3c862` `#2a9d8f` `#2bb673` `#457b9d` `#7b2cbf` `#d8517e` |
| Escuros | `#1f3327` `#111c15` `#0f1b33` `#2d1420` `#1a1a2e` `#101010` |

Texto da página calculado por `readableTextColor(cor)` (ver §9).

### 4.2 Degradês prontos (`type: 'degrade'`, 8 no `themeCatalog`)

| `estilo` | CSS |
|---|---|
| `ipe-ao-sol` | `linear-gradient(165deg, #ffe9a7, #e2557b)` |
| `mata-funda` | `linear-gradient(180deg, #14281e, #3e6b4f)` |
| `madrugada` | `linear-gradient(160deg, #0f1b33, #4a3b78)` |
| `cerrado` | `linear-gradient(150deg, #e8734a, #f3c862)` |
| `praia` | `linear-gradient(175deg, #a7d8d0, #f5efd9)` |
| `orquidea` | `linear-gradient(140deg, #5b2a86, #d64570)` |
| `ceu-limpo` | `linear-gradient(180deg, #7fc8f8, #f9f7f3)` |
| `brasa` | `linear-gradient(160deg, #1c0f0f, #8c2f39)` |

Cada entrada do catálogo declara também sua cor de texto (`tinta` clara ou escura),
pré-verificada AA contra as duas pontas do degradê.

### 4.3 Degradê customizado (`type: 'degrade-custom'`)

2 ou 3 cores + direção (8 ângulos ou `radial`; radial = `radial-gradient(circle at 50% 20%, …)`).
Montado por `themeStyle()` em uma custom property (`--page-bg`). Texto calculado
contra a **média** das cores e validado contra cada parada; se alguma parada reprovar
AA para o texto escolhido, aplica-se um véu de reforço de 18% (escuro sob texto claro,
claro sob texto escuro) — mesma mecânica do véu de imagem.

### 4.4 Texturas procedurais (`type: 'textura'`, 5)

Padrão sobre a cor base `cor`; a "tinta" do padrão é `readableTextColor(cor)` aplicada
em opacidade baixa — tinge com qualquer cor.

| `estilo` | Técnica | Opacidade da tinta |
|---|---|---|
| `pontinhos` | `radial-gradient` 1.3px, célula 14px | 0.22 |
| `grade` | 2 `linear-gradient` 1px, célula 22px | 0.12 |
| `listras` | `repeating-linear-gradient(-45deg)`, faixas de 12px alternando `cor` e `cor` misturada 8% com a tinta | — |
| `ondas` | `radial-gradient` recortado repetido (90×60px) | 0.07 |
| `papel` | SVG `feTurbulence` data-URI via `svgPatterns.ts` | 0.06 |

### 4.5 Padrões botânicos (`type: 'botanico'`, 3 — assinatura da marca)

SVG data-URIs gerados por `svgPatterns.ts` com cores interpoladas
(traço/preenchimento = tinta legível sobre `cor`; pontos-flor = `accentColor`):

- `folhas` — folhas-amêndoa espalhadas e rotacionadas (o shape do galho v5), opacidade 0.30
- `raminhos` — caules finos curvos + flores-ponto, opacidade 0.20/0.35
- `flores` — constelação de flores-ponto (círculo maior + 2 satélites), opacidade 0.30

### 4.6 Fundos animados (`type: 'animado'`, 2)

- `aurora` — sobre a cor base escura, duas manchas radiais borradas (`blur(28px)`) nas
  cores `accentColor` e `--color-secondary` derivando em loops de 9s/11s (transform
  apenas — sem repaint de layout).
- `respira` — o degradê do dono (prontas ou custom; se `cores` ausente usa
  `ipe-ao-sol`) com `background-size: 260%` e `background-position` animada em 12s.

Com `prefers-reduced-motion: reduce`, ambos congelam no estado inicial (regra global
de `tokens.css` já zera durações; as manchas da aurora ficam visíveis e estáticas).

### 4.7 Imagem do usuário (`type: 'imagem'`)

`imagemUrl` (http/https apenas) numa camada própria `.ramo-bg-media` (`position: fixed`
cobrindo a viewport, `background: center/cover`, `z-index` abaixo do conteúdo) com véu
escuro `rgba(10,14,12, veu/100)` por cima (default `veu: 30`), texto sempre claro.
`cor` (default `#1a1a1a`) fica por baixo — se a imagem falhar, a página degrada para
sólido escuro sem quebrar. O véu reaproveita o elemento `.ramo-bg-veil` existente?
**Não** — o véu do Tema Vivo continua separado; o fundo ganha camada própria
(`.ramo-bg-media`) para os dois conviverem.

## 5. Catálogo de botões

Duas dimensões independentes (forma × estilo) + hover + tamanho. Qualquer combinação
é válida.

### 5.1 Formas (`buttonShape`)

`arredondado` 14px · `pilula` 999px · `reto` 4px · `folha` 18px 4px 18px 4px (atuais + pílula).

### 5.2 Estilos (`buttonStyle`, classes `btn-*`)

| Estilo | Aparência |
|---|---|
| `cartao` | Atual: `--color-bg-elevated` + borda 1px `--color-border` (default) |
| `cheio` | Fundo `accentColor`, texto `--color-accent-contrast`, sem borda |
| `contorno` | Transparente, borda 1.8px na tinta do fundo; hover inverte (fundo tinta, texto fundo) |
| `sombra-dura` | Fundo do cartão, borda 1.8px na tinta, `box-shadow: 4px 4px 0` na cor de acento |
| `vidro` | `rgba(255,255,255,.22)` + borda `rgba(255,255,255,.45)` + `backdrop-filter: blur(10px)`; texto = tinta legível do fundo (sobre fundos escuros/fotos fica claro com `text-shadow` leve; sobre fundos claros fica escuro). Fallback sem suporte a `backdrop-filter`: `rgba(255,255,255,.38)` |
| `flutuante` | Sem borda, `box-shadow: 0 6px 18px` da tinta a 16% |
| `degrade` | `linear-gradient(120deg, accentColor, accentColor2)`, texto branco (validado AA; se reprovar nas duas pontas, escurece as cores em mistura progressiva) |

### 5.3 Hover/toque (`buttonHover`, classes `hover-*`)

| Hover | Efeito |
|---|---|
| `elevar` | `translateY(-2px)` + sombra sobe (default, padrão atual) |
| `encher` | Pseudo-elemento na cor de acento varre `scaleX(0→1)` da esquerda; texto muda para o contraste do acento |
| `brilho` | Reflexo diagonal atravessa o botão em 500ms |
| `pressionar` | `translate(2px,2px)` + sombra dura encolhe para 2px (par natural do `sombra-dura`) |

Todos os hovers têm equivalente `:active` para toque e desligam com reduced-motion
(ficam só as mudanças instantâneas de cor).

### 5.4 Tamanho (`buttonSize`, classes `size-*`)

`compacto` padding 12px/fonte 0.9rem · `medio` 16px/1rem (default) · `confortavel` 20px/1.0625rem.

## 6. Tipografia (8 pares, Google Fonts `display=swap`)

| `fontPair` | Display | Corpo |
|---|---|---|
| `organico` (atual) | Bricolage Grotesque | Instrument Sans |
| `classico` (atual) | Fraunces | Inter |
| `moderno` (atual) | Space Grotesk | Instrument Sans |
| `editorial` | Playfair Display 600 | Lora 400 |
| `amigavel` | Baloo 2 600 | Nunito 400/600 |
| `impacto` | Archivo Black (nome em caixa alta) | Archivo 400/600 |
| `tecnico` | Space Mono 700 | IBM Plex Sans 400 |
| `elegante` | Cormorant Garamond 600 | Jost 400 |

As famílias novas entram no link Google Fonts existente do `index.html`, só nos pesos
listados. (Archivo Black/Archivo já são carregadas pelo marketing.)

## 7. Links com imagem

`imageUrl` por link (http/https) + `appearance` por link; `layout` por grupo.

| Apresentação | Comportamento |
|---|---|
| `padrao` | Cartão atual (emoji + título + badge). Default; também o fallback quando `imageUrl` falha (`onerror` esconde a mídia e restaura o layout) |
| `miniatura` | Thumbnail 44×44px raio 10px à esquerda do título (substitui o emoji se ambos existirem); cartão mantém a altura compacta |
| `post` | Imagem 16:9 `object-fit: cover` no topo, título + badge embaixo; o cartão inteiro é o link |
| `destaque` | Cartão de 92px de altura com a imagem cobrindo tudo, `linear-gradient(180deg, transparent 30%, rgba(0,0,0,.62))` e título branco 700 sobreposto na base |
| Grupo `grade-2`/`grade-3` | Grupo vira grade de células quadradas (`aspect-ratio: 1`, gap 8px) com a imagem cobrindo e o título sobre a base com `text-shadow`; hover dá `scale(1.06)` na imagem. Links sem imagem na grade mostram célula na cor do cartão com emoji + título centralizados |

**Caule**: grupos em `grade-*` ficam fora do caule — `LinksColumn` só mede/conecta
cartões de grupos em `lista` (qualquer `appearance`). Cartões `post`/`destaque`
conectam pelo centro da borda esquerda como os demais.

Sem imagem nenhuma na página, tudo se comporta como hoje.

## 8. Perfil: avatar e capa

- `avatarShape`: `circulo` (999px, atual) · `quadrado` (raio 20px) · `folha`
  (raio `36% 10% 36% 10%` — eco da forma-folha dos botões).
- `avatarFrame: true`: anel de 3px na cor de acento afastado 3px (`box-shadow` dupla).
- `cover`: faixa de 120px atrás do cabeçalho (cor sólida, degradê 135° de 2 cores, ou
  imagem com véu fixo de 25%). O avatar sobrepõe a borda inferior da capa (metade
  dentro, metade fora). Sem `cover`, cabeçalho como hoje.

## 9. Cores granulares e contraste automático

`src/utils/contrast.ts` (funções puras, sem dependências):

- `luminance(hex)`, `contrastRatio(a, b)` — fórmulas WCAG 2.x.
- `readableTextColor(bg)` → tinta escura `#1f2a22` ou clara `#f4f6f1`, a que tiver
  razão maior (sempre ≥ 4.5:1 contra qualquer cor, pois uma das duas passa).
- `ensureReadable(fg, bg, min = 4.5)` → se `contrastRatio < min`, mistura `fg`
  progressivamente (passos de 10%) com preto ou branco (o que aumentar a razão) até
  passar; devolve a cor corrigida.

Aplicação em `themeStyle()` (nunca em CSS):

- Fundo livre sem `textColor` → texto = `readableTextColor`.
- `textColor`/`cardTextColor` definidos pelo dono → passam por `ensureReadable` contra
  o fundo correspondente. A cor do dono é respeitada quando legível e corrigida
  minimamente quando não.
- `cardColor` sem `cardTextColor` → texto do cartão = `readableTextColor(cardColor)`.
- Estilo `degrade` de botão e degradê custom de fundo: validação contra cada parada
  (§4.3, §5.2).
- Imagem: véu obrigatório + texto claro (o véu escurece o pior caso).

## 10. Temas prontos curados (10, em `themeCatalog.ts`)

Cada tema é um `Partial<PageTheme>` completo aplicado de uma vez (`namedTheme` guarda o id).

| Id | background | buttonStyle/Shape/Hover | fontPair | accentColor (e extras) |
|---|---|---|---|---|
| `jardim` | preset `mata` (sem `background`) | cartao / arredondado / elevar | organico | `#d8517e` — o default atual |
| `serrado` | degrade `cerrado` | sombra-dura / reto / pressionar | impacto | `#1f3327`, cardColor `#fdfbf3` |
| `vitrine` | degrade `ipe-ao-sol` | vidro / pilula / elevar | moderno | `#e2557b` |
| `neon-tropical` | solido `#101010` | degrade / pilula / brilho | moderno | `#2bb673`, accentColor2 `#d8517e` |
| `papelaria` | textura `papel` cor `#f3f0e1` | sombra-dura / folha / pressionar | organico | `#d8517e`, cardColor `#ffffff` |
| `madrugada` | degrade `madrugada` | vidro / arredondado / elevar | editorial | `#c9b8f0` |
| `picnic` | textura `listras` cor `#fdf3d8` | flutuante / arredondado / elevar | amigavel | `#e8734a` |
| `orquidea` | degrade `orquidea` | contorno / pilula / encher | elegante | `#ffd9e8` |
| `caderno` | textura `grade` cor `#eef4fb` | contorno / reto / encher | tecnico | `#0f1b33` |
| `mata-alta` | botanico `raminhos` cor `#1f3327` | cheio / folha / brilho | organico | `#d8517e` |

## 11. Demonstração: mocks + playground

- **`mockCafeJardim`** ganha toques moderados: um link `miniatura` e um `post`
  (imagens Unsplash), mantendo o tema atual — é a régua de "página clássica".
- **3 mocks novos** (`src/data/mocks/`), resolvidos por slug no modo demo (API fora
  do ar → `/:slug` cai no mock correspondente; slug desconhecido → 404 como hoje):
  - `solar` — banda: tema `neon-tropical`, grupo `grade-3` de shows/clipes, capa degradê.
  - `doceamanha` — confeitaria: tema `vitrine`, um `destaque`, miniaturas, capa imagem.
  - `atelie` — estúdio de design: tema `caderno`, contorno, `post`, avatar quadrado.
- **Playground `/dev/temas`**: rota registrada apenas quando `import.meta.env.DEV`;
  coluna de controles (selects, color pickers, sliders) manipulando um `PageTheme`
  em estado local + `PageRenderer` ao vivo ao lado, partindo do mock `cafejardim`.
  Inclui atalho para aplicar cada tema curado e cada mock. Nada dele entra no bundle
  de produção (import dinâmico dentro do guard `DEV`).

## 12. Documento-guia `docs/personalizacao-pagina.md`

Entregável em Markdown, em português, com:

1. Visão geral do modelo (§3) — tabela campo → tipo → default → descrição.
2. Ids de catálogo congelados (degradês, texturas, botânicos, animados, temas) — o
   backend valida contra estas listas.
3. Proposta de contrato JSON (extensão de `GET /public/pages/{slug}` e dos endpoints
   do painel) com exemplo completo.
4. Esboço de migração de banco (colunas novas em `page_theme`/`links`/`link_groups`
   ou coluna JSONB — recomendação e trade-offs).
5. Mapa campo → controle do painel (seção Aparência), incluindo o fluxo "aplicar tema
   curado e depois ajustar".
6. Regras de validação: hex `#rrggbb`, arrays de 2–3 cores, enums fechados, URLs
   http/https com a **mesma sanitização dupla** já usada para links (Bean Validation +
   serviço), `veu` 0–70.
7. Notas de segurança/LGPD: `imageUrl`/`imagemUrl` são conteúdo do usuário —
   recomendações de proxy de imagem/CSP (`img-src`) para a fase do backend; nenhum
   dado novo de visitante é coletado.

## 13. Acessibilidade e movimento

- Contraste AA automático em todo fundo/cartão/botão (§9); catálogo pré-verificado.
- `prefers-reduced-motion`: aurora/respira congelam, hovers viram mudanças
  instantâneas de cor, zoom da grade desliga — via regra global existente +
  `animation: none` explícito onde houver loop infinito.
- Grade de grupo: cada célula é um link com nome acessível (título do link); imagens
  de mídia são decorativas (`alt=""`) porque o título está sempre presente como texto.
- Foco visível: `--color-focus-ring` recalculado para a tinta legível do fundo quando
  o dono usa fundo livre.
- HTML semântico preservado; nenhuma interação nova depende só de hover.

## 14. Critérios de sucesso

1. `npm run build` e `npm run lint` passam.
2. **Regressão zero**: página com tema sem campos novos (API real, mock atual e
   preview do painel) renderiza pixel-idêntica a hoje.
3. Todos os itens de catálogo (24 sólidos sugeridos, 8 degradês, 5 texturas, 3
   botânicos, 2 animados, imagem, 7 estilos × 4 formas × 4 hovers × 3 tamanhos de
   botão, 8 fontes, 3 avatares, capa, 10 temas curados) são acionáveis no playground
   e renderizam corretamente.
4. As 4 apresentações de link com imagem + grades 2/3 funcionam nos mocks; imagem
   quebrada degrada para `padrao` sem quebrar layout; caule ignora grupos em grade e
   segue conectando os cartões em lista.
5. Contraste AA verificado nos 10 temas curados e nos 3 mocks novos (texto da página,
   texto do cartão, texto do botão).
6. `prefers-reduced-motion` deixa aurora/respira/hovers estáticos.
7. `/dev/temas` existe em dev e **não** existe no bundle de produção.
8. `docs/personalizacao-pagina.md` cobre os 7 pontos do §12.
