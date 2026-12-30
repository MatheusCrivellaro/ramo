# Caule — correções, aprimoramento e variações

**Data:** 2026-07-07
**Escopo desta rodada:** frontend, apenas o renderer (a página pública e a prévia
do painel). O seletor no painel do dono e a persistência no backend ficam para uma
2ª rodada (ver o fim).
**Protótipo validado (fonte de verdade visual e algorítmica):**
`scratchpad/caule-estudo.html` (publicado como Artifact, revisado e aprovado).

---

## 1. Contexto

O **Caule** (`src/components/Stem/`) é a assinatura visual da página pública: uma
linha orgânica em SVG que desce pela lateral esquerda da coluna de links,
conectando cada cartão como um nó/broto. É renderizado por `LinksColumn`, que mede
a posição de cada cartão e alimenta o `Stem`. Hoje há **um único estilo**, dois
bugs, e nenhuma variação.

Esta rodada: corrige os dois bugs, aprimora o desenho atual (vira o novo padrão) e
adiciona **três variações**, todas escolhíveis por um campo `stemStyle` no tema.

## 2. Objetivos

1. **Bug do espaço fantasma (Sem caule):** ao desligar o caule, o espaço da
   lateral deve ser devolvido aos links.
2. **Bug do abrir/fechar aba:** ao dobrar um grupo, o caule deve **se reconstruir**
   no estado atual — tamanho e marcadores certos — em vez de re-desenhar sem parar.
3. **Aprimorar o caule atual** → novo padrão "Broto".
4. **Três variações novas:** Trepadeira, Bambu, Orvalho.

## 3. Os dois bugs e as correções

### 3.1 Espaço fantasma no "Sem caule"

**Causa:** o recuo à esquerda que abre espaço para o caule é um
`padding-left: var(--space-6)` (32px) fixo em quatro lugares:
`.link-card-slot` (`LinkCard.css`), `.link-group__title` e `.link-group__header`
(`LinkGroup.css`), `.grade-links` (`GradeLinks.css`). O SVG do caule é
`position: absolute` (não ocupa espaço de layout), então desligá-lo deixa os 32px
órfãos.

**Correção:** trocar o valor fixo por uma custom property **`--stem-gutter`**,
definida em `.links-column` (raiz de `LinksColumn`), com fallback
`var(--space-6)`. `LinksColumn` zera `--stem-gutter` (0px) quando não há caule
(`showStem === false`). Os quatro seletores passam a usar
`var(--stem-gutter, var(--space-6))`. Uma `transition` no `padding-left` dá a
devolução suave do espaço.

### 3.2 Abrir/fechar aba — reconstrução com o modelo de nós certo

**Causa (dois problemas somados):**
- **Modelo de nós errado:** `LinksColumn` mede *todos* os cartões em lista,
  inclusive os de um grupo dobrado. Quando o grupo fecha, esses cartões colapsam
  para ~0px de altura e seus nós **empilham** no topo do corpo dobrado.
- **Re-desenho contínuo:** o `useLayoutEffect` do `Stem` refaz a animação de
  crescimento a cada mudança de `d` (path), e o `ResizeObserver` da coluna dispara
  várias vezes durante a transição de altura. Resultado: o caule redesenha do topo
  repetidamente durante a dobra.

**Comportamento desejado (aprovado):** ao abrir/fechar, o caule **se reconstrói**
uma vez, adaptado ao estado atual:
- Grupo **aberto** contribui **um nó por link interno**.
- Grupo **fechado** contribui **um único nó, no cabeçalho** (a aba fechada é um
  marcador só).
- A altura total do caule acompanha o conteúdo visível.

Exemplo (do usuário): 5 links, os 3 últimos numa aba. Aba aberta → caule com 5
marcadores. Aba fechada → caule encurta e fica com **3 marcadores** (2 links soltos
+ 1 da aba fechada). Verificado no protótipo: 7→5→7 no cenário do Café Jardim.

