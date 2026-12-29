# Spec — Redesign dos desenhos do site de marketing + exemplos por template

**Data:** 2026-07-10
**Status:** aprovada (protótipo interativo aprovado pelo dono do produto)
**Protótipo de referência:** https://claude.ai/code/artifact/3d504f6a-b23c-4f4c-9c21-febf28b0320e

## Objetivo

Os desenhos que acompanham os blocos do site de marketing hoje falham em sentido e
execução: celular de retângulos vazios no "Como funciona", relógio minúsculo, barras
de métricas verde-sobre-verde quase invisíveis, flor solta no PIX, hero com o lado
direito vazio e a vitrine de exemplos mostrando o MESMO Café Jardim com legendas de
bar/barbearia/criadora. Esta spec redesenha cada desenho como uma micro-história
animada (GSAP) que explica o recurso sem depender do texto, e torna os exemplos
coerentes: cada template padrão (Mata, Noite, Areia, Ipê) vira um exemplo próprio.

## Decisões de produto (aprovadas)

1. **O caule gigante da home (`RamoScroll`) não muda.** As cenas são desenhadas como
   se ele não existisse — nenhum ajuste de cor, espessura ou traçado.
2. **Hero ganha um celular animado** à direita do texto: uma página Ramo se montando
   em loop. Os blobs atuais viram apoio atrás do celular (menores).
3. **Cada template padrão vira um exemplo com conteúdo próprio** (4 mocks: Café
   Jardim/Mata já existe + 3 novos). Nada de conteúdo repetido com legenda trocada.
4. **Bloco de exemplos da home vira carrossel infinito** girando sozinho, com pausa
   no hover/focus. Em `/exemplos`, a grade com filtros continua, com os 4 templates.
5. A copy aprovada na revisão de conteúdo (spec 2026-07-10-conteudo-marketing-design)
   **não muda** — exceto legendas dos exemplos, que passam a ser coerentes.

## Restrições globais

- Identidade **Ipê Cartaz** (`--mkt-*`) preservada: paleta, tipografia, selos, sombras duras.
- Tudo em **pt-BR**; commits com prefixo convencional.
- Toda cena decorativa leva `aria-hidden="true"`; nenhum texto essencial vive só dentro de cena.
- `prefers-reduced-motion: reduce` → cena pula para o **estado final** e não anima (comportamento atual mantido).
- Nova dependência: `gsap` (^3.13). Carregada por **`import()` dinâmico** dentro do
  hook (só quem visita o site de marketing baixa; a página pública `/:slug` não paga o custo).
- `PageRenderer` continua único e intocado; os mockups continuam renderizando a página real.
- Não mudam: `RamoScroll`, `MarqueeFaixa`, galho do rodapé/CTA, temas/tokens, backend.

## Arquitetura

### Hook `useGsapCena` (novo — `frontend/src/hooks/useGsapCena.ts`)

Centraliza o padrão de todas as cenas:

```ts
function useGsapCena<T extends HTMLElement>(
  build: (root: T, gsap: GSAP) => gsap.core.Timeline,
): React.RefObject<T | null>
```

- Monta: `import('gsap')` + `import('gsap/ScrollTrigger')` dinâmicos; registra o plugin.
- Chama `build` dentro de `gsap.context(...)` (cleanup automático no unmount).
- Cria um `ScrollTrigger` no elemento raiz: `onEnter/onEnterBack → play`,
  `onLeave/onLeaveBack → pause` (cenas em loop não gastam CPU fora da viewport).
- `prefers-reduced-motion: reduce` → `tl.progress(1).pause()` e nenhum trigger.
- StrictMode-safe (o context revert cobre o double-effect).

### Componentes

| Arquivo | Ação | Conteúdo |
| --- | --- | --- |
| `components/marketing/CenaHeroFone.tsx` + `.css` | **novo** | celular do hero em loop |
| `components/marketing/CartazCenas.tsx` + `.css` | **reescrito** | 4 cenas GSAP (mesmos exports: `CenaPix`, `CenaAbertoAgora`, `CenaGuardiao`, `CenaMetricas`; mesma API do `<Cartaz>`) |
| `components/marketing/CenaMontagem.tsx` + `.css` | **reescrito** | cena sincronizada dos 3 passos |
| `components/marketing/CarrosselTemplates.tsx` + `.css` | **novo** | carrossel infinito da home |
| `components/marketing/PhoneMockup.tsx` | **alterado** | ganha prop `data?: PublicPageData` (default `mockCafeJardim`); `preset` continua opcional e, se passado, sobrescreve o do `data`; segue forçando `accentColor: ''` e `livingTheme: false` |
| `components/marketing/ShowreelVideo.tsx` | **removido** | o carrossel assume o papel; era placeholder desligado (`SHOWREEL_DISPONIVEL = false`) |
| `data/mockTemplates.ts` | **novo** | `mockBarAurora`, `mockBarbeariaVila`, `mockAnaCria` (tipados `PublicPageData`) |
| `pages/marketing/HomePage.tsx` | **alterado** | hero em 2 colunas + Vitrine com carrossel |
| `pages/marketing/ExamplesPage.tsx` | **alterado** | grade com os 4 templates e legendas coerentes |
| `styles/marketing.css` | **alterado** | grid do hero, estilos do carrossel/vitrine |

