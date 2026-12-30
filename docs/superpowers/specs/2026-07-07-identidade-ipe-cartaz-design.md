# Ramo — Nova identidade "Ipê Cartaz" e redesign do site de marketing

> Design validado em brainstorm visual (2026-07-07). Substitui a identidade "sem exagero"
> descrita em `docs/identidade-visual.md`, que será reescrita durante a implementação.
> Escopo desta fase: **site de marketing + telas de login/cadastro**. A página pública
> dos criadores e o painel migram em fases futuras.

## 1. Conceito

**Ipê Cartaz** — o pôster do modernismo gráfico brasileiro encontra a botânica do ipê.
Cores chapadas e quentes (zero gradiente), tipografia enorme em caixa alta, formas
orgânicas sólidas, elementos levemente tortos como colagem/lambe-lambe, e a assinatura
botânica: um galho de ipê estilizado que cresce e floresce. Confiante, gritado de longe,
brasileiro sem clichê.

A palavra-chave de disciplina continua: **uma cena por seção**, tortura de ±1.5–3° apenas
em elementos-carimbo (CTA, selos, pílula preenchida), nunca em texto corrido.

## 2. Paleta

| Token | Hex | Nome | Uso |
|---|---|---|---|
| `--mkt-papel` | `#F3F0E1` | Papel | Fundo claro padrão |
| `--mkt-mata` | `#1E3226` | Mata | Tinta: texto, bordas, seções escuras |
| `--mkt-ipe` | `#E23E74` | Ipê | Cor de marca: destaques, sombras duras, flores, CTA rosa |
| `--mkt-ipe-profundo` | `#A93A63` | Ipê profundo | Eyebrows, hover do rosa, detalhes |
| `--mkt-flor` | `#F3C862` | Flor | Seções amarelas, letreiro, micro-acentos |
| `--mkt-samambaia` | `#7C9C85` | Samambaia | Folhas, apoio, bordas suaves |

Regras: tudo chapado (sem gradiente). Texto sobre amarelo/rosa/papel é sempre mata;
sobre mata é papel. Contraste AA mínimo em todos os pares.

## 3. Tipografia (Google Fonts)

| Papel | Fonte | Uso |
|---|---|---|
| Display | **Archivo Black** | Títulos em caixa alta, tracking -0.01em, line-height ~0.98 |
| Destaque emocional | **Instrument Serif itálico** (400) | Uma palavra por título, em minúsculo, cor ipê, corpo ~1.14em do display; logo "ramo." |
| Corpo / UI | **Archivo** 400/600/700 | Parágrafos, links de nav, botões |
| Utilitária | **Space Mono** | Eyebrows, pílulas, selos, letreiro, dados — caixa alta, tracking largo |

Assinatura tipográfica: título gritado em Archivo Black caixa alta com **uma** palavra
em Instrument Serif itálico rosa minúsculo (ex.: "SEUS LINKS NUM SÓ *ramo*.").

## 4. Assinatura botânica — o galho (versão v5, aprovada)

SVG único reutilizável (`RamoGalho`), desenho aprovado no brainstorm:

- **Caule**: uma única curva fluida, stroke mata 3.6px, round cap
  (`M44 458 C 66 396, 30 336, 48 272 C 64 214, 92 178, 90 118 C 89 82, 78 48, 76 12`).
- **Folhas**: um só shape de folha simples (amêndoa lisa, sem nervura, fill samambaia),
  7 instâncias via `<use>`, base exatamente sobre nós da curva, lados alternados,
  escala decrescente rumo à ponta (1.0 → 0.68).
- **Flores**: pontos (círculos). 6 na coroa da ponta — a maior (r 5.6) na ponta do
  caule, as outras nas pontas de 5 raminhos finos (stroke 1.6–2px). 4 rosa + 2 amarelas.
  **Nenhuma flor solta; nenhum broto ao longo do caule.**
- **Animação de entrada**: caule cresce (stroke-dashoffset, ~900ms ease-out) → folhas
  abrem em sequência (scale a partir da base) → flores "pipocam" por último.
  Estático com `prefers-reduced-motion`.

