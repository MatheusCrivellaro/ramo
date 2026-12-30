# Auditoria de contraste — Tema Vivo (AA)

**Escopo:** `frontend/src/styles/themes.css`, `frontend/src/styles/tokens.css`
**Metodologia:** cálculo de contraste WCAG 2.x (`frontend/src/utils/contrast.ts`) sobre as cores resolvidas do CSS real (lido do disco, não copiado à mão)
**Régua permanente:** `frontend/src/styles/themes.contrast.test.ts`
**Data:** 2026-07-14

---

## O que foi aferido

O Tema Vivo pinta um véu translúcido (`.ramo-bg-veil`) sobre o fundo da página pública, variando por fase do dia local do visitante (`madrugada`, `manhã`, `tarde`, `noite` — calculado em `useLivingTheme.ts`). Texto e cartões ficam **acima** do véu, então o contraste real que o visitante enxerga não é `texto × fundo do preset`, e sim `texto × (fundo do preset composto com o véu)`.

Isso dá **4 presets** (`mata`, `noite`, `areia`, `ipe`) × **4 fases do dia** = **16 combinações**, cada uma aferida para:

- `--color-text` (texto principal) — exige AA = 4,5:1
- `--color-text-muted` (texto secundário) — exige AA = 4,5:1 (é corpo de texto, não texto grande; o limiar de 3:1 não se aplica)

O teste lê `tokens.css` e `themes.css` do disco e resolve `var(--x)` e `color-mix(in srgb, cor N%, transparent|white M%)` para hex opaco antes de calcular a razão de contraste — não há tabela de cores duplicada à mão, então a régua não pode divergir do CSS que ela mede.

## Números medidos — antes (62%) → depois (74%)

`--color-text` já passava em todas as 16 combinações antes da correção (menor valor: 8,89:1 em `areia × noite`); a tabela abaixo foca em `--color-text-muted`, que é onde as 12 reprovações ocorreram.

| Preset | Fase | `--color-text` (razão, não muda) | `--color-text-muted` a 62% (antes) | `--color-text-muted` a 74% (depois) | Veredito antes → depois |
|---|---|---:|---:|---:|---|
| mata | madrugada | 9,980 | 3,644 | 4,948 | FALHA → PASSA |
| mata | manhã | 12,232 | 3,925 | 5,608 | FALHA → PASSA |
| mata | tarde | 11,814 | 3,892 | 5,490 | FALHA → PASSA |
| mata | noite | 9,039 | 3,455 | 4,699 | FALHA → PASSA |
| noite | madrugada | 14,620 | 6,343 | 8,504 | PASSA → PASSA |
| noite | manhã | 10,420 | 5,061 | 6,487 | PASSA → PASSA |
| noite | tarde | 13,159 | 5,935 | 7,831 | PASSA → PASSA |
| noite | noite | 14,947 | 6,400 | 8,592 | PASSA → PASSA |
| areia | madrugada | 9,847 | 3,601 | 4,919 | FALHA → PASSA |
| areia | manhã | 12,136 | 3,910 | 5,536 | FALHA → PASSA |
| areia | tarde | 11,738 | 3,869 | 5,447 | FALHA → PASSA |
| areia | noite | 8,894 | 3,452 | 4,603 | FALHA → PASSA |
| ipe | madrugada | 10,764 | 3,801 | 5,326 | FALHA → PASSA |
| ipe | manhã | 13,166 | 4,147 | 5,946 | FALHA → PASSA |
| ipe | tarde | 12,768 | 4,074 | 5,839 | FALHA → PASSA |
| ipe | noite | 9,660 | 3,635 | 4,956 | FALHA → PASSA |

**Pior caso a 74%:** `areia × noite`, 4,603:1 — acima do limiar de 4,5:1 com margem pequena mas real (não é um arredondamento de exibição; a margem existe no valor de ponto flutuante).

Resumo por contagem de testes (cada combinação preset×fase é **um** teste, com duas asserções internas — texto e muted):

- **Antes:** 13 de 17 testes falhando — 12 combinações reprovadas por `--color-text-muted` (`mata`, `areia`, `ipe` × as 4 fases; `noite` já passava nas 4) + 1 falha do teste `prefers-contrast: more` (o bloco ainda não existia).
- **Depois do Step 3 (74%):** 16 de 16 combinações passando; só o teste de `prefers-contrast` seguia vermelho.
- **Depois do Step 4 (bloco `prefers-contrast: more`):** 17 de 17 testes passando.

Saída real do `npm test -- themes.contrast` **antes** da correção (trecho relevante):