O quadro de celular estilizado (moldura, notch, tela) é compartilhado entre
`CenaHeroFone` e `CenaMontagem` via classes CSS comuns (`.mkt-fone*`), definidas uma
única vez. Esse quadro é ilustrativo (NÃO usa `PageRenderer`); só os mockups de
template usam a página real — regra atual mantida.

## As cenas (comportamento aprovado no protótipo)

Todas em loop com `repeatDelay` generoso (≥ 1.5s), pausadas fora da viewport.
Beats exatos conforme o protótipo:

**01 · Hero (`CenaHeroFone`, home)** — avatar pop (back.out) → nome/bio surgem →
badge "● aberto agora" vira (rotateX) → caule desenha de cima a baixo
(stroke-dashoffset) → 3 cartões de link brotam em stagger (💬 WhatsApp, 📋 Cardápio,
⚡ PIX) → "dedo" (círculo ipê translúcido) toca o cartão PIX, cartão pressiona,
toast "Chave PIX copiada ✓" sobe → pausa → recomeça. Folhas ✿ brotam ao redor do
celular na primeira entrada. No mobile (`≤ 900px`) a cena não aparece (hero volta a
1 coluna) para não empurrar o campo de garantir link.

**02 · Como funciona (`CenaMontagem`, home)** — três capítulos sincronizados com a
lista de passos (o `<li>` do capítulo corrente ganha classe `.ativo` — borda flor):
(1) pílula de navegador digita `ramo.bio/cafejardim` com caret piscando e selo
"✓ seu" pipoca; (2) avatar, nome, badge e 3 cartões brotam; (3) cartão estilo
Instagram sobe da base com @cafejardim e o link `ramo.bio/cafejardim` na bio, dedo
toca o link (fundo do link acende ipê) → pausa → cartão desce e o ciclo reinicia.
A copy dos 3 passos (aprovada) não muda.

**03 · PIX (`CenaPix`, home + /recursos)** — dedo entra → botão "Copiar chave PIX"
pressiona → toast "Chave copiada ✓" → painel QR **vira em cena** (rotateY 90→0;
QR estilizado em SVG, legenda mono "aponte a câmera") → flor ✿ pipoca como clímax →
pausa → toast/QR/flor saem e recomeça.

**04 · Aberto agora (`CenaAbertoAgora`, home + /recursos)** — céu com arco
pontilhado + horizonte: sol percorre o arco (07:00 → 12:00, hora em texto mono) →
badge vira de "○ fechado" para "● aberto agora" (flor) → o cartão "🍽 Cardápio do
almoço" **sobe para o topo da fila** (troca de posição por transform, com pin ✿) →
sol se põe e a lua surge (22:00) → badge volta a "fechado", cardápio desce → loop
(o ciclo do dia é a história). Os 3 cartões têm rótulo real (WhatsApp, Como chegar,
Cardápio) — nada de barras vazias. O deslocamento das linhas é **medido no DOM**
(offsetTop), não hardcoded.

**05 · Guardião (`CenaGuardiao`, home + /recursos)** — escudo SVG flor com folha
desenhada no canto da lista → feixe varre a lista (1ª passada: tudo `200 ✓`) →
2ª passada: `promo-antiga.com` vira `404 ✕` (cor ipê-profundo, cartão inclina),
folha do escudo vira "!" e o escudo pulsa, toast "⚠ promo-antiga.com saiu do ar —
avisamos você, e só você" → **resolução**: status volta a `200 ✓`, toast vira
"✓ Link trocado no painel — tudo verde de novo" → loop. A história fecha na solução.

**06 · Métricas (`CenaMetricas`, home + /recursos)** — painel **claro** (papel) com
sombra dura sobre o cartaz mata: cabeçalho "Últimos 7 dias" + contadores subindo
("1.284 visitas · 435 cliques", snap inteiro, milhar com ponto) → 7 barras crescem
em stagger com dia da semana embaixo (S T Q Q S S D; pico de sábado em ipê) →
tooltip "sábado · 90 cliques" pipoca sobre o pico → selo "LGPD de fábrica ✿"
**carimba** no canto inferior direito do painel (scale 2.4→1 com leve rotação),
fora do gráfico → rodapé fixo no painel: "🍪 ~~cookies~~ · nada de banner de
consentimento — o IP nunca é guardado".