Variações permitidas: espelhado, deitado (divisor do footer), recortado (canto das
telas de auth). Proibido: fenestradas, nervuras, flores de pétalas.

## 5. Componentes de marca

- **Botão-carimbo** (CTA primário): retângulo sem raio, fundo mata, texto papel,
  `rotate(-1.5deg)`, sombra dura `4px 4px 0 var(--mkt-ipe)`. Hover: endireita
  (`rotate(0)`) e a sombra encolhe para 2px (efeito "pressionar"). Variante rosa
  (fundo ipê, sombra mata) para seções escuras.
- **Pílulas**: Space Mono 11px caixa alta, borda 1.5px mata, raio 999px, inclinação
  sutil alternada (±0.5–2°); **no máximo uma preenchida** (fundo ipê) por grupo.
  Uso moderado — grupos de no máximo 3–4.
- **Selos lambe** ("GRÁTIS PRA SEMPRE ✿"): Space Mono, borda 1.5px, fundo papel,
  `rotate(3deg)`; aparecem "carimbando" (scale 1.15→1 + fade, uma vez).
- **Formas orgânicas** (blobs): `border-radius` orgânico assimétrico, cores chapadas
  ipê/flor, sempre parcialmente cortadas pela borda da seção; rotação lentíssima
  (~60s) opcional.
- **Eyebrow**: Space Mono caixa alta, tracking .16em, cor ipê-profundo.

## 6. Navegação (opção C aprovada — "Editorial com letreiro")

- **Letreiro**: micro-faixa mata, texto Space Mono 10.5px amarelo-flor rolando devagar
  ("✿ GRÁTIS PRA SEMPRE — SEM CARTÃO · FEITO NO BRASIL · PIX NUM TOQUE ·…").
  Pausa no hover e com `prefers-reduced-motion` (vira estático).
  **Some ao rolar** — não é sticky; só a barra principal fica fixa.
- **Barra principal** (sticky): fundo papel, borda inferior 1.5px mata, logo
  "ramo**.**" (Instrument Serif itálico, ponto rosa), links em Space Mono caixa alta
  12px (ativo: sublinhado rosa 2px), "Entrar" + CTA-carimbo "Criar meu Ramo".
- **Mobile**: menu tela cheia fundo mata, itens em Archivo Black gigante, letreiro
  reaparece no rodapé do menu.

## 7. Footer

Bloco mata escuro, colunas simples (produto, recursos, legal), galho **deitado** como
divisor decorativo no topo do bloco, selo "feito no Brasil ✿", logo em papel.

## 8. Estrutura da home — 10 cartazes full-bleed

Ritmo de cores alternando papel/mata/amarelo/rosa (inspiração: seções full-bleed do
Linktree; execução própria). Uma cena por seção, animada **uma vez** ao entrar no
viewport (IntersectionObserver), tudo desligável por `prefers-reduced-motion`.

| # | Seção | Fundo | Cena |
|---|---|---|---|
| 01 | Hero | papel | Galho cresce; selo carimba; campo claim `ramo.bio/seunome` |
| — | Marquee (faixa entre 01 e 02) | mata | Faixa Archivo Black rolando: PIX ✿ ABERTO AGORA ✿ QR ✿… |
| 02 | Cena-mestra "a página que se monta" | mata | Celular grande; a página demo se constrói conforme o scroll: avatar → caule → links caem → badge acende → tema troca. Scroll-driven com fallback autoplay |
| 03 | Cartaz PIX | amarelo | Dedo toca, toast "chave copiada", flor ✿ pula |
| 04 | Cartaz Aberto agora | papel | Relógio vira, badge flip fechado→aberto, link do cardápio sobe |
| 05 | Cartaz Guardião | rosa | Radar varre links, um cai (404), alerta acende |
| 06 | Cartaz Métricas sem cookies | mata | Barras crescem, selo "LGPD de fábrica — zero cookies" |
| 07 | Vitrine de exemplos | papel | **Vídeo showreel via MCP** (10–15s, loop, mudo, poster estático, lazy) + carrossel clicável de exemplos |
| 08 | Depoimentos | amarelo | Cartões lambe tortos, personas fictícias verossímeis (Café Jardim, barbearia, criadora), avatares ilustrados na paleta — sem fotos de banco |
| 09 | Planos (teaser) | papel | Grátis vs Pro lado a lado, selo "GRÁTIS PRA SEMPRE" no primeiro; link para /planos. Estático |
| 10 | CTA final | rosa | "PLANTE SEU *ramo*." gigante + campo claim de novo; galho refloresce atrás |