```
 × mata × madrugada
   → --color-text-muted em mata/madrugada: expected 3.643963788636324 to be greater than or equal to 4.5
 × mata × manha
   → --color-text-muted em mata/manha: expected 3.924626731175436 to be greater than or equal to 4.5
 × mata × tarde
   → --color-text-muted em mata/tarde: expected 3.8919649830848 to be greater than or equal to 4.5
 × mata × noite
   → --color-text-muted em mata/noite: expected 3.4546495163214916 to be greater than or equal to 4.5
 ✓ noite × madrugada
 ✓ noite × manha
 ✓ noite × tarde
 ✓ noite × noite
 × areia × madrugada
   → --color-text-muted em areia/madrugada: expected 3.6011310080628567 to be greater than or equal to 4.5
 × areia × manha
   → --color-text-muted em areia/manha: expected 3.9097792726331044 to be greater than or equal to 4.5
 × areia × tarde
   → --color-text-muted em areia/tarde: expected 3.868807917357273 to be greater than or equal to 4.5
 × areia × noite
   → --color-text-muted em areia/noite: expected 3.4521956891964356 to be greater than or equal to 4.5
 × ipe × madrugada
   → --color-text-muted em ipe/madrugada: expected 3.8009423884400246 to be greater than or equal to 4.5
 × ipe × manha
   → --color-text-muted em ipe/manha: expected 4.146800538802788 to be greater than or equal to 4.5
 × ipe × tarde
   → --color-text-muted em ipe/tarde: expected 4.073609138640239 to be greater than or equal to 4.5
 × ipe × noite
   → --color-text-muted em ipe/noite: expected 3.6353224071065053 to be greater than or equal to 4.5
 × prefers-contrast: more remove o véu do Tema Vivo
   → expected '/*\n * Ramo — Design tokens\n...' to match /@media\s*\(prefers-contrast:\s*more\)/

 Test Files  1 failed (1)
      Tests  13 failed | 4 passed (17)
```

Saída real **depois** das duas correções:

```
 ✓ mata × madrugada
 ✓ mata × manha
 ✓ mata × tarde
 ✓ mata × noite
 ✓ noite × madrugada
 ✓ noite × manha
 ✓ noite × tarde
 ✓ noite × noite
 ✓ areia × madrugada
 ✓ areia × manha
 ✓ areia × tarde
 ✓ areia × noite
 ✓ ipe × madrugada
 ✓ ipe × manha
 ✓ ipe × tarde
 ✓ ipe × noite
 ✓ prefers-contrast: more remove o véu do Tema Vivo

 Test Files  1 passed (1)
      Tests  17 passed (17)
```

## Correção aplicada

`--color-text-muted` era `color-mix(in srgb, <cor-do-texto> 62%, transparent)` nos quatro presets (`themes.css`) — uma dívida de acessibilidade já registrada antes desta task, que rendia ~3,9:1 nos temas claros mesmo sem o véu. Com o véu do Tema Vivo somado, a margem que sobrava ficava ainda menor.

A correção sobe a mistura de **62% para 74%**, o mesmo número nos quatro presets (`mata`, `noite`, `areia`, `ipe`), com o comentário no topo do bloco em `themes.css` explicando o porquê e apontando para o teste como fonte de verdade. Não foi trocado o token por uma cor nova nem relaxado o limiar de AA — só a opacidade da mistura mudou.

**O `:root` de `tokens.css` também subiu para 74% — e a auditoria quase deixou passar o motivo.**

A primeira versão desta task deixou o `:root` a 62%, argumentando que era valor morto ("toda rota que desenha a página pública aplica uma classe `theme-*`, que sobrescreve o `:root`"). **A afirmação era falsa**, e a revisão a derrubou com um contraexemplo ao vivo: `.mkt-phone__caption` (`PhoneMockup.css`) — a legenda sob cada celular da vitrine de `/exemplos` — consumia `--color-text-muted` **sem nenhuma classe `theme-*` no ancestral**. O `<figcaption>` é *irmão* do quadro do celular, não descendente: a classe do preset é aplicada lá dentro, pelo `PageRenderer`, e variável CSS não sobe lateralmente na árvore. A legenda caía no `:root`, a 62%, medindo **3,87:1 — reprova AA**, nas quatro vitrines da página.

Duas correções saíram disso:

1. `.mkt-phone__caption` passou a usar o token da identidade do site (`--mkt-mata` a 75% sobre o papel = 5,66:1). A legenda é do **site**, não da página do dono que está dentro do vidro — puxar um token de tema ali sempre foi o erro de origem.
2. O `:root` subiu para **74%** junto com os presets. Não porque exista outro consumidor conhecido, mas porque a premissa "ninguém renderiza fora de um `.theme-*`" já se provou errada uma vez, e um fallback que reprova AA é uma armadilha esperando o próximo componente.

A lição vale registrar: "esse valor nunca é renderizado" é uma hipótese, não um fato — e nesta auditoria ela estava errada.

### Impacto visual

O texto secundário (rótulos de contato, texto de rodapé, texto auxiliar de cartões de link — ver `LinkGroup.css`, `Footer.css`, `OpenNowBadge.css`, `ProfileHeader.css`, `SocialIcons.css`) fica **visivelmente mais escuro/mais opaco** em todos os quatro presets — é a única mudança desta fase visível ao visitante final. Não é uma cor nova: é a mesma cor-base de cada preset (a cor do texto principal) com menos transparência. O efeito é sutil (62% → 74% de opacidade) mas perceptível lado a lado; a leitura fica mais fácil, principalmente em telas com brilho baixo ou sol direto, sem comprometer a hierarquia visual entre texto principal e secundário (o secundário continua visivelmente mais leve que `--color-text`, só que agora dentro da faixa AA).