## 4. Modelo de nós (a peça central)

O conjunto de nós deixa de ser "todos os cartões" e passa a depender do estado
aberto/fechado de cada grupo dobrável. Para computar isso em React sem ler o DOM,
**sobe-se o estado de aberto/fechado dos grupos para `LinksColumn`** (o
orquestrador), tornando `LinkGroup` um componente **controlado**.

- `LinksColumn` mantém `openGroups: Record<groupId, boolean>` (default: aberto).
- `LinkGroup` recebe `open` e `onToggle` por prop (deixa de ter `useState`
  interno); continua dono da transição de altura e do `aria-expanded`/`inert`.
- `LinkGroup` registra também **o elemento do cabeçalho** via `registerNode`
  (id convencional `` `${group.id}::header` ``), para que o caule possa ancorar o
  nó da aba fechada.
- **Lista de âncoras** (ordem de leitura), computada em `LinksColumn`:
  - grupo em grade (`layout !== 'lista'`) → **fora do caule** (comportamento atual).
  - link solto ou de grupo **aberto** → âncora = id do cartão.
  - grupo dobrável **fechado** → âncora = id do cabeçalho.
- `LinksColumn` mede o centro-Y de cada âncora (como hoje) e passa `nodeYs` ao
  `Stem`.

## 5. Estilos do caule

Novo campo de tema **`stemStyle`** (opcional; default `'broto'`). Valores que
entram nesta rodada: **`'broto'` (padrão, o aprimorado)**, `'trepadeira'`,
`'bambu'`, `'orvalho'`. `showStem` continua sendo o liga/desliga (false → sem
caule + gutter zerado). Geometria e ornamentos conforme o protótipo validado:

Eixo horizontal (dentro do gutter de 26px, `stemX`):
- **broto:** uma única *sway* lenta e de baixa amplitude ao longo da altura (no
  lugar do `sin(i*1.7)` ruidoso de hoje).
- **trepadeira:** sway suave um pouco maior.
- **bambu:** reto (sem ondulação).
- **orvalho:** sway mínima.

Traço e ornamentos:
- **broto (padrão):** linha com leve **gradiente** (samambaia → mais claro na
  ponta); nós **preenchidos** (círculo cheio, r≈3.4), *não* vazados; um pequeno
  **broto** (folha para baixo) encerra a linha no último nó.
- **trepadeira:** a cada nó uma **folha-amêndoa** em lados alternados, escala
  decrescente rumo à ponta (~1.0 → 0.6); pontinho no nó.
- **bambu:** eixo reto; cada nó é um **gomo** (traço curto horizontal).
- **orvalho:** **sem traço contínuo** — um fio de gotinhas (samambaia, opacidade
  ~0.5) entre os nós, e em cada nó uma **gota** maior (r≈3.4) com um **brilho**
  branco.

Cor: tudo em `--color-secondary` (samambaia), coerente com hoje; o gradiente do
broto usa uma variante mais clara da mesma cor. Nada de acento aqui.

Implementação: extrair a geometria/ornamentos para um módulo utilitário
(`src/utils/stemVariants.ts`, ao lado de `stemPath.ts`) que, dado
`(style, points, height)`, devolve os elementos SVG a desenhar — mantendo
`Stem.tsx` fino.

## 6. Coreografia de animação

Separar "a geometria mudou" de "quando animar", eliminando o re-desenho em laço:

- `Stem` ganha uma prop **`growKey`** (número/string). A animação de crescimento
  (`stroke-dashoffset`, ~820ms na entrada) roda **na montagem e sempre que
  `growKey` muda** — nunca só porque `d` mudou.
- Mudança de `nodeYs`/`height` **sem** mudança de `growKey` (ex.: `resize`) →
  atualiza `d` **em silêncio** (morph), sem re-crescer.