## Exemplos por template

### Mocks novos (`frontend/src/data/mockTemplates.ts`)

Três `PublicPageData` completos, mesma forma do `mockCafeJardim`, com
`accentColor: ''` (o acento do preset prevalece) e conteúdo enxuto (o grupo
principal + 1 grupo dobrável) para caber na tela do mockup:

- **`mockBarAurora`** — slug `baraurora`, preset `noite`. "Bar Aurora", bio
  "Coquetéis autorais e vinil até tarde, no coração do centro.". Aberto agora:
  "Aberto · fecha à 1h". PIX habilitado (chave aleatória). Links: 🍸 Drinques da
  casa (destaque), 🎶 Programação da semana, Reservar mesa; grupo dobrável
  "Para eventos": Orçamento de festas, Espaço para shows.
- **`mockBarbeariaVila`** — slug `barbeariavila`, preset `areia`. "Barbearia Vila",
  bio "Corte na régua, barba quente e cadeira marcada — desde 2015.". Aberto agora:
  "Aberto · fecha às 19h". vCard habilitado. Links: 📅 Agendar horário (destaque),
  Tabela de preços, 📍 Como chegar; grupo dobrável "Cuidados": Produtos que usamos,
  Dicas de barba.
- **`mockAnaCria`** — slug `anacria`, preset `ipe`. "Ana Cria", bio "Vídeos sobre
  criar, empreender e viver de internet no Brasil.". Aberto agora desabilitado.
  PIX habilitado ("apoie o canal"). Links: ▶ Canal no YouTube (destaque, badge
  "novo"), 🛍 Lojinha, ✉ Newsletter; grupo dobrável "Parcerias": Mídia kit,
  Contato comercial.

Campos exatos (fontPair, social etc.) seguem valores válidos dos tipos em
`types/page.ts`, variados entre os mocks para mostrar amplitude.

### Carrossel da home (`CarrosselTemplates`)

- Substitui, dentro da `Vitrine`, o `ShowreelVideo` e o trilho estático atual.
- Trilho com os 4 `PhoneMockup` (dados: Café Jardim, Bar Aurora, Barbearia Vila,
  Ana Cria) **duplicados** (8 cards; o segundo conjunto com `aria-hidden="true"`)
  rolando via animação CSS `transform: translateX(-50% ...)` linear infinita
  (~36s), sem GSAP.
- Máscara de esmaecimento nas bordas (mask-image linear).
- Pausa em `:hover` e em `:focus-within` (`animation-play-state: paused`).
- `prefers-reduced-motion: reduce` → sem animação e sem máscara; vira trilho com
  rolagem horizontal manual (comportamento do trilho atual).
- Legendas curtas sob cada card: "Tema Mata · pro café do bairro",
  "Tema Noite · pra quem abre tarde", "Tema Areia · pra agenda cheia",
  "Tema Ipê · pra quem cria".
- Os links "Ver todos os exemplos" e "visite ramo.bio/cafejardim" continuam.

### `/exemplos`

- `TEMAS` passa a carregar o mock de cada template; filtros continuam
  (Todos/Mata/Noite/Areia/Ipê).
- Legendas coerentes: "Café Jardim · Tema Mata — cardápio, PIX e balcão",
  "Bar Aurora · Tema Noite — programação e reservas", "Barbearia Vila · Tema
  Areia — agenda e contato num toque", "Ana Cria · Tema Ipê — canais, loja e
  parcerias".
- Lead da página ajustado para refletir que são quatro exemplos diferentes (a
  frase atual "O mesmo café em quatro climas" morre); botão da demo real
  continua.

## Critérios de aceite

1. `npm run build`, `npm test` e `npm run lint` passam (warnings pré-existentes tolerados).
2. Home: hero mostra o celular animado no desktop e volta a 1 coluna ≤ 900px sem
   deslocar o campo de claim; as 4 cenas dos cartazes e a do "Como funciona" animam
   ao entrar na viewport, pausam fora dela e repetem em loop.
3. `/recursos` usa as mesmas cenas novas sem regressão de layout.
4. Carrossel da home gira sozinho, pausa no hover/focus e não estoura scroll
   horizontal da página; com reduced-motion vira trilho estático rolável.
5. `/exemplos` mostra 4 páginas diferentes (conteúdo e tema), filtros funcionam.
6. Com `prefers-reduced-motion: reduce`, toda cena aparece no estado final, sem animação.
7. Nenhuma string antiga incoerente sobra (`git grep` por "Bar · tema Noite",
   "Barbearia · tema Areia", "Criadora · tema Ipê", "O mesmo café" em `frontend/src`).
8. A página pública `/:slug` não baixa o GSAP (import dinâmico só disparado pelas cenas).
