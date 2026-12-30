# Ramo — linha que se desenha no scroll da home

Data: 2026-07-09 · Escopo: página raiz `/` (`HomePage`) do frontend de marketing.

## Objetivo

Adicionar à `/` uma **linha-ramo**: um traço verde único, encorpado, que percorre a
página inteira (não só a viewport) serpenteando esquerda↔direita em curvas suaves e
orgânicas, e que **se desenha conforme o usuário rola**. A ponta do traço fica travada
numa altura fixa da tela; ao subir, o traço **recolhe** (segue o scroll 1:1). Pequenas
folhas brotam do caule quando a ponta passa por elas. A linha fica **acima** dos fundos
coloridos e decorações (blobs), e **abaixo** de textos e imagens. A rolagem da home é
suavizada (Lenis) para a animação ficar fluida.

Validado com o usuário por protótipo interativo (4 iterações). Os parâmetros abaixo são
os aprovados.

## Parâmetros visuais (aprovados — travados)

| Parâmetro | Valor |
|---|---|
| Cor do caule | `#3f8a4d` (verde-mata vivo) |
| Cor da folha | caule clareado ~18% (derivado em runtime) |
| Espessura do caule | **170px**, uniforme (sem afilamento) |
| Curvatura (amplitude lateral) | **0.85** |
| Ponta travada em | **70%** da altura da viewport |
| Apagar ao subir | **sim** (scrub 1:1 com o scroll) |
| Ponta com brilho | não |
| Contorno/halo de legibilidade | não |
| Semente do traçado | fixa (estável entre reloads) |

Observação de contraste: verde `#3f8a4d` sobre a seção `--mata` (`#1e3226`) tem contraste
baixo mas visível; foi aceito pelo usuário (sem halo). O traço é decorativo (`aria-hidden`),
então não há requisito WCAG sobre ele; textos e imagens ficam por cima e mantêm seus
próprios contrastes.

## Arquitetura de componentes

Tudo novo vive em `src/components/marketing/`, sem tocar no `RamoGalho` existente.

1. **`RamoScroll.tsx` + `RamoScroll.css`** — a camada visual.
   - Renderiza uma `<svg>` sobreposta, `aria-hidden`, `pointer-events:none`.
   - Recebe `containerRef` (ref para o wrapper `.home-ramo`) para medir largura/altura e
     observar mudanças de tamanho.
   - Toda a lógica de geração de path, tabela `y→comprimento`, folhagem e o rAF de desenho
     ficam aqui, em módulo isolado. Não depende do Lenis: lê `window.scrollY` a cada frame,
     então degrada bem se o Lenis estiver desligado (reduced-motion) ou ausente.

2. **`useLenis.ts`** (hook em `src/hooks/`) — inicializa o Lenis no `window` no mount e o
   destrói no unmount; roda o rAF do Lenis. Se `prefers-reduced-motion: reduce`, **não**
   inicializa (scroll nativo). Usado só pela `HomePage`.

3. **`HomePage.tsx`** — envolve o conteúdo retornado em
   `<div className="home-ramo" ref={containerRef}>`, renderiza `<RamoScroll containerRef={…} />`
   como primeiro filho, e chama `useLenis()`.

Separação de responsabilidades: `useLenis` cuida do *feel* de rolagem; `RamoScroll` cuida do
*desenho*; ambos são independentes e testáveis isoladamente. `RamoScroll` não sabe da
existência do Lenis.

## Estratégia de camadas (o "por baixo das letras, por cima do fundo")

Wrapper `.home-ramo { position: relative; }` — **sem `z-index`** (não deve criar stacking
context próprio; a resolução acontece no contexto raiz, igual ao protótipo validado).

Ordem de pintura desejada, de baixo para cima:

1. Fundos das seções-cartaz (`--papel/--flor/--rosa/--mata`) e blobs decorativos.
2. **`RamoScroll`** — `position:absolute; inset:0; z-index:1; pointer-events:none`, cobrindo
   a altura inteira de `.home-ramo`.
3. Conteúdo das seções (`.mkt-container` / `__inner` / grids): `position:relative; z-index:2`.

Por que funciona (confirmado no audit de `marketing.css`):
- `.mkt-hero` e `.mkt-cartaz` são `position: relative` **sem** `z-index` → não criam stacking
  context; `overflow:hidden` também não cria. Logo, um descendente com `z-index:2` compete no
  contexto raiz e pinta **acima** da svg `z-index:1`, enquanto o fundo da própria seção
  (grupo posicionado com z-auto) pinta **abaixo** da svg.
- `.mkt-hero__inner` (z-index:2) e `.mkt-cta-final__inner` (z-index:2) **já** seguem o padrão.
- Header é `sticky z-index:40` num contexto ancestral → permanece por cima da linha.

Ajustes necessários no CSS (escopados por `.home-ramo` para não vazar para header/footer/outras
páginas de marketing):
- Elevar os containers de conteúdo que ainda não têm `z-index`:
  `.home-ramo .mkt-cartaz .mkt-container`, e as seções sem `.mkt-container` explícito
  (Marquee, Vitrine, Depoimentos, Planos-teaser, CenaMontagem) recebem
  `position: relative; z-index: 2` no seu container interno.