Cartazes 03–06: meia-tela texto (título Archivo Black + 1 parágrafo) / meia-tela cena
SVG+CSS.

## 9. Demais páginas

- **/recursos**: os cartazes 03–06 expandidos, um bloco por recurso, mesmo padrão de cena.
- **/planos, /ajuda**: pele nova (tipografia, cores, selos, nav/footer); estrutura mantida.
- **/exemplos**: vitrine completa com filtros por categoria.
- **/entrar, /criar**: pele nova + galho pequeno estático decorativo de canto. Sem cenas.

## 10. Vídeos via MCP

- **Showreel 16:9** (~10–15s): páginas de exemplo trocando de tema/categoria. Gerado
  com Canva MCP (fallback: Figma `export_video`). Exportado webm+mp4, embutido com
  `<video autoplay muted loop playsinline poster=…>` + `preload="none"`/lazy;
  poster estático como fallback e para reduced-motion (pausado).
- **Corte 9:16 opcional**: mesmo material para `og:video`/compartilhamento social.
- Vídeos ficam em `frontend/public/media/`. Peso alvo: ≤ 2.5 MB cada.

## 11. Técnica

- **CSS puro com tokens** (padrão do projeto): novos tokens `--mkt-*` em
  `marketing.css` (ou `mkt-tokens.css`); nenhuma biblioteca de animação/UI.
- Cenas: SVG + CSS animations/transitions; disparo por IntersectionObserver
  (hook reutilizável, ex. `useInViewOnce`); cena-mestra 03 dirigida por scroll
  (progresso via `IntersectionObserver`/`scroll` com `requestAnimationFrame`,
  sem lib). Fallback: autoplay sequencial quando scroll-driven não se aplicar.
- Fontes: Google Fonts com `preconnect` + `display=swap`; subsets latin.
  (Archivo Black, Archivo, Instrument Serif italic, Space Mono.)
- Acessibilidade: mantém as convenções do projeto — HTML semântico, nomes acessíveis,
  contraste AA por seção, `prefers-reduced-motion` desliga letreiro/marquee/cenas
  (estado final estático), foco visível (outline ipê 2px).
- **Não muda**: página pública (`PageRenderer`, `ramo-*`), painel (`adm-*`),
  tokens atuais de `tokens.css` usados por eles, backend.
- `docs/identidade-visual.md` será reescrito para descrever a identidade Ipê Cartaz
  (com nota de fase: aplicada no marketing; produto migra depois).

## 12. Voz e escrita

Pt-BR claro, verbos ativos. Títulos de cartaz podem gritar em caixa alta; corpo continua
sentence case. Selos/pílulas em caixa alta mono. Sem exclamações em série.

## 13. Critérios de sucesso

1. `npm run build` e `npm run lint` passam.
2. Home renderiza os 10 cartazes com o ritmo de cores aprovado; nav C com letreiro
   que some no scroll; footer mata com galho deitado.
3. Galho v5 idêntico ao aprovado (caule único 3.6px, 7 folhas nos nós, 6 flores-ponto
   conectadas) com animação de entrada em 3 tempos.
4. Todas as cenas rodam uma vez ao entrar no viewport e ficam estáticas (estado final)
   com `prefers-reduced-motion: reduce`.
5. Showreel em loop na vitrine com poster e lazy-load; página funciona sem o vídeo.
6. Nenhuma regressão na página pública `/:slug` e no painel.
7. Contraste AA verificado por seção (texto mata sobre amarelo/rosa/papel; papel sobre mata).