- **Toggle de aba:** `LinksColumn` sofre a transição de altura, e ao final dela
  (ouvir `transitionend` de `grid-template-rows`, ou timeout ~`--dur-base`)
  remede e **incrementa `growKey`** → o caule reconstrói (crescimento mais curto,
  ~620ms). Durante a transição o caule some suavemente (classe `caule--rebuild`,
  opacidade 0) e reaparece crescendo. `ResizeObserver` é ignorado enquanto a dobra
  acontece (flag `collapsing`) para não competir com a reconstrução.
- **orvalho** (sem linha) cresce por *stagger* das gotas; os demais crescem pela
  linha + *pop* dos ornamentos.
- **`prefers-reduced-motion`:** sem crescimento nem *pop* — estado final estático;
  a reconstrução na dobra vira remedição imediata.

## 7. Arquivos a tocar (frontend)

- `src/types/page.ts` — `export type StemStyle = 'broto' | 'trepadeira' | 'bambu'
  | 'orvalho';` e `stemStyle?: StemStyle` em `PageTheme` (opcional; ausente = 'broto').
- `src/utils/stemVariants.ts` — **novo**: geometria + ornamentos por estilo.
- `src/utils/stemPath.ts` — reaproveitar/ajustar o `buildStemPath`; a `stemX`
  ruidosa some (cada estilo define seu eixo em `stemVariants`).
- `src/components/Stem/Stem.tsx` — prop `style` + `growKey`; renderiza por estilo;
  crescimento controlado por `growKey` (fim do re-desenho em laço).
- `src/components/Stem/Stem.css` — classes dos novos ornamentos + `caule--rebuild`.
- `src/components/LinksColumn/LinksColumn.tsx` — estado `openGroups`; lista de
  âncoras pelo novo modelo; `--stem-gutter`; `growKey`; guarda de `collapsing` no
  `ResizeObserver`; reconstrução no fim da transição.
- `src/components/LinkGroup/LinkGroup.tsx` — controlado (`open`/`onToggle` por
  prop); registra o cabeçalho via `registerNode`.
- `src/components/LinkCard/LinkCard.css`, `LinkGroup.css`, `GradeLinks.css` —
  `padding-left`/`margin-left` passam a usar `var(--stem-gutter, var(--space-6))`.
- `src/pages/dev/ThemePlayground.tsx` — `SelectEnum` "Estilo do caule"
  (`stemStyle`) ao lado do checkbox "Caule" (mecanismo de escolha desta fase).
- Mocks (`src/data/mocks/*`) — opcional: setar `stemStyle` em um ou dois para
  demonstrar sem depender do painel.

Verificação: `npm run build` (type check) + rodar o app e conferir no `/dev/temas`
cada estilo, o abrir/fechar (marcadores certos) e o "Sem caule" (espaço devolvido),
em tema claro e escuro, com e sem `prefers-reduced-motion`.

## 8. Invariantes a preservar

- `PageRenderer` continua a única implementação da página (rota `/:slug` **e**
  prévia do painel). Não bifurcar.
- Grades ficam fora do caule.
- WCAG AA por preset; `prefers-reduced-motion` respeitado; SVG `aria-hidden`.
- Retrocompatível: tema sem `stemStyle` = `'broto'`; `showStem` inalterado.

## 9. Rodada futura (fora desta spec)

Tornar o `stemStyle` escolhível pelo dono e persistente:
- **Backend:** coluna nova no tema (migração Flyway), campo no
  entity/DTO/mapper de `page`, validação (enum).
- **Contrato:** `docs/api-contrato.md` (GET público) e `docs/api-painel.md`
  (PATCH do tema) documentam `stemStyle`.
- **Painel:** seletor de estilo na seção **Aparência**
  (`AppearanceSection.tsx` + `admin.ts` + `adminPreviewMapper.ts`), aparecendo só
  quando o Caule está ligado.
- **Identidade:** `docs/identidade-visual.md` ganha a nota das variações.