- Blobs (`.mkt-blob`) permanecem no fundo (z-auto/0), abaixo da svg.
- Auditar em implementação, caso a caso, cada seção da `HomePage` para garantir que nenhum
  wrapper intermediário crie stacking context indesejado (`transform`, `filter`, `opacity<1`,
  `position+z-index`). Os `transform: rotate` encontrados são em elementos-conteúdo (selos,
  cards de depoimento) que já ficam acima da linha — sem problema.

## Geração do traçado

- Path serpenteante gerado por JS proporcional à **altura real** de `.home-ramo`:
  waypoints alternando entre ~12% e ~88% da largura (escala pela curvatura 0.85), com jitter
  determinístico (semente fixa) para o ar orgânico; suavizados por Catmull-Rom → Bézier cúbica.
- `<svg>` dimensionada em pixels do documento (viewBox `0 0 W H`, `preserveAspectRatio="none"`,
  `width=W height=H`) para que `stroke-width` em px seja fiel.
- Tabela `y→comprimento`: amostrar o path (~280 pontos) via `getPointAtLength`, com `y` forçado
  monotônico, para busca binária rápida do comprimento correspondente a um `y` do documento.
- Recalcular tudo (path, tabela, folhagem) num `ResizeObserver` sobre `.home-ramo` (a altura
  muda com fonte carregada, responsivo, conteúdo). Debounce leve para não recomputar em excesso.

## Loop de desenho

- `RamoScroll` roda um `requestAnimationFrame` contínuo (enquanto montado).
- A cada frame: `drawnY = window.scrollY + innerHeight*0.70 − containerTop`;
  `comprimentoAlvo = lenAtY(drawnY)`; suavização leve (lerp ~0.28) para estabilidade;
  `stroke-dashoffset = len − comprimento`.
- **Apagar ao subir**: o comprimento mostrado segue o alvo nos dois sentidos (sem `max()`
  acumulado) — recolhe ao subir.
- Sem brilho na ponta e sem halo (desligados).
- `prefers-reduced-motion`: desenhar a linha **inteira e estática** (comprimento = total),
  folhas totalmente abertas, sem rAF de scroll (mesmo padrão do `RamoGalho`).

## Folhagem

- Reaproveitar o formato de folha do `RamoGalho` (o `d` de `#mkt-galho-folha`).
- Folhas posicionadas ao longo do path a cada ~(`largura*4 + 150`)px de comprimento de arco,
  alternando lados, orientadas pela tangente local (+ inclinação lateral), tamanho proporcional
  à espessura do caule, com fator aleatório determinístico (semente).
- Cada folha **brota** (escala 0→1 com `smoothstep`, leve overshoot opcional) quando a ponta
  passa por ela; recolhe junto no "apagar ao subir".
- Cor: caule clareado ~18% para dar profundidade. Ficam logo abaixo do traço principal na
  ordem de pintura (brotam de dentro do caule).

## Dependência nova

- `lenis` (~3kb, sem dependências). `npm i lenis` em `frontend/`.
- Inicializado **apenas** na `HomePage` (liga no mount, desliga no unmount). Outras páginas de
  marketing seguem com scroll nativo (decisão do usuário).

## Arquivos

Criar:
- `frontend/src/components/marketing/RamoScroll.tsx`
- `frontend/src/components/marketing/RamoScroll.css`
- `frontend/src/hooks/useLenis.ts`

Alterar:
- `frontend/src/pages/marketing/HomePage.tsx` — wrapper `.home-ramo`, `RamoScroll`, `useLenis()`.
- `frontend/src/styles/marketing.css` (ou um bloco no `RamoScroll.css` escopado por `.home-ramo`)
  — elevar `z-index` dos containers de conteúdo das seções.
- `frontend/package.json` / lockfile — dependência `lenis`.

## Acessibilidade e performance

- Traço e folhas `aria-hidden`, `pointer-events:none`.
- `prefers-reduced-motion`: sem Lenis, linha estática completa.
- Uma única `<svg>`; trabalho por frame O(nº de folhas) + um `getPointAtLength` da ponta;
  tabela pré-computada. `ResizeObserver` com debounce. Sem re-render React por frame (manipulação
  direta do DOM/atributos dentro do `RamoScroll`, via refs).

## Fora de escopo

- Não alterar `RamoGalho` nem seus usos (hero já não o usa; `mkt-cta-final` mantém o seu).
- Não aplicar Lenis nem a linha em `/recursos`, `/planos`, `/exemplos`, `/ajuda`, auth ou painel.
- Não migrar identidade nem tokens.

## Riscos / pontos de atenção

- **Stacking contexts escondidos** em wrappers de seção: mitigado pelo audit caso a caso na
  implementação; o protótipo validou a abordagem.
- **Altura dinâmica** (fontes/imagens carregando depois): coberto pelo `ResizeObserver`; garantir
  primeira medição após `load`/fontes prontas.
- **Contraste na seção `--mata`**: aceito pelo usuário; reavaliar visualmente na integração e,
  se incomodar, considerar clarear o traço só nessa faixa (decisão adiada, não implementar agora).
- **170px é bem encorpado**: conferir no site real (container 1080px) se cobre demais algum bloco;
  o `z-index` garante legibilidade do texto, mas avaliar o resultado com olho humano.
