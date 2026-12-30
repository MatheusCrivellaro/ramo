# Identidade "Ipê Cartaz" — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicar a identidade "Ipê Cartaz" (spec `docs/superpowers/specs/2026-07-07-identidade-ipe-cartaz-design.md`) ao site de marketing do Ramo e às telas de auth, com cenas animadas por código e vídeo showreel via Canva MCP.

**Architecture:** Nova camada visual `--mkt-*` em CSS puro sobre o site de marketing existente (React 19 + Vite + react-router). Componentes novos (galho SVG, letreiro, cartazes, cenas) entram em `src/components/marketing/`; as páginas são reescritas/repeladas uma a uma mantendo rotas e lógica. Página pública (`ramo-*`/PageRenderer) e painel (`adm-*`) NÃO mudam.

**Tech Stack:** React 19, TypeScript, Vite, CSS puro com custom properties, SVG + CSS animations, IntersectionObserver, Google Fonts (Archivo Black, Archivo, Instrument Serif, Space Mono), Canva MCP (vídeo).

## Global Constraints

- Todo texto de UI em pt-BR, sentence case no corpo; caixa alta só em display (Archivo Black) e utilitária (Space Mono).
- Zero dependências novas (sem lib de animação/UI). CSS puro com tokens.
- NUNCA modificar: `src/components/PageRenderer/**`, `src/styles/themes.css`, `src/styles/tokens.css`, `src/styles/admin.css`, qualquer coisa do backend.
- Tokens novos usam prefixo `--mkt-*`; classes novas prefixo `mkt-` (já reservado ao marketing).
- Paleta (spec §2): papel `#F3F0E1`, mata `#1E3226`, ipê `#E23E74`, ipê-profundo `#A93A63`, flor `#F3C862`, samambaia `#7C9C85`. Tudo chapado, sem gradiente.
- Contraste AA: texto corpo sobre rosa usa fundo `--mkt-ipe-profundo` com texto papel (ipê puro `#E23E74` só atinge 3:1 — permitido apenas para display/texto grande ≥24px). Amarelo/papel recebem texto mata; mata recebe texto papel.
- Toda animação respeita `prefers-reduced-motion: reduce` (regra global em `tokens.css` zera durações; onde houver `animation-delay`, zerar o delay também para o estado final aparecer imediatamente).
- Não há test runner no frontend (decisão do projeto). Ciclo de verificação de cada tarefa: `npm run build` (type check) + `npm run lint` + verificação visual no dev server (`npm run dev`, http://localhost:5173).
- Commits com prefixo convencional (`feat(frontend):`, `docs:` …), mensagens em pt-BR como o histórico.
- Comandos abaixo assumem cwd `frontend/` para npm e raiz do repo para git.

## Estrutura de arquivos (visão geral)

| Arquivo | Papel |
|---|---|
| `frontend/index.html` | Modify: adicionar fontes novas |
| `frontend/src/styles/mkt-tokens.css` | Create: tokens `--mkt-*` (paleta + fontes) |
| `frontend/src/styles/marketing.css` | Modify: camada Ipê Cartaz (base + seções); limpeza final na Tarefa 10 |
| `frontend/src/hooks/useInViewOnce.ts` | Create: dispara cenas 1x ao entrar no viewport |
| `frontend/src/hooks/usePrefersReducedMotion.ts` | Create: leitura de reduced motion em JS |
| `frontend/src/components/marketing/RamoGalho.tsx` + `.css` | Create: galho v5 animado |
| `frontend/src/components/marketing/MarketingHeader.tsx` | Modify: nav C (letreiro + barra sticky) |
| `frontend/src/components/marketing/MarketingFooter.tsx` | Modify: footer mata + galho deitado |
| `frontend/src/components/marketing/MarqueeFaixa.tsx` | Create: marquee Archivo Black |
| `frontend/src/components/marketing/CenaMontagem.tsx` + `.css` | Create: cena-mestra scroll-driven |
| `frontend/src/components/marketing/Cartaz.tsx` | Create: seção-cartaz reutilizável |
| `frontend/src/components/marketing/CartazCenas.tsx` + `.css` | Create: cenas PIX / Aberto / Guardião / Métricas |
| `frontend/src/components/marketing/ShowreelVideo.tsx` | Create: vídeo da vitrine (flag até o asset existir) |
| `frontend/src/pages/marketing/HomePage.tsx` | Modify: home em 10 cartazes |
| `frontend/src/pages/marketing/FeaturesPage.tsx` | Modify: cartazes expandidos |
| `frontend/src/pages/marketing/PricingPage.tsx`, `HelpPage.tsx`, `ExamplesPage.tsx` | Modify: pele nova |
| `frontend/src/pages/admin/AuthLayout.tsx` + `.css` | Modify: pele nova das telas de auth |
| `frontend/public/media/` | Create (Tarefa 12): showreel.mp4/.webm + poster |
| `docs/identidade-visual.md` | Modify (Tarefa 13): reescrita para Ipê Cartaz |

---

### Task 1: Fundação — fontes, tokens e classes de marca

**Files:**
- Modify: `frontend/index.html:14-19`
- Create: `frontend/src/styles/mkt-tokens.css`
- Modify: `frontend/src/styles/marketing.css` (INSERIR camada nova no topo, sem apagar classes antigas ainda — páginas não migradas dependem delas até a Tarefa 10)
- Modify: `frontend/src/components/marketing/MarketingLayout.tsx` (importar mkt-tokens.css)

**Interfaces:**
- Produces: tokens `--mkt-papel/mata/ipe/ipe-profundo/flor/samambaia`, `--mkt-font-display/serif/body/mono`; classes `mkt-display`, `mkt-eyebrow2`, `mkt-btn-carimbo` (+ `--rosa`), `mkt-chip` (+ `--cheia`), `mkt-selo`, `mkt-blob`, `mkt-cartaz--papel/--mata/--amarelo/--rosa`. Todas as tarefas seguintes consomem isto.

- [ ] **Step 1: Adicionar fontes novas em `index.html`**

Substituir o `<link>` de fontes (linhas 16–19) por (mantém TODAS as famílias atuais — a página pública usa Bricolage/Instrument Sans/Spline Sans Mono/Fraunces/Inter/Space Grotesk — e adiciona as 4 novas):

```html
<link
  href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=Instrument+Sans:wght@400;500&family=Spline+Sans+Mono:wght@400;500&family=Fraunces:wght@400;600&family=Inter:wght@400;500&family=Space+Grotesk:wght@500;700&family=Archivo+Black&family=Archivo:wght@400;600;700&family=Instrument+Serif:ital@0;1&family=Space+Mono:wght@400;700&display=swap"
  rel="stylesheet"
/>
```

Atualizar também `<meta name="theme-color">` para `#F3F0E1`.

- [ ] **Step 2: Criar `frontend/src/styles/mkt-tokens.css`**

```css
/*
 * Ramo — identidade "Ipê Cartaz" (site de marketing + auth).
 * Spec: docs/superpowers/specs/2026-07-07-identidade-ipe-cartaz-design.md
 * Prefixo --mkt-* para não colidir com os tokens do produto (tokens.css).
 */
:root {
  --mkt-papel: #f3f0e1;
  --mkt-papel-claro: #fdfbf3;
  --mkt-mata: #1e3226;
  --mkt-ipe: #e23e74;
  --mkt-ipe-profundo: #a93a63;
  --mkt-flor: #f3c862;
  --mkt-samambaia: #7c9c85;

  --mkt-font-display: 'Archivo Black', 'Archivo', system-ui, sans-serif;
  --mkt-font-serif: 'Instrument Serif', Georgia, serif;
  --mkt-font-body: 'Archivo', system-ui, sans-serif;
  --mkt-font-mono: 'Space Mono', ui-monospace, Consolas, monospace;
}
```

- [ ] **Step 3: Inserir a camada Ipê Cartaz no topo de `marketing.css`**

Logo após o comentário de cabeçalho (linha 5), inserir o bloco abaixo. Ajustar também `.mkt` existente para usar os tokens novos (`background: var(--mkt-papel); color: var(--mkt-mata); font-family: var(--mkt-font-body);`).

```css
/* ============================================================
   CAMADA IPÊ CARTAZ — base da identidade nova.
   As classes antigas abaixo desta camada morrem na migração final.
   ============================================================ */

/* Tipografia de marca */
.mkt-display {
  font-family: var(--mkt-font-display);
  font-weight: 400; /* Archivo Black só tem 400 */
  text-transform: uppercase;
  line-height: 0.98;
  letter-spacing: -0.01em;
  margin: 0;
}

/* A palavra-destaque: minúscula, serif itálica, rosa, corpo maior */
.mkt-display em {
  font-family: var(--mkt-font-serif);
  font-style: italic;
  font-weight: 400;
  text-transform: none;
  letter-spacing: 0;
  color: var(--mkt-ipe);
  font-size: 1.14em;
}

.mkt-eyebrow2 {
  font-family: var(--mkt-font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--mkt-ipe-profundo);
  margin: 0 0 var(--space-3);
}

/* Botão-carimbo (CTA primário) */
.mkt-btn-carimbo {
  display: inline-block;
  padding: 14px 28px;
  font-family: var(--mkt-font-body);
  font-weight: 700;
  font-size: 0.95rem;
  text-decoration: none;
  cursor: pointer;
  border: none;
  background: var(--mkt-mata);
  color: var(--mkt-papel);
  transform: rotate(-1.5deg);
  box-shadow: 4px 4px 0 var(--mkt-ipe);
  transition: transform var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
}

.mkt-btn-carimbo:hover,
.mkt-btn-carimbo:focus-visible {
  transform: rotate(0deg);
  box-shadow: 2px 2px 0 var(--mkt-ipe);
}

.mkt-btn-carimbo--rosa {
  background: var(--mkt-ipe);
  color: #fff;
  box-shadow: 4px 4px 0 var(--mkt-mata);
}

.mkt-btn-carimbo--rosa:hover,
.mkt-btn-carimbo--rosa:focus-visible {
  box-shadow: 2px 2px 0 var(--mkt-mata);
}

/* Pílulas (uso moderado: máx. 3–4 por grupo, só UMA preenchida) */
.mkt-chips {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.mkt-chip {
  font-family: var(--mkt-font-mono);
  font-size: 0.7rem;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1.5px solid currentColor;
  transform: rotate(1deg);
}

.mkt-chip:nth-child(odd) {
  transform: rotate(-1.5deg);
}

.mkt-chip--cheia {
  background: var(--mkt-ipe);
  border-color: var(--mkt-ipe);
  color: #fff;
}

/* Selo lambe */
.mkt-selo {
  display: inline-block;
  font-family: var(--mkt-font-mono);
  font-size: 0.7rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  background: var(--mkt-papel);
  color: var(--mkt-mata);
  border: 1.5px solid var(--mkt-mata);
  padding: 6px 12px;
  transform: rotate(3deg);
}

/* Forma orgânica chapada (sempre parcialmente cortada pela seção) */
.mkt-blob {
  position: absolute;
  border-radius: 62% 38% 55% 45% / 55% 48% 52% 45%;
  pointer-events: none;
}

.mkt-blob--flor { background: var(--mkt-flor); }
.mkt-blob--ipe { background: var(--mkt-ipe); }

/* Seções-cartaz full-bleed */
.mkt-cartaz {
  padding-block: clamp(64px, 10vw, 110px);
  position: relative;
  overflow: hidden;
}

.mkt-cartaz--papel { background: var(--mkt-papel); color: var(--mkt-mata); }
.mkt-cartaz--mata { background: var(--mkt-mata); color: var(--mkt-papel); }
.mkt-cartaz--amarelo { background: var(--mkt-flor); color: var(--mkt-mata); }
/* "rosa" usa ipê-profundo por AA; ipê puro só em display grande */
.mkt-cartaz--rosa { background: var(--mkt-ipe-profundo); color: var(--mkt-papel); }

.mkt-cartaz--mata .mkt-eyebrow2,
.mkt-cartaz--rosa .mkt-eyebrow2 { color: var(--mkt-flor); }

.mkt-cartaz--mata .mkt-display em,
.mkt-cartaz--rosa .mkt-display em { color: var(--mkt-flor); }
```

- [ ] **Step 4: Importar tokens no layout**

Em `MarketingLayout.tsx`, antes do import de `marketing.css`:

```tsx
import '../../styles/mkt-tokens.css';
import '../../styles/marketing.css';
```

- [ ] **Step 5: Verificar**

Run: `npm run build && npm run lint` (em `frontend/`)
Expected: ambos passam. Abrir `npm run dev` → site atual continua renderizando (a camada nova ainda não é usada, sem regressão).

- [ ] **Step 6: Commit**

```bash
git add frontend/index.html frontend/src/styles/mkt-tokens.css frontend/src/styles/marketing.css frontend/src/components/marketing/MarketingLayout.tsx
git commit -m "feat(frontend): fundação da identidade Ipê Cartaz — fontes, tokens e classes de marca"
```

---

### Task 2: Hooks de animação

**Files:**
- Create: `frontend/src/hooks/useInViewOnce.ts`
- Create: `frontend/src/hooks/usePrefersReducedMotion.ts`

**Interfaces:**
- Produces: `useInViewOnce<T extends HTMLElement>(threshold?: number): { ref: RefObject<T | null>; inView: boolean }` — `inView` vira `true` uma única vez quando o elemento entra no viewport. `usePrefersReducedMotion(): boolean`.

- [ ] **Step 1: Criar `useInViewOnce.ts`**

```ts
import { useEffect, useRef, useState } from 'react';

/**
 * Dispara `inView` UMA vez quando o elemento entra no viewport.
 * Usado pelas cenas dos cartazes (spec §8: cada cena anima uma única vez).
 */
export function useInViewOnce<T extends HTMLElement>(threshold = 0.35) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, inView]);

  return { ref, inView };
}
```

- [ ] **Step 2: Criar `usePrefersReducedMotion.ts`**

```ts
import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/** Espelha a media query de reduced motion (com update ao vivo). */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(QUERY).matches : false,
  );

  useEffect(() => {
    const mql = window.matchMedia(QUERY);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return reduced;
}
```

- [ ] **Step 3: Verificar e commitar**

Run: `npm run build && npm run lint` — Expected: PASS.

```bash
git add frontend/src/hooks/useInViewOnce.ts frontend/src/hooks/usePrefersReducedMotion.ts
git commit -m "feat(frontend): hooks useInViewOnce e usePrefersReducedMotion"
```

---

### Task 3: RamoGalho — o galho v5 animado

**Files:**
- Create: `frontend/src/components/marketing/RamoGalho.tsx`
- Create: `frontend/src/components/marketing/RamoGalho.css`

**Interfaces:**
- Produces: `RamoGalho({ className?, animado? }: { className?: string; animado?: boolean })` — SVG decorativo (`aria-hidden`), viewBox `0 0 160 460`. `animado` liga a entrada em 3 tempos. Modificador de cor `mkt-galho--claro` (caule papel, para fundos mata) via `className`.

- [ ] **Step 1: Criar `RamoGalho.tsx`** (desenho v5 aprovado — NÃO alterar paths)

```tsx
import type { CSSProperties } from 'react';
import './RamoGalho.css';

/*
 * O galho de ipê — assinatura botânica da marca (spec §4, versão v5 aprovada).
 * Caule único fluido; 7 folhas simples nos nós da curva; 6 flores-ponto,
 * cada uma na ponta do caule ou de um raminho. Nada flutua.
 */

const FOLHAS = [
  'translate(51 412) rotate(-32)',
  'translate(47 366) scale(-1 1) rotate(-36) scale(0.95)',
  'translate(43 318) rotate(-28)',
  'translate(52 258) scale(-1 1) rotate(-30) scale(0.9)',
  'translate(68 214) scale(-1 1) rotate(-40) scale(0.85)',
  'translate(84 168) rotate(-48) scale(0.8)',
  'translate(90 122) scale(-1 1) rotate(-55) scale(0.68)',
];

const RAMINHOS = [
  'M82 60 C 92 52, 100 44, 106 38',
  'M78 34 C 71 30, 64 26, 59 23',
  'M77 26 C 82 24, 87 23, 91 22',
  'M80 46 C 75 43, 71 41, 67 39',
  'M84 66 C 89 62, 93 58, 96 54',
];

const FLORES: { cx: number; cy: number; r: number; cor: 'ipe' | 'flor' }[] = [
  { cx: 76, cy: 12, r: 5.6, cor: 'ipe' },
  { cx: 59, cy: 23, r: 4, cor: 'ipe' },
  { cx: 91, cy: 22, r: 4.2, cor: 'ipe' },
  { cx: 106, cy: 38, r: 3.4, cor: 'ipe' },
  { cx: 67, cy: 39, r: 2.6, cor: 'flor' },
  { cx: 96, cy: 54, r: 2.4, cor: 'flor' },
];

interface RamoGalhoProps {
  className?: string;
  /** Liga a animação de entrada: caule cresce → folhas abrem → flores pipocam. */
  animado?: boolean;
}

export function RamoGalho({ className, animado = false }: RamoGalhoProps) {
  const classes = ['mkt-galho', animado ? 'mkt-galho--animado' : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <svg className={classes} viewBox="0 0 160 460" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <path
          id="mkt-galho-folha"
          d="M0 0 C 6 -9, 20 -15, 33 -13 C 41 -11.5, 46 -7, 48 -2 C 42 4, 28 7, 16 5 C 8 3.5, 3 2, 0 0 Z"
        />
      </defs>

      <path
        className="mkt-galho__caule"
        pathLength={1}
        d="M44 458 C 66 396, 30 336, 48 272 C 64 214, 92 178, 90 118 C 89 82, 78 48, 76 12"
      />

      {RAMINHOS.map((d, i) => (
        <path
          key={d}
          className="mkt-galho__raminho"
          style={{ '--i': i } as CSSProperties}
          pathLength={1}
          d={d}
        />
      ))}

      {FOLHAS.map((t, i) => (
        <g key={t} transform={t}>
          <use
            href="#mkt-galho-folha"
            className="mkt-galho__folha"
            style={{ '--i': i } as CSSProperties}
          />
        </g>
      ))}

      {FLORES.map((f, i) => (
        <circle
          key={`${f.cx}-${f.cy}`}
          className={`mkt-galho__flor mkt-galho__flor--${f.cor}`}
          style={{ '--i': i } as CSSProperties}
          cx={f.cx}
          cy={f.cy}
          r={f.r}
        />
      ))}
    </svg>
  );
}
```

- [ ] **Step 2: Criar `RamoGalho.css`**

```css
.mkt-galho {
  display: block;
}

.mkt-galho__caule,
.mkt-galho__raminho {
  stroke: var(--mkt-mata);
  stroke-linecap: round;
}

.mkt-galho__caule { stroke-width: 3.6; }
.mkt-galho__raminho { stroke-width: 2; }
.mkt-galho__folha { fill: var(--mkt-samambaia); }
.mkt-galho__flor--ipe { fill: var(--mkt-ipe); }
.mkt-galho__flor--flor { fill: var(--mkt-flor); }

/* Variante para fundos escuros (footer mata) */
.mkt-galho--claro .mkt-galho__caule,
.mkt-galho--claro .mkt-galho__raminho { stroke: var(--mkt-papel); }

/* Entrada em 3 tempos (spec §4) */
.mkt-galho--animado .mkt-galho__caule {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: mkt-galho-crescer 900ms var(--ease-out) forwards;
}

.mkt-galho--animado .mkt-galho__raminho {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: mkt-galho-crescer 400ms var(--ease-out) forwards;
  animation-delay: calc(750ms + var(--i) * 80ms);
}

.mkt-galho--animado .mkt-galho__folha {
  transform: scale(0);
  transform-box: fill-box;
  transform-origin: 0% 50%;
  animation: mkt-galho-abrir 420ms var(--ease-out) forwards;
  animation-delay: calc(350ms + var(--i) * 90ms);
}

.mkt-galho--animado .mkt-galho__flor {
  transform: scale(0);
  transform-box: fill-box;
  transform-origin: center;
  animation: mkt-galho-pipocar 380ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  animation-delay: calc(1100ms + var(--i) * 70ms);
}

@keyframes mkt-galho-crescer {
  to { stroke-dashoffset: 0; }
}

@keyframes mkt-galho-abrir {
  to { transform: scale(1); }
}

@keyframes mkt-galho-pipocar {
  0% { transform: scale(0); }
  70% { transform: scale(1.25); }
  100% { transform: scale(1); }
}

/* Com reduced motion a regra global zera durações; zerar delays também
   para o estado final (galho completo) aparecer de imediato. */
@media (prefers-reduced-motion: reduce) {
  .mkt-galho--animado .mkt-galho__caule,
  .mkt-galho--animado .mkt-galho__raminho,
  .mkt-galho--animado .mkt-galho__folha,
  .mkt-galho--animado .mkt-galho__flor {
    animation-delay: 0ms !important;
  }
}
```

- [ ] **Step 3: Verificação visual**

Adicionar TEMPORARIAMENTE `<RamoGalho animado className="mkt-hero__stem" />` no topo do hero da `HomePage.tsx` (substituindo `<HeroStem />`), rodar `npm run dev` e conferir: caule cresce de baixo pra cima, 7 folhas abrem da base, 6 flores pipocam na ponta, nada flutuando. Emular reduced motion no devtools (Rendering → prefers-reduced-motion) → galho aparece completo e estático. Reverter a troca temporária se a Tarefa 4 ainda não for começar (ou deixar, pois a Tarefa 5/6 reescreve o hero).

Run: `npm run build && npm run lint` — Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/marketing/RamoGalho.tsx frontend/src/components/marketing/RamoGalho.css
git commit -m "feat(frontend): componente RamoGalho — assinatura botânica animada da marca"
```

---

### Task 4: Navegação C — letreiro + barra sticky + menu mobile tela cheia

**Files:**
- Modify: `frontend/src/components/marketing/MarketingHeader.tsx` (reescrever)
- Modify: `frontend/src/styles/marketing.css` (substituir bloco `.mkt-header*` antigo pelos estilos novos; adicionar `.mkt-letreiro*`)

**Interfaces:**
- Consumes: classes da Tarefa 1 (`mkt-btn-carimbo`).
- Produces: `MarketingHeader()` (mesmo nome/uso atual — MarketingLayout não muda).

- [ ] **Step 1: Reescrever `MarketingHeader.tsx`**

```tsx
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

const NAV = [
  { to: '/recursos', label: 'Recursos' },
  { to: '/planos', label: 'Planos' },
  { to: '/exemplos', label: 'Exemplos' },
  { to: '/ajuda', label: 'Ajuda' },
];

const LETREIRO = [
  '✿ Grátis pra sempre — sem cartão',
  'Feito no Brasil',
  'PIX num toque',
  'Links vigiados dia e noite',
];

export function MarketingHeader() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  function navLinkClass({ isActive }: { isActive: boolean }) {
    return isActive ? 'mkt-header__link mkt-header__link--active' : 'mkt-header__link';
  }

  return (
    <header className="mkt-header">
      {/* Letreiro: some ao rolar (o header é sticky com top negativo). */}
      <div className="mkt-letreiro" aria-hidden="true">
        <div className="mkt-letreiro__faixa">
          {[...LETREIRO, ...LETREIRO].map((texto, i) => (
            <span key={i}>{texto}</span>
          ))}
        </div>
      </div>

      <div className="mkt-header__bar">
        <div className="mkt-container mkt-header__row">
          <Link to="/" className="mkt-header__brand" onClick={close}>
            ramo<b aria-hidden="true">.</b>
          </Link>

          <nav
            id="mkt-nav"
            className={open ? 'mkt-header__nav mkt-header__nav--open' : 'mkt-header__nav'}
            aria-label="Navegação principal"
          >
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={navLinkClass} onClick={close}>
                {item.label}
              </NavLink>
            ))}
            <Link to="/entrar" className="mkt-header__link" onClick={close}>
              Entrar
            </Link>
            <Link to="/criar" className="mkt-btn-carimbo mkt-header__cta" onClick={close}>
              Criar meu Ramo
            </Link>
          </nav>

          <button
            type="button"
            className="mkt-header__toggle"
            aria-expanded={open}
            aria-controls="mkt-nav"
            aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setOpen((v) => !v)}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              {open ? (
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
```

- [ ] **Step 2: Estilos — substituir o bloco `.mkt-header*` em `marketing.css`**

```css
/* Nav C — letreiro que some no scroll + barra sticky */
.mkt-header {
  position: sticky;
  top: -29px; /* altura do letreiro: só a barra fica visível ao rolar */
  z-index: 40;
}

.mkt-letreiro {
  background: var(--mkt-mata);
  color: var(--mkt-flor);
  overflow: hidden;
  height: 29px;
  display: flex;
  align-items: center;
}

.mkt-letreiro__faixa {
  display: flex;
  gap: 40px;
  width: max-content;
  padding-right: 40px;
  font-family: var(--mkt-font-mono);
  font-size: 0.66rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
  animation: mkt-letreiro-rolar 30s linear infinite;
}

.mkt-letreiro:hover .mkt-letreiro__faixa {
  animation-play-state: paused;
}

@keyframes mkt-letreiro-rolar {
  to { transform: translateX(-50%); }
}

.mkt-header__bar {
  background: var(--mkt-papel);
  border-bottom: 1.5px solid var(--mkt-mata);
}

.mkt-header__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-height: 60px;
}

.mkt-header__brand {
  font-family: var(--mkt-font-serif);
  font-style: italic;
  font-size: 1.5rem;
  color: var(--mkt-mata);
  text-decoration: none;
}

.mkt-header__brand b {
  color: var(--mkt-ipe);
  font-style: normal;
}

.mkt-header__nav {
  display: flex;
  align-items: center;
  gap: var(--space-5);
}

.mkt-header__link {
  font-family: var(--mkt-font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--mkt-mata);
  text-decoration: none;
}

.mkt-header__link:hover {
  text-decoration: underline;
  text-decoration-color: var(--mkt-ipe);
  text-decoration-thickness: 2px;
  text-underline-offset: 5px;
}

.mkt-header__link--active {
  text-decoration: underline;
  text-decoration-color: var(--mkt-ipe);
  text-decoration-thickness: 2px;
  text-underline-offset: 5px;
}

.mkt-header__cta {
  padding: 9px 18px;
  font-size: 0.8rem;
}

.mkt-header__toggle {
  display: none;
  background: none;
  border: 1.5px solid var(--mkt-mata);
  padding: 8px;
  cursor: pointer;
  color: var(--mkt-mata);
}

/* Mobile: menu tela cheia mata com tipografia gigante (spec §6) */
@media (max-width: 780px) {
  .mkt-header__toggle {
    display: inline-flex;
    position: relative;
    z-index: 60;
  }

  .mkt-header__nav {
    display: none;
  }

  .mkt-header__nav--open {
    display: flex;
    position: fixed;
    inset: 0;
    z-index: 50;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: var(--space-5);
    padding: var(--space-6);
    background: var(--mkt-mata);
  }

  .mkt-header__nav--open .mkt-header__link {
    font-family: var(--mkt-font-display);
    font-size: clamp(1.8rem, 9vw, 2.6rem);
    letter-spacing: -0.01em;
    color: var(--mkt-papel);
  }

  .mkt-header__nav--open .mkt-header__cta {
    margin-top: var(--space-4);
    font-size: 1rem;
  }

  /* Toggle precisa continuar visível sobre o menu mata */
  .mkt-header__nav--open ~ .mkt-header__toggle,
  .mkt-header:has(.mkt-header__nav--open) .mkt-header__toggle {
    color: var(--mkt-papel);
    border-color: var(--mkt-papel);
  }
}
```

- [ ] **Step 3: Verificação visual**

`npm run dev`: letreiro rola devagar e pausa no hover; ao rolar a página o letreiro sai de cena e a barra papel com borda mata fica fixa; logo "ramo." serif itálico com ponto rosa; links mono caixa alta com sublinhado rosa no ativo; em viewport ≤780px o menu abre em tela cheia mata com itens Archivo Black. Reduced motion → letreiro parado.

Run: `npm run build && npm run lint` — Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/marketing/MarketingHeader.tsx frontend/src/styles/marketing.css
git commit -m "feat(frontend): nav Ipê Cartaz — letreiro, barra sticky e menu mobile tela cheia"
```

---

### Task 5: Footer mata com galho deitado

**Files:**
- Modify: `frontend/src/components/marketing/MarketingFooter.tsx`
- Modify: `frontend/src/styles/marketing.css` (substituir bloco `.mkt-footer*`)

**Interfaces:**
- Consumes: `RamoGalho` (Tarefa 3, com `mkt-galho--claro`).

- [ ] **Step 1: Reescrever `MarketingFooter.tsx`**

```tsx
import { Link } from 'react-router-dom';
import { RamoGalho } from './RamoGalho';

export function MarketingFooter() {
  return (
    <footer className="mkt-footer">
      <div className="mkt-footer__galho" aria-hidden="true">
        <RamoGalho className="mkt-galho--claro" />
      </div>
      <div className="mkt-container">
        <div className="mkt-footer__grid">
          <div>
            <p className="mkt-footer__brand">
              ramo<b aria-hidden="true">.</b>
            </p>
            <p>Seus links num só ramo.</p>
          </div>
          <div className="mkt-footer__col">
            <h3>Produto</h3>
            <ul>
              <li><Link to="/recursos">Recursos</Link></li>
              <li><Link to="/planos">Planos</Link></li>
              <li><Link to="/exemplos">Exemplos</Link></li>
              <li><Link to="/ajuda">Ajuda</Link></li>
            </ul>
          </div>
          <div className="mkt-footer__col">
            <h3>Conta</h3>
            <ul>
              <li><Link to="/entrar">Entrar</Link></li>
              <li><Link to="/criar">Criar meu Ramo</Link></li>
            </ul>
          </div>
          <div className="mkt-footer__col">
            <h3>Exemplo</h3>
            <ul>
              <li><Link to="/cafejardim">Página do Café Jardim</Link></li>
            </ul>
          </div>
        </div>
        <p className="mkt-footer__note">
          <span className="mkt-selo mkt-footer__selo">Feito no Brasil ✿</span>
        </p>
      </div>
    </footer>
  );
}
```

- [ ] **Step 2: Estilos — substituir bloco `.mkt-footer*` em `marketing.css`**

```css
.mkt-footer {
  background: var(--mkt-mata);
  color: var(--mkt-papel);
  padding-block: 0 var(--space-7);
  overflow: hidden;
}

/* Galho deitado como divisor decorativo no topo do bloco */
.mkt-footer__galho {
  position: relative;
  height: 120px;
  margin-bottom: var(--space-6);
}

.mkt-footer__galho .mkt-galho {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 110px;
  transform: translate(-50%, -50%) rotate(90deg);
  opacity: 0.9;
}

.mkt-footer__brand {
  font-family: var(--mkt-font-serif);
  font-style: italic;
  font-size: 1.6rem;
  margin: 0 0 var(--space-2);
}

.mkt-footer__brand b {
  color: var(--mkt-ipe);
  font-style: normal;
}

.mkt-footer__grid {
  display: grid;
  grid-template-columns: 2fr repeat(3, 1fr);
  gap: var(--space-6);
}

.mkt-footer__col h3 {
  font-family: var(--mkt-font-mono);
  font-size: 0.7rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--mkt-flor);
  margin: 0 0 var(--space-3);
}

.mkt-footer__col ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--space-2);
}

.mkt-footer__col a {
  color: var(--mkt-papel);
  text-decoration: none;
}

.mkt-footer__col a:hover {
  text-decoration: underline;
  text-decoration-color: var(--mkt-ipe);
  text-underline-offset: 4px;
}

.mkt-footer__note {
  margin-top: var(--space-6);
}

.mkt-footer__selo {
  background: var(--mkt-mata);
  color: var(--mkt-papel);
  border-color: var(--mkt-papel);
}

@media (max-width: 780px) {
  .mkt-footer__grid {
    grid-template-columns: 1fr 1fr;
  }
}
```

- [ ] **Step 3: Verificar e commitar**

`npm run dev`: footer mata, galho claro deitado centralizado no topo do bloco, colunas com títulos mono flor, selo "Feito no Brasil ✿". `npm run build && npm run lint` → PASS.

```bash
git add frontend/src/components/marketing/MarketingFooter.tsx frontend/src/styles/marketing.css
git commit -m "feat(frontend): footer Ipê Cartaz com galho deitado"
```

---

### Task 6: Hero + marquee — abertura da home

**Files:**
- Create: `frontend/src/components/marketing/MarqueeFaixa.tsx`
- Modify: `frontend/src/pages/marketing/HomePage.tsx` (hero e marquee; resto da home migra nas Tarefas 8–9)
- Modify: `frontend/src/styles/marketing.css` (substituir `.mkt-hero*`, `.mkt-claim*`; adicionar `.mkt-marquee*`)

**Interfaces:**
- Consumes: `RamoGalho`, classes da Tarefa 1, `ClaimLinkField` (lógica inalterada).
- Produces: `MarqueeFaixa({ itens }: { itens: string[] })`.

- [ ] **Step 1: Criar `MarqueeFaixa.tsx`**

```tsx
/** Faixa-marquee de palavras em Archivo Black (spec §8, bloco entre hero e cena-mestra). */
export function MarqueeFaixa({ itens }: { itens: string[] }) {
  const sequencia = [...itens, ...itens];
  return (
    <div className="mkt-marquee" aria-hidden="true">
      <div className="mkt-marquee__faixa">
        {sequencia.map((item, i) => (
          <span key={i}>
            {item} <b>✿</b>
          </span>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Reescrever o hero em `HomePage.tsx`**

Remover `HeroStem` e o array `FEATURE_PREVIEW` antigos. O hero vira:

```tsx
import { usePageTitle } from '../../hooks/usePageTitle';
import { ClaimLinkField } from '../../components/marketing/ClaimLinkField';
import { RamoGalho } from '../../components/marketing/RamoGalho';
import { MarqueeFaixa } from '../../components/marketing/MarqueeFaixa';

export function HomePage() {
  usePageTitle('Ramo — seus links num só ramo');

  return (
    <>
      <section className="mkt-hero">
        <div className="mkt-blob mkt-blob--ipe mkt-hero__blob1" aria-hidden="true" />
        <div className="mkt-blob mkt-blob--flor mkt-hero__blob2" aria-hidden="true" />
        <RamoGalho animado className="mkt-hero__galho" />
        <div className="mkt-container mkt-hero__inner">
          <p className="mkt-eyebrow2">Link na bio · feito no Brasil</p>
          <h1 className="mkt-display mkt-hero__title">
            Seus links num só <em>ramo</em>.
          </h1>
          <p className="mkt-hero__lead">
            Uma página com a sua cara: PIX num toque, horários com “aberto agora”, salvar
            contato e links vigiados dia e noite.
          </p>
          <div className="mkt-chips mkt-hero__chips">
            <span className="mkt-chip mkt-chip--cheia">⚡ PIX num toque</span>
            <span className="mkt-chip">● Aberto agora</span>
            <span className="mkt-chip">✓ Links vigiados</span>
          </div>
          <ClaimLinkField />
        </div>
        <span className="mkt-selo mkt-hero__selo">Grátis pra sempre ✿</span>
      </section>

      <MarqueeFaixa
        itens={['PIX num toque', 'Aberto agora', 'QR Code', 'Salvar contato', 'Sem cookies']}
      />

      {/* Blocos 02–10 entram nas Tarefas 7–9 */}
    </>
  );
}
```

(As seções antigas de recursos/planos podem permanecer temporariamente abaixo do marquee até as Tarefas 8–9 — o site continua navegável durante a migração.)

- [ ] **Step 3: Estilos — substituir `.mkt-hero*`/`.mkt-claim*` e adicionar `.mkt-marquee*`**

```css
.mkt-hero {
  position: relative;
  overflow: hidden;
  padding-block: clamp(72px, 12vw, 130px);
  background: var(--mkt-papel);
  color: var(--mkt-mata);
}

.mkt-hero__blob1 { right: -90px; top: -100px; width: 340px; height: 340px; }
.mkt-hero__blob2 { right: 140px; bottom: -120px; width: 250px; height: 250px; }

.mkt-hero__galho {
  position: absolute;
  left: clamp(4px, 2vw, 28px);
  top: 12px;
  width: clamp(90px, 10vw, 150px);
  height: auto;
  z-index: 1;
}

.mkt-hero__inner {
  position: relative;
  z-index: 2;
  padding-left: clamp(96px, 12vw, 170px);
}

.mkt-hero__title {
  font-size: clamp(2.4rem, 6.5vw, 4.4rem);
  max-width: 14ch;
  margin-bottom: var(--space-4);
}

.mkt-hero__lead {
  font-size: 1.05rem;
  max-width: 46ch;
  margin: 0 0 var(--space-4);
}

.mkt-hero__chips { margin-bottom: var(--space-5); }

.mkt-hero__selo {
  position: absolute;
  right: clamp(16px, 4vw, 48px);
  bottom: 30px;
  z-index: 2;
  opacity: 0;
  animation: mkt-selo-carimbar 400ms var(--ease-out) 1300ms forwards;
}

@keyframes mkt-selo-carimbar {
  0% { opacity: 0; transform: rotate(3deg) scale(1.4); }
  100% { opacity: 1; transform: rotate(3deg) scale(1); }
}

/* Campo de claim: prefixo mono + botão carimbo */
.mkt-claim { max-width: 560px; }

.mkt-claim__row {
  display: flex;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.mkt-claim__field {
  flex: 1;
  min-width: 240px;
  display: flex;
  align-items: center;
  background: var(--mkt-papel-claro);
  border: 1.5px solid var(--mkt-mata);
  padding-inline: 14px;
}

.mkt-claim__prefix {
  font-family: var(--mkt-font-mono);
  font-size: 0.85rem;
  color: var(--mkt-ipe-profundo);
}

.mkt-claim__input {
  flex: 1;
  border: none;
  background: transparent;
  padding: 13px 4px;
  font-family: var(--mkt-font-mono);
  font-size: 0.9rem;
  color: var(--mkt-mata);
}

.mkt-claim__input:focus { outline: none; }
.mkt-claim__field:focus-within { border-color: var(--mkt-ipe); box-shadow: 2px 2px 0 var(--mkt-ipe); }

.mkt-claim__error {
  font-size: var(--text-small);
  color: var(--mkt-ipe-profundo);
  margin: var(--space-2) 0 0;
}

/* O botão dentro do claim vira carimbo (trocar classe no ClaimLinkField) */

/* Marquee */
.mkt-marquee {
  background: var(--mkt-mata);
  color: var(--mkt-papel);
  overflow: hidden;
  padding-block: 14px;
  border-block: 1.5px solid var(--mkt-mata);
}

.mkt-marquee__faixa {
  display: flex;
  gap: 48px;
  width: max-content;
  padding-right: 48px;
  font-family: var(--mkt-font-display);
  font-size: 1.15rem;
  text-transform: uppercase;
  letter-spacing: 0.02em;
  white-space: nowrap;
  animation: mkt-letreiro-rolar 34s linear infinite;
}

.mkt-marquee__faixa b { color: var(--mkt-flor); font-weight: 400; }

.mkt-marquee:hover .mkt-marquee__faixa { animation-play-state: paused; }

@media (max-width: 780px) {
  .mkt-hero__galho { display: none; }
  .mkt-hero__inner { padding-left: 0; }
}
```

Em `ClaimLinkField.tsx`, trocar a classe do botão de `mkt-btn mkt-btn--primary` para `mkt-btn-carimbo` e o rótulo para `Garantir meu link`.

- [ ] **Step 4: Verificar e commitar**

`npm run dev`: hero com galho animado à esquerda, headline gigante com "ramo" serif rosa, chips (1 preenchida), claim com prefixo `ramo.bio/`, selo carimbando após ~1.3s, blobs cortados na borda; marquee mata rolando. Mobile: galho some, layout 1 coluna. `npm run build && npm run lint` → PASS.

```bash
git add frontend/src/pages/marketing/HomePage.tsx frontend/src/components/marketing/MarqueeFaixa.tsx frontend/src/components/marketing/ClaimLinkField.tsx frontend/src/styles/marketing.css
git commit -m "feat(frontend): hero e marquee Ipê Cartaz na home"
```

---

### Task 7: Cena-mestra — "a página que se monta" (scroll-driven)

**Files:**
- Create: `frontend/src/components/marketing/CenaMontagem.tsx`
- Create: `frontend/src/components/marketing/CenaMontagem.css`
- Modify: `frontend/src/pages/marketing/HomePage.tsx` (inserir `<CenaMontagem />` após o marquee)

**Interfaces:**
- Consumes: `usePrefersReducedMotion` (Tarefa 2).
- Produces: `CenaMontagem()` — seção mata de 260vh com viewport sticky; 5 estágios (0 avatar, 1 caule, 2 links, 3 badge, 4 tema) via `data-stage`.

- [ ] **Step 1: Criar `CenaMontagem.tsx`**

```tsx
import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import './CenaMontagem.css';

const ETAPAS = [
  'Comece com seu nome e sua foto',
  'O caule conecta seus links',
  'Adicione links, PIX e contato',
  'Horários acendem o “aberto agora”',
  'Escolha o tema com a sua cara',
];

/**
 * Cena-mestra (spec §8, bloco 02): um celular estilizado onde a página
 * se monta conforme o usuário rola. NÃO usa o PageRenderer — é uma
 * ilustração da ideia, não a página real.
 */
export function CenaMontagem() {
  const wrapRef = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(0);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) {
      setStage(4);
      return;
    }
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = wrapRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const total = rect.height - window.innerHeight;
        if (total <= 0) return;
        const progresso = Math.min(1, Math.max(0, -rect.top / total));
        setStage(Math.min(4, Math.floor(progresso * 5)));
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [reduced]);

  return (
    <section ref={wrapRef} className="mkt-montagem" aria-label="Como uma página Ramo se monta">
      <div className="mkt-montagem__palco" data-stage={stage}>
        <div className="mkt-container mkt-montagem__grid">
          <div className="mkt-montagem__texto">
            <p className="mkt-eyebrow2">Sua página em minutos</p>
            <h2 className="mkt-display mkt-montagem__titulo">
              Ela se monta <em>sozinha</em>.
            </h2>
            <ol className="mkt-montagem__etapas">
              {ETAPAS.map((etapa, i) => (
                <li key={etapa} className={i <= stage ? 'mkt-montagem__etapa mkt-montagem__etapa--ativa' : 'mkt-montagem__etapa'}>
                  {etapa}
                </li>
              ))}
            </ol>
          </div>

          <div className="mkt-montagem__fone" aria-hidden="true">
            <div className="mkt-montagem__tela">
              <span className="mkt-montagem__avatar" />
              <span className="mkt-montagem__nome" />
              <svg className="mkt-montagem__caule" viewBox="0 0 20 200" fill="none">
                <path d="M10 196 C 14 150, 6 110, 10 60 C 12 30, 10 14, 10 4" pathLength={1} />
              </svg>
              <span className="mkt-montagem__link mkt-montagem__link--1" />
              <span className="mkt-montagem__link mkt-montagem__link--2" />
              <span className="mkt-montagem__link mkt-montagem__link--3" />
              <span className="mkt-montagem__badge">● aberto agora</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Criar `CenaMontagem.css`**

```css
.mkt-montagem {
  height: 260vh;
  background: var(--mkt-mata);
  color: var(--mkt-papel);
}

.mkt-montagem__palco {
  position: sticky;
  top: 0;
  min-height: 100vh;
  display: flex;
  align-items: center;
  overflow: hidden;
}

.mkt-montagem__grid {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: var(--space-7);
  align-items: center;
}

.mkt-montagem__titulo { font-size: clamp(1.9rem, 4.5vw, 3rem); margin-bottom: var(--space-5); }

.mkt-montagem__etapas {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--space-3);
  font-family: var(--mkt-font-mono);
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.mkt-montagem__etapa {
  opacity: 0.35;
  transition: opacity var(--dur-base) var(--ease-out);
}

.mkt-montagem__etapa::before {
  content: '✿ ';
  color: var(--mkt-flor);
}

.mkt-montagem__etapa--ativa { opacity: 1; }

/* Celular estilizado */
.mkt-montagem__fone {
  width: 250px;
  border: 3px solid var(--mkt-papel);
  border-radius: 32px;
  padding: 12px;
  background: color-mix(in srgb, var(--mkt-papel) 8%, transparent);
}

.mkt-montagem__tela {
  position: relative;
  background: var(--mkt-papel);
  border-radius: 20px;
  height: 430px;
  padding: 26px 20px;
  overflow: hidden;
  transition: background 500ms var(--ease-out);
}

.mkt-montagem__avatar {
  display: block;
  width: 56px;
  height: 56px;
  margin-inline: auto;
  border-radius: 999px;
  background: var(--mkt-samambaia);
  border: 2px solid var(--mkt-ipe);
  opacity: 0;
  transform: scale(0.4);
  transition: opacity 400ms var(--ease-out), transform 400ms var(--ease-out);
}

.mkt-montagem__nome {
  display: block;
  width: 90px;
  height: 10px;
  margin: 10px auto 18px;
  border-radius: 5px;
  background: var(--mkt-mata);
  opacity: 0;
  transition: opacity 400ms var(--ease-out) 100ms;
}

.mkt-montagem__caule {
  position: absolute;
  left: 26px;
  top: 130px;
  width: 14px;
  height: 240px;
}

.mkt-montagem__caule path {
  stroke: var(--mkt-samambaia);
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset 700ms var(--ease-out);
}

.mkt-montagem__link {
  display: block;
  height: 40px;
  margin: 0 0 12px 30px;
  border-radius: 12px;
  background: var(--mkt-papel-claro);
  border: 1.5px solid var(--mkt-mata);
  opacity: 0;
  transform: translateY(-14px);
  transition: opacity 350ms var(--ease-out), transform 350ms var(--ease-out);
}

.mkt-montagem__link--1 { margin-top: 132px; transition-delay: 0ms; }
.mkt-montagem__link--2 { transition-delay: 90ms; }
.mkt-montagem__link--3 { transition-delay: 180ms; }

.mkt-montagem__badge {
  position: absolute;
  top: 96px;
  left: 50%;
  transform: translateX(-50%) scale(0);
  font-family: var(--mkt-font-mono);
  font-size: 0.55rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  background: var(--mkt-flor);
  color: var(--mkt-mata);
  padding: 3px 10px;
  border-radius: 999px;
  transition: transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

/* Estágios */
[data-stage='0'] .mkt-montagem__avatar,
[data-stage='1'] .mkt-montagem__avatar,
[data-stage='2'] .mkt-montagem__avatar,
[data-stage='3'] .mkt-montagem__avatar,
[data-stage='4'] .mkt-montagem__avatar { opacity: 1; transform: scale(1); }

[data-stage='0'] .mkt-montagem__nome,
[data-stage='1'] .mkt-montagem__nome,
[data-stage='2'] .mkt-montagem__nome,
[data-stage='3'] .mkt-montagem__nome,
[data-stage='4'] .mkt-montagem__nome { opacity: 1; }

[data-stage='1'] .mkt-montagem__caule path,
[data-stage='2'] .mkt-montagem__caule path,
[data-stage='3'] .mkt-montagem__caule path,
[data-stage='4'] .mkt-montagem__caule path { stroke-dashoffset: 0; }

[data-stage='2'] .mkt-montagem__link,
[data-stage='3'] .mkt-montagem__link,
[data-stage='4'] .mkt-montagem__link { opacity: 1; transform: translateY(0); }

[data-stage='3'] .mkt-montagem__badge,
[data-stage='4'] .mkt-montagem__badge { transform: translateX(-50%) scale(1); }

/* Estágio 4: o tema troca (fundo da tela escurece, cartões clareiam) */
[data-stage='4'] .mkt-montagem__tela { background: #14231a; }
[data-stage='4'] .mkt-montagem__link { background: color-mix(in srgb, var(--mkt-papel) 12%, transparent); border-color: var(--mkt-samambaia); }
[data-stage='4'] .mkt-montagem__nome { background: var(--mkt-papel); }

@media (max-width: 780px) {
  .mkt-montagem { height: 300vh; }
  .mkt-montagem__grid { grid-template-columns: 1fr; justify-items: center; gap: var(--space-5); }
}

@media (prefers-reduced-motion: reduce) {
  .mkt-montagem { height: auto; }
  .mkt-montagem__palco { position: static; min-height: 0; padding-block: var(--space-7); }
}
```

- [ ] **Step 3: Verificar e commitar**

`npm run dev`: ao rolar a seção mata, o palco fica preso e a página se monta em 5 etapas sincronizadas com a lista à esquerda; reduced motion → seção estática já montada (stage 4), sem altura extra. `npm run build && npm run lint` → PASS.

```bash
git add frontend/src/components/marketing/CenaMontagem.tsx frontend/src/components/marketing/CenaMontagem.css frontend/src/pages/marketing/HomePage.tsx
git commit -m "feat(frontend): cena-mestra scroll-driven — a página que se monta"
```

---

### Task 8: Cartazes de recurso — componente + 4 cenas

**Files:**
- Create: `frontend/src/components/marketing/Cartaz.tsx`
- Create: `frontend/src/components/marketing/CartazCenas.tsx`
- Create: `frontend/src/components/marketing/CartazCenas.css`
- Modify: `frontend/src/pages/marketing/HomePage.tsx` (inserir os 4 cartazes após a CenaMontagem; remover as seções antigas de FEATURE_PREVIEW/planos que sobraram)
- Modify: `frontend/src/styles/marketing.css` (adicionar `.mkt-cartaz__grid` etc.)

**Interfaces:**
- Consumes: `useInViewOnce`, classes `mkt-cartaz--*` (Tarefa 1).
- Produces: `Cartaz({ cor, eyebrow, titulo, texto, cena, invertido? })` com `cor: 'papel' | 'mata' | 'amarelo' | 'rosa'`; cenas `CenaPix`, `CenaAbertoAgora`, `CenaGuardiao`, `CenaMetricas` (todas `aria-hidden`, animam quando o pai ganha `.mkt-cartaz--visivel`).

- [ ] **Step 1: Criar `Cartaz.tsx`**

```tsx
import type { ReactNode } from 'react';
import { useInViewOnce } from '../../hooks/useInViewOnce';

interface CartazProps {
  cor: 'papel' | 'mata' | 'amarelo' | 'rosa';
  eyebrow: string;
  titulo: ReactNode;
  texto: string;
  cena: ReactNode;
  invertido?: boolean;
}

/** Seção-cartaz meia-tela texto / meia-tela cena (spec §8, blocos 03–06). */
export function Cartaz({ cor, eyebrow, titulo, texto, cena, invertido = false }: CartazProps) {
  const { ref, inView } = useInViewOnce<HTMLElement>();
  const classes = [
    'mkt-cartaz',
    `mkt-cartaz--${cor}`,
    inView ? 'mkt-cartaz--visivel' : '',
    invertido ? 'mkt-cartaz--invertido' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section ref={ref} className={classes}>
      <div className="mkt-container mkt-cartaz__grid">
        <div className="mkt-cartaz__texto">
          <p className="mkt-eyebrow2">{eyebrow}</p>
          <h2 className="mkt-display mkt-cartaz__titulo">{titulo}</h2>
          <p className="mkt-cartaz__lead">{texto}</p>
        </div>
        <div className="mkt-cartaz__cena">{cena}</div>
      </div>
    </section>
  );
}
```

Estilos (marketing.css):

```css
.mkt-cartaz__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-7);
  align-items: center;
}

.mkt-cartaz--invertido .mkt-cartaz__texto { order: 2; }
.mkt-cartaz--invertido .mkt-cartaz__cena { order: 1; }

.mkt-cartaz__titulo { font-size: clamp(1.9rem, 4.5vw, 3rem); margin-bottom: var(--space-4); }
.mkt-cartaz__lead { font-size: 1.02rem; max-width: 44ch; margin: 0; }

@media (max-width: 780px) {
  .mkt-cartaz__grid { grid-template-columns: 1fr; }
  .mkt-cartaz--invertido .mkt-cartaz__texto { order: 1; }
  .mkt-cartaz--invertido .mkt-cartaz__cena { order: 2; }
}
```

- [ ] **Step 2: Criar `CartazCenas.tsx`** (4 cenas; todas decorativas)

```tsx
import type { CSSProperties } from 'react';
import './CartazCenas.css';

/** Cena PIX: botão é "pressionado", toast sobe, flor pula (cartaz amarelo). */
export function CenaPix() {
  return (
    <div className="cena cena-pix" aria-hidden="true">
      <div className="cena-pix__cartao">
        <span className="cena-pix__rotulo">PIX · Chave</span>
        <span className="cena-pix__chave">cafe@jardim.com.br</span>
        <span className="cena-pix__botao">Copiar chave PIX</span>
      </div>
      <div className="cena-pix__toast">Chave copiada ✓</div>
      <span className="cena-pix__flor">✿</span>
    </div>
  );
}

/** Cena Aberto agora: ponteiro do relógio gira, badge vira, link sobe (cartaz papel). */
export function CenaAbertoAgora() {
  return (
    <div className="cena cena-aberto" aria-hidden="true">
      <svg className="cena-aberto__relogio" viewBox="0 0 80 80" fill="none">
        <circle cx="40" cy="40" r="34" stroke="currentColor" strokeWidth="3" />
        <line className="cena-aberto__ponteiro" x1="40" y1="40" x2="40" y2="16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <line x1="40" y1="40" x2="56" y2="40" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div className="cena-aberto__pagina">
        <span className="cena-aberto__badge">
          <span className="cena-aberto__badge-face cena-aberto__badge-face--fechado">● fechado</span>
          <span className="cena-aberto__badge-face cena-aberto__badge-face--aberto">● aberto agora</span>
        </span>
        <span className="cena-aberto__link cena-aberto__link--destaque">Cardápio de hoje</span>
        <span className="cena-aberto__link" />
        <span className="cena-aberto__link" />
      </div>
    </div>
  );
}

/** Cena Guardião: radar varre a lista, um link cai, alerta acende (cartaz rosa). */
export function CenaGuardiao() {
  return (
    <div className="cena cena-guardiao" aria-hidden="true">
      <div className="cena-guardiao__lista">
        <span className="cena-guardiao__item">meusite.com.br <b>200</b></span>
        <span className="cena-guardiao__item cena-guardiao__item--cai">promo-antiga.com <b>404</b></span>
        <span className="cena-guardiao__item">instagram.com/cafe <b>200</b></span>
        <span className="cena-guardiao__varredura" />
      </div>
      <div className="cena-guardiao__alerta">⚠ Um link saiu do ar — avisamos você</div>
    </div>
  );
}

/** Cena Métricas: barras crescem, selo LGPD carimba (cartaz mata). */
export function CenaMetricas() {
  const barras = [34, 58, 42, 76, 64, 90, 71];
  return (
    <div className="cena cena-metricas" aria-hidden="true">
      <div className="cena-metricas__grafico">
        {barras.map((altura, i) => (
          <span
            key={i}
            className="cena-metricas__barra"
            style={{ '--altura': `${altura}%`, '--i': i } as CSSProperties}
          />
        ))}
      </div>
      <span className="mkt-selo cena-metricas__selo">LGPD de fábrica — zero cookies</span>
    </div>
  );
}
```

- [ ] **Step 3: Criar `CartazCenas.css`** (animações disparadas por `.mkt-cartaz--visivel`)

```css
.cena { position: relative; max-width: 420px; margin-inline: auto; }

/* ---- PIX ---- */
.cena-pix__cartao {
  display: grid;
  gap: 10px;
  background: var(--mkt-papel);
  border: 2px solid var(--mkt-mata);
  padding: 22px;
  box-shadow: 6px 6px 0 var(--mkt-mata);
}

.cena-pix__rotulo { font-family: var(--mkt-font-mono); font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--mkt-ipe-profundo); }
.cena-pix__chave { font-family: var(--mkt-font-mono); font-size: 0.95rem; color: var(--mkt-mata); }

.cena-pix__botao {
  justify-self: start;
  background: var(--mkt-mata);
  color: var(--mkt-papel);
  font-weight: 700;
  font-size: 0.85rem;
  padding: 10px 18px;
}

.mkt-cartaz--visivel .cena-pix__botao { animation: cena-pix-apertar 360ms var(--ease-out) 500ms; }

.cena-pix__toast {
  position: absolute;
  right: -8px;
  bottom: -18px;
  background: var(--mkt-mata);
  color: var(--mkt-flor);
  font-family: var(--mkt-font-mono);
  font-size: 0.7rem;
  padding: 8px 14px;
  opacity: 0;
  transform: translateY(10px);
}

.mkt-cartaz--visivel .cena-pix__toast { animation: cena-subir 350ms var(--ease-out) 950ms forwards; }

.cena-pix__flor {
  position: absolute;
  top: -16px;
  left: -10px;
  font-size: 1.6rem;
  color: var(--mkt-ipe);
  opacity: 0;
  transform: scale(0);
}

.mkt-cartaz--visivel .cena-pix__flor { animation: cena-pipocar 380ms cubic-bezier(0.34, 1.56, 0.64, 1) 1250ms forwards; }

@keyframes cena-pix-apertar { 50% { transform: scale(0.94); } }
@keyframes cena-subir { to { opacity: 1; transform: translateY(0); } }
@keyframes cena-pipocar { 0% { opacity: 0; transform: scale(0); } 70% { opacity: 1; transform: scale(1.25); } 100% { opacity: 1; transform: scale(1); } }

/* ---- Aberto agora ---- */
.cena-aberto { display: flex; gap: var(--space-5); align-items: center; }
.cena-aberto__relogio { width: 80px; flex-shrink: 0; color: var(--mkt-mata); }
.cena-aberto__ponteiro { transform-origin: 40px 40px; }
.mkt-cartaz--visivel .cena-aberto__ponteiro { animation: cena-relogio 900ms var(--ease-out) 300ms forwards; }
@keyframes cena-relogio { to { transform: rotate(120deg); } }

.cena-aberto__pagina { flex: 1; display: grid; gap: 10px; background: var(--mkt-papel-claro); border: 2px solid var(--mkt-mata); padding: 18px; }

.cena-aberto__badge { position: relative; justify-self: center; height: 24px; width: 130px; }
.cena-aberto__badge-face {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--mkt-font-mono);
  font-size: 0.6rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  border-radius: 999px;
  backface-visibility: hidden;
  transition: transform 500ms var(--ease-out) 800ms;
}
.cena-aberto__badge-face--fechado { background: var(--mkt-mata); color: var(--mkt-papel); }
.cena-aberto__badge-face--aberto { background: var(--mkt-flor); color: var(--mkt-mata); transform: rotateX(180deg); }
.mkt-cartaz--visivel .cena-aberto__badge-face--fechado { transform: rotateX(-180deg); }
.mkt-cartaz--visivel .cena-aberto__badge-face--aberto { transform: rotateX(0deg); }

.cena-aberto__link { display: block; height: 36px; border: 1.5px solid var(--mkt-mata); border-radius: 10px; background: var(--mkt-papel); }
.cena-aberto__link--destaque {
  display: flex;
  align-items: center;
  padding-inline: 14px;
  font-weight: 700;
  font-size: 0.85rem;
  color: var(--mkt-mata);
  border-color: var(--mkt-ipe);
  order: 3;
  transition: order 0s 1400ms;
}
.mkt-cartaz--visivel .cena-aberto__link--destaque { order: 0; animation: cena-subir 400ms var(--ease-out) 1400ms backwards; }

/* ---- Guardião (fundo ipê-profundo) ---- */
.cena-guardiao__lista { position: relative; display: grid; gap: 10px; background: var(--mkt-papel); border: 2px solid var(--mkt-mata); padding: 18px; overflow: hidden; }
.cena-guardiao__item {
  display: flex;
  justify-content: space-between;
  font-family: var(--mkt-font-mono);
  font-size: 0.75rem;
  color: var(--mkt-mata);
  border: 1.5px solid var(--mkt-samambaia);
  border-radius: 8px;
  padding: 9px 12px;
}
.cena-guardiao__item b { font-weight: 700; }
.mkt-cartaz--visivel .cena-guardiao__item--cai { animation: cena-guardiao-cair 400ms var(--ease-out) 1100ms forwards; }
@keyframes cena-guardiao-cair { to { border-color: var(--mkt-ipe-profundo); color: var(--mkt-ipe-profundo); transform: rotate(-1deg); } }

.cena-guardiao__varredura {
  position: absolute;
  inset-inline: 0;
  top: -20%;
  height: 30px;
  background: color-mix(in srgb, var(--mkt-flor) 40%, transparent);
  opacity: 0;
}
.mkt-cartaz--visivel .cena-guardiao__varredura { animation: cena-guardiao-varrer 1000ms linear 200ms; }
@keyframes cena-guardiao-varrer { 0% { opacity: 1; top: -12%; } 100% { opacity: 1; top: 108%; } }

.cena-guardiao__alerta {
  margin-top: 14px;
  background: var(--mkt-mata);
  color: var(--mkt-flor);
  font-family: var(--mkt-font-mono);
  font-size: 0.72rem;
  padding: 10px 14px;
  opacity: 0;
  transform: translateY(8px);
}
.mkt-cartaz--visivel .cena-guardiao__alerta { animation: cena-subir 350ms var(--ease-out) 1550ms forwards; }

/* ---- Métricas (fundo mata) ---- */
.cena-metricas__grafico {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  height: 180px;
  padding: 18px;
  background: color-mix(in srgb, var(--mkt-papel) 8%, transparent);
  border: 1.5px solid var(--mkt-samambaia);
}
.cena-metricas__barra {
  flex: 1;
  height: 0;
  background: var(--mkt-samambaia);
  border-radius: 4px 4px 0 0;
}
.cena-metricas__barra:nth-child(6) { background: var(--mkt-ipe); }
.mkt-cartaz--visivel .cena-metricas__barra {
  animation: cena-metricas-crescer 600ms var(--ease-out) forwards;
  animation-delay: calc(200ms + var(--i) * 90ms);
}
@keyframes cena-metricas-crescer { to { height: var(--altura); } }

.cena-metricas__selo {
  position: absolute;
  right: -10px;
  bottom: -14px;
  opacity: 0;
}
.mkt-cartaz--visivel .cena-metricas__selo { animation: cena-pipocar 380ms cubic-bezier(0.34, 1.56, 0.64, 1) 1100ms forwards; }

/* Reduced motion: estados finais imediatos */
@media (prefers-reduced-motion: reduce) {
  .cena * { animation-delay: 0ms !important; transition-delay: 0ms !important; }
  .cena-metricas__barra { height: var(--altura); }
  .cena-pix__toast, .cena-pix__flor, .cena-guardiao__alerta, .cena-metricas__selo { opacity: 1; transform: none; }
}
```

- [ ] **Step 4: Montar os 4 cartazes na home**

Em `HomePage.tsx`, após `<CenaMontagem />` (remover as seções antigas restantes de FEATURE_PREVIEW/planos):

```tsx
<Cartaz
  cor="amarelo"
  eyebrow="PIX"
  titulo={<>Sua chave PIX <em>num toque</em>.</>}
  texto="Chega de chave colada na bio como texto solto. O visitante toca, copia e paga — com QR na tela para quem prefere apontar a câmera."
  cena={<CenaPix />}
/>
<Cartaz
  cor="papel"
  invertido
  eyebrow="Horários"
  titulo={<>Avise que está <em>aberto</em>.</>}
  texto="Cadastre seus horários e a página acende o “aberto agora” sozinha — e ainda sobe o link certo na hora certa, como o cardápio no almoço."
  cena={<CenaAbertoAgora />}
/>
<Cartaz
  cor="rosa"
  eyebrow="Guardião"
  titulo={<>Links vigiados <em>dia e noite</em>.</>}
  texto="Checamos seus links de tempos em tempos. Se algum sair do ar, você fica sabendo antes do cliente — só você, sem constrangimento público."
  cena={<CenaGuardiao />}
/>
<Cartaz
  cor="mata"
  invertido
  eyebrow="Métricas"
  titulo={<>Números sem <em>cookies</em>.</>}
  texto="Veja cliques e visitas por dia sem rastrear ninguém: analytics anônimo de fábrica, alinhado à LGPD. Seu público não é produto."
  cena={<CenaMetricas />}
/>
```

Imports correspondentes no topo do arquivo.

- [ ] **Step 5: Verificar e commitar**

`npm run dev`: 4 cartazes alternando amarelo/papel/rosa-profundo/mata, texto e cena trocando de lado; cada cena roda UMA vez ao entrar no viewport; reduced motion → estados finais. `npm run build && npm run lint` → PASS.

```bash
git add frontend/src/components/marketing/Cartaz.tsx frontend/src/components/marketing/CartazCenas.tsx frontend/src/components/marketing/CartazCenas.css frontend/src/pages/marketing/HomePage.tsx frontend/src/styles/marketing.css
git commit -m "feat(frontend): cartazes de recurso com cenas animadas (PIX, aberto, guardião, métricas)"
```

---

### Task 9: Vitrine, depoimentos, planos teaser e CTA final — home completa

**Files:**
- Create: `frontend/src/components/marketing/ShowreelVideo.tsx`
- Modify: `frontend/src/pages/marketing/HomePage.tsx` (blocos 07–10 como componentes locais)
- Modify: `frontend/src/styles/marketing.css` (vitrine, depoimentos, planos teaser, CTA final)

**Interfaces:**
- Consumes: `PhoneMockup` (existente — carrossel usa presets reais `mata`/`noite`/`areia`/`ipe`), `PLANS` de `src/data/plans.ts`, `RamoGalho`, `useInViewOnce`, `ClaimLinkField`.
- Produces: `ShowreelVideo()` (renderiza `null` até `SHOWREEL_DISPONIVEL = true` na Tarefa 12).

- [ ] **Step 1: Criar `ShowreelVideo.tsx`**

```tsx
import { useEffect, useRef } from 'react';

/** Vira true quando o showreel for gerado e colocado em public/media/ (Tarefa 12). */
export const SHOWREEL_DISPONIVEL = false;

export function ShowreelVideo() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ref.current?.pause();
    }
  }, []);

  if (!SHOWREEL_DISPONIVEL) return null;

  return (
    <video
      ref={ref}
      className="mkt-vitrine__video"
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      poster="/media/showreel-poster.jpg"
      aria-label="Demonstração de páginas Ramo trocando de tema"
    >
      <source src="/media/showreel.webm" type="video/webm" />
      <source src="/media/showreel.mp4" type="video/mp4" />
    </video>
  );
}
```

- [ ] **Step 2: Blocos 07–10 na `HomePage.tsx`** (componentes locais no mesmo arquivo)

```tsx
const TEMAS_VITRINE = [
  { preset: 'mata', rotulo: 'Café · tema Mata' },
  { preset: 'noite', rotulo: 'Bar · tema Noite' },
  { preset: 'areia', rotulo: 'Barbearia · tema Areia' },
  { preset: 'ipe', rotulo: 'Criadora · tema Ipê' },
] as const;

function Vitrine() {
  return (
    <section className="mkt-cartaz mkt-cartaz--papel mkt-vitrine">
      <div className="mkt-container">
        <p className="mkt-eyebrow2">Exemplos</p>
        <h2 className="mkt-display mkt-cartaz__titulo">
          Uma página com a <em>sua cara</em>.
        </h2>
        <ShowreelVideo />
        <div className="mkt-vitrine__trilho" role="list">
          {TEMAS_VITRINE.map((t) => (
            <div role="listitem" className="mkt-vitrine__item" key={t.preset}>
              <PhoneMockup preset={t.preset} caption={t.rotulo} />
            </div>
          ))}
        </div>
        <p className="mkt-vitrine__mais">
          <Link to="/exemplos" className="mkt-btn-carimbo">Ver todos os exemplos</Link>
        </p>
      </div>
    </section>
  );
}

const DEPOIMENTOS = [
  { inicial: 'M', nome: 'Marina', negocio: 'Café Jardim', frase: 'A chave PIX na página acabou com o “me passa a chave de novo?”.' },
  { inicial: 'R', nome: 'Rafael', negocio: 'Barbearia Norte', frase: 'O “aberto agora” responde a pergunta que mais me faziam no direct.' },
  { inicial: 'L', nome: 'Luiza', negocio: 'criadora de conteúdo', frase: 'Troquei três ferramentas por uma página que tem a minha cara.' },
];

function Depoimentos() {
  return (
    <section className="mkt-cartaz mkt-cartaz--amarelo">
      <div className="mkt-container">
        <p className="mkt-eyebrow2">Quem usa</p>
        <h2 className="mkt-display mkt-cartaz__titulo">
          Feito para quem atende <em>gente</em>.
        </h2>
        <div className="mkt-depoimentos">
          {DEPOIMENTOS.map((d) => (
            <figure className="mkt-depoimento" key={d.nome}>
              <blockquote>{d.frase}</blockquote>
              <figcaption>
                <span className="mkt-depoimento__avatar" aria-hidden="true">{d.inicial}</span>
                <span><b>{d.nome}</b> · {d.negocio}</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="mkt-depoimentos__nota">Histórias ilustrativas de quem o Ramo foi feito para servir.</p>
      </div>
    </section>
  );
}

function PlanosTeaser() {
  return (
    <section className="mkt-cartaz mkt-cartaz--papel">
      <div className="mkt-container">
        <p className="mkt-eyebrow2">Planos</p>
        <h2 className="mkt-display mkt-cartaz__titulo">
          Comece grátis, cresça <em>quando quiser</em>.
        </h2>
        <div className="mkt-planos-teaser">
          {PLANS.map((plan, i) => (
            <article key={plan.id} className="mkt-plano-card">
              {i === 0 ? <span className="mkt-selo mkt-plano-card__selo">Grátis pra sempre ✿</span> : null}
              <h3>{plan.name}</h3>
              <p className="mkt-plano-card__preco">
                {plan.price === 0 ? 'R$ 0' : `R$ ${plan.price}`}
                <span>{plan.price === 0 ? '' : '/mês'}</span>
              </p>
              <p>{plan.blurb}</p>
            </article>
          ))}
        </div>
        <p className="mkt-vitrine__mais">
          <Link to="/planos" className="mkt-header__link">Comparar planos em detalhe →</Link>
        </p>
      </div>
    </section>
  );
}

function CtaFinal() {
  const { ref, inView } = useInViewOnce<HTMLElement>(0.4);
  return (
    <section ref={ref} className="mkt-cta-final">
      <RamoGalho animado={inView} className="mkt-cta-final__galho mkt-galho--claro" />
      <div className="mkt-container mkt-cta-final__inner">
        <h2 className="mkt-display mkt-cta-final__titulo">
          Plante seu <em>ramo</em>.
        </h2>
        <ClaimLinkField />
      </div>
    </section>
  );
}
```

Compor no retorno da `HomePage` após os cartazes: `<Vitrine /> <Depoimentos /> <PlanosTeaser /> <CtaFinal />`. Ajustar imports (`Link`, `PhoneMockup`, `PLANS`, `ShowreelVideo`, `useInViewOnce`).

- [ ] **Step 3: Estilos em `marketing.css`**

```css
/* Vitrine */
.mkt-vitrine__video { width: 100%; margin-block: var(--space-5); border: 2px solid var(--mkt-mata); display: block; }

.mkt-vitrine__trilho {
  display: flex;
  gap: var(--space-5);
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding-block: var(--space-5);
}

.mkt-vitrine__item { scroll-snap-align: center; flex-shrink: 0; }
.mkt-vitrine__mais { margin-top: var(--space-5); }

/* Depoimentos — cartões lambe */
.mkt-depoimentos {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-5);
  margin-top: var(--space-5);
}

.mkt-depoimento {
  margin: 0;
  background: var(--mkt-papel);
  border: 2px solid var(--mkt-mata);
  padding: var(--space-5);
  box-shadow: 5px 5px 0 var(--mkt-mata);
  transform: rotate(-1deg);
}

.mkt-depoimento:nth-child(2) { transform: rotate(1.2deg); }
.mkt-depoimento:nth-child(3) { transform: rotate(-0.6deg); }

.mkt-depoimento blockquote {
  margin: 0 0 var(--space-4);
  font-size: 1rem;
  line-height: 1.5;
}

.mkt-depoimento figcaption {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  font-size: var(--text-small);
}

.mkt-depoimento__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  background: var(--mkt-ipe);
  color: #fff;
  font-family: var(--mkt-font-display);
  font-size: 0.9rem;
}

.mkt-depoimento:nth-child(2) .mkt-depoimento__avatar { background: var(--mkt-mata); color: var(--mkt-flor); }
.mkt-depoimento:nth-child(3) .mkt-depoimento__avatar { background: var(--mkt-samambaia); color: var(--mkt-mata); }

.mkt-depoimentos__nota {
  margin-top: var(--space-5);
  font-family: var(--mkt-font-mono);
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  opacity: 0.7;
}

/* Planos teaser */
.mkt-planos-teaser {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--space-5);
  margin-top: var(--space-5);
}

.mkt-plano-card {
  position: relative;
  background: var(--mkt-papel-claro);
  border: 2px solid var(--mkt-mata);
  padding: var(--space-5);
}

.mkt-plano-card__selo { position: absolute; top: -14px; right: 16px; }

.mkt-plano-card h3 { font-family: var(--mkt-font-display); text-transform: uppercase; margin: 0 0 var(--space-2); }

.mkt-plano-card__preco { font-family: var(--mkt-font-display); font-size: 2rem; margin: 0 0 var(--space-3); }
.mkt-plano-card__preco span { font-family: var(--mkt-font-mono); font-size: 0.75rem; }

/* CTA final — ipê puro, só display grande (AA de texto grande) */
.mkt-cta-final {
  position: relative;
  overflow: hidden;
  background: var(--mkt-ipe);
  color: var(--mkt-mata);
  padding-block: clamp(80px, 12vw, 140px);
}

.mkt-cta-final__galho {
  position: absolute;
  right: clamp(-30px, 2vw, 40px);
  top: 50%;
  transform: translateY(-50%);
  width: clamp(90px, 10vw, 150px);
  opacity: 0.85;
}

.mkt-cta-final__inner { position: relative; z-index: 2; }

.mkt-cta-final__titulo {
  font-size: clamp(2.6rem, 8vw, 5rem);
  margin-bottom: var(--space-6);
}

.mkt-cta-final__titulo em { color: var(--mkt-papel); }

.mkt-cta-final .mkt-claim__field { background: var(--mkt-papel); }
.mkt-cta-final .mkt-btn-carimbo { box-shadow: 4px 4px 0 var(--mkt-mata); }

@media (max-width: 780px) {
  .mkt-depoimentos { grid-template-columns: 1fr; }
  .mkt-cta-final__galho { display: none; }
}
```

Remover de `marketing.css` os blocos antigos que ficaram órfãos após esta tarefa: `.mkt-feature-card*`, `.mkt-plan-teaser*`, `.mkt-cta*` (CtaBand não é mais usado na home — verificar se outras páginas ainda o usam antes de apagar; se sim, apagar só na Tarefa 10). Excluir também `frontend/src/components/marketing/CtaBand.tsx` quando nenhuma página mais o importar (Tarefa 10).

- [ ] **Step 4: Verificar e commitar**

`npm run dev`: home completa com os 10 blocos na ordem do spec; carrossel com 4 PhoneMockups (temas reais do produto); depoimentos tortos com nota de "histórias ilustrativas"; CTA final ipê com galho claro reflorescendo ao entrar na tela. `npm run build && npm run lint` → PASS.

```bash
git add frontend/src/pages/marketing/HomePage.tsx frontend/src/components/marketing/ShowreelVideo.tsx frontend/src/styles/marketing.css
git commit -m "feat(frontend): home Ipê Cartaz completa — vitrine, depoimentos, planos e CTA final"
```

---

### Task 10: Demais páginas de marketing — recursos, planos, ajuda, exemplos

**Files:**
- Modify: `frontend/src/pages/marketing/FeaturesPage.tsx` (reescrever com `Cartaz`)
- Modify: `frontend/src/pages/marketing/PricingPage.tsx`, `HelpPage.tsx`, `ExamplesPage.tsx` (pele nova: `mkt-display`/`mkt-eyebrow2`/cartaz de abertura; estrutura mantida)
- Modify: `frontend/src/components/marketing/PlanCard.tsx`, `FaqItem.tsx` (classes/pele)
- Modify: `frontend/src/styles/marketing.css` (restyle da tabela de comparação, FAQ, grid de exemplos; REMOVER classes mortas da identidade antiga: `.mkt-btn`, `.mkt-title`, `.mkt-eyebrow`, `.mkt-lead`, `.mkt-section*`, `.mkt-card`, `.mkt-hero__stem`, `.mkt-cta*` etc. — buscar por uso antes de apagar cada uma)
- Delete: `frontend/src/components/marketing/CtaBand.tsx` (substituído por CTA final/cartaz)

**Interfaces:**
- Consumes: `Cartaz`, cenas da Tarefa 8, `PhoneMockup`, classes de marca.

- [ ] **Step 1: Reescrever `FeaturesPage.tsx`**

Estrutura: cartaz de abertura papel (eyebrow "Recursos" + `mkt-display` "Tudo que sua página <em>precisa</em>.") → os 4 `Cartaz` da home (mesmas cenas, textos podem ser mais longos) → seção papel com grid de recursos secundários (QR code, salvar contato/vCard, agendamento de links, temas) como cartões com borda mata e chips → CTA final reduzido (faixa ipê com botão-carimbo "Criar meu Ramo").

Cada recurso secundário:

```tsx
const RECURSOS_EXTRAS = [
  { titulo: 'QR code da página', texto: 'Imprima no balcão e o cliente chega na sua página com a câmera.' },
  { titulo: 'Salvar contato', texto: 'Um toque e você entra na agenda do visitante — nome, telefone e endereço.' },
  { titulo: 'Links agendados', texto: 'Programe promoções para aparecer e sumir sozinhas, na hora marcada.' },
  { titulo: 'Temas e formas', texto: 'Quatro presets, acento livre e três formas de botão. Sua página, sua cara.' },
];
```

- [ ] **Step 2: Repelar `PricingPage`, `HelpPage`, `ExamplesPage`**

- `PricingPage`: título vira `mkt-display` com `<em>` ("Planos sem <em>pegadinha</em>."), PlanCards com pele `mkt-plano-card` (selo no grátis), tabela de comparação com header mata/papel, bordas 1.5px mata, `scope`/estrutura semântica intocada.
- `HelpPage`: título `mkt-display` ("Como podemos <em>ajudar</em>?"), FaqItem com borda mata e marcador ✿ no summary.
- `ExamplesPage`: vira a vitrine completa — filtros por tema como `mkt-chip` clicáveis (`<button>` com `aria-pressed`), grid de `PhoneMockup` (4 presets) filtrável por estado local.

```tsx
const [filtro, setFiltro] = useState<ThemePreset | 'todos'>('todos');
```

- [ ] **Step 3: Limpeza da identidade antiga**

Buscar (`grep`) cada classe antiga (`mkt-btn`, `mkt-title`, `mkt-eyebrow` sem o "2", `mkt-lead`, `mkt-card`, `mkt-section`, `mkt-arrow-link`, `mkt-feature-card`, `mkt-plan-teaser`, `mkt-cta`, `mkt-phone__caption` se órfã) — remover do CSS as que não têm mais uso em `.tsx`. Excluir `CtaBand.tsx`. Renomear `mkt-eyebrow2` → `mkt-eyebrow` em todos os usos e no CSS (agora sem colisão).

- [ ] **Step 4: Verificar e commitar**

`npm run dev`: navegar pelas 5 páginas — pele consistente, zero resquício visual antigo; filtros de exemplos funcionam por teclado. `npm run build && npm run lint` → PASS (build falha se alguma classe/arquivo removido ainda for importado).

```bash
git add -A frontend/src
git commit -m "feat(frontend): recursos, planos, ajuda e exemplos na identidade Ipê Cartaz"
```

---

### Task 11: Telas de auth — pele nova

**Files:**
- Modify: `frontend/src/pages/admin/AuthLayout.tsx`
- Modify: `frontend/src/pages/admin/AuthLayout.css` (reescrever com tokens `--mkt-*`)

**Interfaces:**
- Consumes: `RamoGalho`, `mkt-tokens.css`. Mantém a MESMA interface `AuthLayout({ title, subtitle, children })` e os nomes de classe internos que LoginPage/RegisterPage usam (verificar com grep `auth-layout` antes de renomear qualquer classe).

- [ ] **Step 1: Reescrever `AuthLayout.tsx`**

```tsx
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { RamoGalho } from '../../components/marketing/RamoGalho';
import '../../styles/mkt-tokens.css';
import './AuthLayout.css';

/**
 * Moldura de /entrar e /criar — identidade Ipê Cartaz (papel, mata, ipê),
 * com galho estático decorativo. Porta de entrada: marca, não ferramenta.
 */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="auth-layout">
      <RamoGalho className="auth-layout__galho" />
      <div className="auth-layout__column">
        <Link to="/" className="auth-layout__wordmark">
          ramo<b aria-hidden="true">.</b>
        </Link>
        <div className="auth-layout__card">
          <h1 className="auth-layout__title">{title}</h1>
          <p className="auth-layout__subtitle">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Reescrever `AuthLayout.css`**

Manter TODOS os seletores que LoginPage/RegisterPage consomem (conferir com `grep -r "auth-" frontend/src/pages/admin/`). Base:

```css
.auth-layout {
  min-height: 100vh;
  background: var(--mkt-papel);
  color: var(--mkt-mata);
  font-family: var(--mkt-font-body);
  display: grid;
  place-items: center;
  position: relative;
  overflow: hidden;
  padding: var(--space-6) var(--space-4);
}

.auth-layout__galho {
  position: absolute;
  left: clamp(-30px, 2vw, 40px);
  bottom: -40px;
  width: clamp(80px, 9vw, 130px);
  opacity: 0.9;
  pointer-events: none;
}

.auth-layout__column { width: 100%; max-width: 420px; position: relative; z-index: 1; }

.auth-layout__wordmark {
  display: inline-block;
  font-family: var(--mkt-font-serif);
  font-style: italic;
  font-size: 2rem;
  color: var(--mkt-mata);
  text-decoration: none;
  margin-bottom: var(--space-5);
}

.auth-layout__wordmark b { color: var(--mkt-ipe); font-style: normal; }

.auth-layout__card {
  background: var(--mkt-papel-claro);
  border: 2px solid var(--mkt-mata);
  box-shadow: 6px 6px 0 var(--mkt-ipe);
  padding: var(--space-6);
}

.auth-layout__title {
  font-family: var(--mkt-font-display);
  text-transform: uppercase;
  font-size: 1.5rem;
  letter-spacing: -0.01em;
  margin: 0 0 var(--space-2);
}

.auth-layout__subtitle {
  color: color-mix(in srgb, var(--mkt-mata) 70%, transparent);
  margin: 0 0 var(--space-5);
}
```

Adaptar o restante das regras existentes (inputs, botões, erros) para os tokens `--mkt-*` mantendo seletores; botão primário do form vira visual carimbo (`background var(--mkt-mata)`, sombra ipê, sem raio).

- [ ] **Step 3: Verificar e commitar**

`npm run dev`: /entrar e /criar com pele nova; login demo (`demo@cafejardim.com.br` / `cafejardim123`) continua funcionando e leva ao painel (que permanece com visual próprio). `npm run build && npm run lint` → PASS.

```bash
git add frontend/src/pages/admin/AuthLayout.tsx frontend/src/pages/admin/AuthLayout.css
git commit -m "feat(frontend): telas de entrar/criar na identidade Ipê Cartaz"
```

---

### Task 12: Showreel via Canva MCP

**Files:**
- Create: `frontend/public/media/showreel.mp4` (+ `showreel.webm` se possível)
- Create: `frontend/public/media/showreel-poster.jpg`
- Modify: `frontend/src/components/marketing/ShowreelVideo.tsx` (`SHOWREEL_DISPONIVEL = true`)

Esta tarefa usa ferramentas MCP em runtime (não é código). Se o Canva MCP não estiver disponível/autenticado, PULAR esta tarefa e deixar a flag `false` — a vitrine funciona só com o carrossel (fallback previsto no spec §10).

- [ ] **Step 1: Gerar o vídeo no Canva**

Via Canva MCP (`generate-design` com formato de vídeo 16:9): brief pt-BR descrevendo um showreel de 10–15s com a paleta EXATA (#F3F0E1/#1E3226/#E23E74/#F3C862), cortes rápidos de mockups de páginas de link-in-bio (café, barbearia, criadora, banda) trocando de tema, tipografia grande estilo pôster, sem texto pequeno, loop-friendly (primeiro e último frame semelhantes). Exportar com `export-design` (mp4). Baixar e salvar em `frontend/public/media/showreel.mp4`.

- [ ] **Step 2: Poster + corte social (opcional)**

Extrair um frame como poster (`showreel-poster.jpg`, ~1280×720, ≤150 KB). Se o processo render bem: gerar também o corte 9:16 (`showreel-social.mp4`) para uso futuro em og:video — guardar no mesmo diretório, sem integração agora (YAGNI: integração de og:video fica para quando houver deploy público).

- [ ] **Step 3: Ativar e verificar peso**

`SHOWREEL_DISPONIVEL = true`. Conferir: mp4 ≤ 2.5 MB (se maior, reexportar em resolução/bitrate menor). `npm run dev`: vídeo em loop mudo na vitrine, com poster; com reduced motion o vídeo fica pausado no poster.

- [ ] **Step 4: Commit**

```bash
git add frontend/public/media frontend/src/components/marketing/ShowreelVideo.tsx
git commit -m "feat(frontend): showreel da vitrine gerado via Canva"
```

---

### Task 13: Documentação + QA final

**Files:**
- Modify: `docs/identidade-visual.md` (reescrever para Ipê Cartaz)
- Modify: `docs/proximos-passos.md` (registrar fase 2: migrar página pública e painel)
- Modify: `frontend/README.md` (se descrever o site de marketing/fontes, atualizar)
- Modify: `CLAUDE.md` (linha sobre identidade: apontar para o novo doc/fase)

- [ ] **Step 1: Reescrever `docs/identidade-visual.md`**

Novo conteúdo = spec §§1–7 e §12 condensados (conceito Ipê Cartaz, paleta com a tabela de tokens `--mkt-*`, tipografia com os 4 papéis, galho v5 com regras, componentes de marca, nav/footer, voz). Abrir com nota de fase:

```markdown
> **Fase atual:** a identidade Ipê Cartaz está aplicada no site de marketing e
> nas telas de entrar/criar. A página pública dos criadores e o painel ainda
> usam a identidade anterior (tokens `--ramo-*` em `tokens.css`) e migram em
> fase futura — ver docs/proximos-passos.md.
> Spec completo: docs/superpowers/specs/2026-07-07-identidade-ipe-cartaz-design.md
```

Preservar (mover para o fim, numa seção "Identidade do produto — fase anterior, ainda ativa na página pública/painel") o essencial da identidade antiga que o produto ainda usa: paleta `--ramo-*`, presets de tema do dono, Caule, Tema Vivo — pois PageRenderer/painel continuam nela.

- [ ] **Step 2: QA final (checklist do spec §13)**

1. `npm run build && npm run lint` → PASS.
2. Home: 10 blocos na ordem; nav com letreiro que some no scroll; footer com galho deitado.
3. Galho v5 conforme aprovado (3 tempos de animação).
4. Devtools → emular `prefers-reduced-motion: reduce` → letreiro/marquee parados, cenas em estado final, cena-mestra estática, vídeo pausado.
5. Vitrine com carrossel; vídeo se a Tarefa 12 rodou.
6. Regressão: `/cafejardim` (página pública real com backend dev rodando OU mock demo) e `/painel` (login demo) idênticos ao estado anterior.
7. Contraste: spot-check com devtools nos pares texto/fundo de cada cor de cartaz.
8. Mobile 390px: hero, menu tela cheia, cartazes empilhados, carrossel com snap.

- [ ] **Step 3: Commit**

```bash
git add docs/identidade-visual.md docs/proximos-passos.md frontend/README.md CLAUDE.md
git commit -m "docs: identidade Ipê Cartaz — doc de identidade reescrito e roadmap da fase 2"
```