## `prefers-contrast: more`

Adicionado ao final de `themes.css`, depois das regras do véu do Tema Vivo:

```css
@media (prefers-contrast: more) {
  .ramo-page[data-living] .ramo-bg-veil {
    background: transparent;
  }

  .theme-mata,
  .theme-noite,
  .theme-areia,
  .theme-ipe {
    --color-text-muted: var(--color-text);
  }
}
```

Racional: quem ativa "mais contraste" no sistema operacional não está pedindo atmosfera — está pedindo legibilidade máxima. O véu do Tema Vivo é decoração de clima (nunca carrega informação), então ele sai de cena inteiramente, e o texto secundário passa a usar a mesma cor do texto principal, eliminando qualquer resíduo de baixo contraste em qualquer preset e qualquer fase do dia — inclusive contra fundos que um dono possa personalizar livremente (cor de acento/fundo custom não afeta este bloco, que só mexe em `--color-text-muted` e no véu).

## `prefers-reduced-motion` — correção: o véu TEM transição, e agora é suprimida

Esta seção afirmava, em uma versão anterior desta auditoria, que o Tema Vivo "não anima nada" e que não havia `transition`/`animation` no `.ramo-bg-veil` — logo, nada a suprimir sob `prefers-reduced-motion`. **Essa conclusão era falsa**, e foi tirada sem olhar o CSS que efetivamente pinta o véu.

O que existe, em `frontend/src/pages/PublicPage.css`: `.ramo-bg-veil` tem `transition: background-color 1400ms ease;`, e `.ramo-page` tem `transition: background-color 700ms ease;`. `useLivingTheme.ts` recalcula a fase do dia por `setInterval` de 60s e troca a cor do véu até 4 vezes por dia (limite das 4 fases); cada troca dispara essas duas transições, produzindo um cross-fade de cor perceptível, não um salto instantâneo.

O risco vestibular real é baixo — é uma transição de `background-color`, não translação, escala ou parallax, e a cadência é de no máximo 4 vezes por dia, não contínua. Mas é movimento CSS de verdade, e a auditoria original não deveria ter concluído "não existe" sem inspecionar o arquivo que declara a propriedade. A correção: um bloco `@media (prefers-reduced-motion: reduce)` em `PublicPage.css` zera as duas transições (`transition: none`) para `.ramo-page` e `.ramo-bg-veil`, alinhando o Tema Vivo ao mesmo tratamento que o Caule já tinha.

O **Caule** (`src/components/Stem/`), que de fato anima (crescimento do traço, marcadores), já respeitava a preferência antes desta correção, em duas camadas:

- **JS** — `Stem.tsx` recebe a prop `reducedMotion` e, quando verdadeira, pula a classe de animação (`caule-anim`) e o `animationDelay` calculado.
- **CSS** — `Stem.css` tem um bloco `@media (prefers-reduced-motion: reduce)` próprio.

Nenhuma mudança foi necessária no Caule; ele já estava correto antes desta task. O Tema Vivo é que estava fora do padrão que o resto do produto já seguia.

## Nota de build: tipos do Node isolados do app

`themes.contrast.test.ts` lê arquivos do disco (`node:fs`, `node:url`) por design — é assim que a régua garante que nunca diverge do CSS real. Isso quebrou `npm run build` (`tsc -b`): `tsconfig.app.json` (escopo do app React, que roda no navegador) deliberadamente não inclui tipos do Node, então `node:fs`/`node:url` davam `TS2591`.

A correção não foi adicionar `"node"` aos tipos do app inteiro (isso deixaria qualquer arquivo de `src/` compilar silenciosamente contra globais que não existem em runtime de navegador, como `process` ou `Buffer`). Em vez disso:

- `tsconfig.app.json` passou a excluir só esse arquivo (`"exclude": ["src/styles/themes.contrast.test.ts"]`).
- Um novo `tsconfig.vitest-node.json`, com o mesmo `moduleResolution`/`lib` do app mas `"types": ["vite/client", "node"]`, cobre exclusivamente esse arquivo.
- `tsconfig.json` (raiz) referencia os três projetos, então `tsc -b` continua verificando tudo.

`vitest` (via `npm test`) nunca precisou dessa mudança — ele transforma com esbuild e não obedece a `tsconfig.app.json`; o problema era só do `tsc -b` usado em `npm run build`.

## Régua permanente

`frontend/src/styles/themes.contrast.test.ts` fica como regressão automática: qualquer alteração futura em `tokens.css` ou `themes.css` — nova cor de preset, novo véu, ajuste de opacidade — é recalculada a partir do CSS real no disco e falha o build se alguma das 16 combinações cair abaixo de AA (4,5:1), ou se o bloco `prefers-contrast: more` for removido.
