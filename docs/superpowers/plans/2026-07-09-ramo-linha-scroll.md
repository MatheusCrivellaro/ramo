# Linha-ramo no scroll da home — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar à `/` (`HomePage`) uma linha verde encorpada que se desenha conforme o scroll, serpenteando a página inteira, com folhagem que brota, sob textos/imagens e sobre fundos.

**Architecture:** Um componente `RamoScroll` renderiza uma `<svg>` sobreposta (z-index intermediário) e manipula `stroke-dashoffset` + folhas por frame, lendo `window.scrollY`; um hook `useLenis` suaviza a rolagem só na home. A `HomePage` envolve as seções num wrapper `.home-ramo` e eleva o conteúdo acima da linha via `z-index`.

**Tech Stack:** React 19 · TypeScript · Vite · CSS puro (tokens `--mkt-*`) · biblioteca `lenis`.

## Global Constraints

- Toda a UI/copy em **pt-BR**.
- Commits em **conventional-commits** (`feat:`, `fix:`…).
- **Não há test runner no frontend** — a verificação de cada task é: `npm run build` (type-check via `tsc -b`) + `npm run lint` (oxlint) + **verificação visual no navegador** (`npm run dev`, http://localhost:5173).
- Trabalhar numa **branch de feature** (não commitar direto na `main`): `git switch -c feat/ramo-linha-scroll` antes da Task 1.
- Respeitar `prefers-reduced-motion: reduce` (sem Lenis; linha estática completa).
- Elementos decorativos são `aria-hidden="true"` e `pointer-events: none`.
- Parâmetros visuais travados (aprovados por protótipo): caule `#3f8a4d`, espessura **170px**, curvatura **0.85**, ponta a **70%** da viewport, **apaga ao subir**, **sem brilho**, **sem halo**, semente do traçado **fixa (7)**, cor da folha `#629f6d`.
- Escopo: **apenas a rota `/`**. Não tocar em `RamoGalho`, outras páginas de marketing, auth ou painel.

## File Structure

Criar:
- `frontend/src/hooks/useLenis.ts` — inicializa/destrói o Lenis no `window`, roda seu rAF; no-op sob reduced-motion.
- `frontend/src/components/marketing/RamoScroll.tsx` — a camada visual (path, desenho, folhagem).
- `frontend/src/components/marketing/RamoScroll.css` — estilo do traço/folha + regras de camada escopadas por `.home-ramo` + CSS global do Lenis.

Modificar:
- `frontend/src/pages/marketing/HomePage.tsx` — wrapper `.home-ramo`, render `<RamoScroll>`, chamada `useLenis()`.
- `frontend/package.json` + lockfile — dependência `lenis`.

---

### Task 1: Rolagem suave (Lenis) só na home

**Files:**
- Modify: `frontend/package.json` (dependência `lenis`)
- Create: `frontend/src/hooks/useLenis.ts`
- Modify: `frontend/src/pages/marketing/HomePage.tsx`

**Interfaces:**
- Produces: `useLenis(): void` — hook sem argumentos nem retorno; liga a rolagem suave enquanto o componente que o chama estiver montado.

- [ ] **Step 1: Criar a branch de feature**

Run:
```bash
cd frontend/.. && git switch -c feat/ramo-linha-scroll
```
Expected: `Switched to a new branch 'feat/ramo-linha-scroll'`

- [ ] **Step 2: Instalar o Lenis**

Run (em `frontend/`):
```bash
npm i lenis
```
Expected: `lenis` aparece em `dependencies` do `frontend/package.json` e o lockfile é atualizado, sem erros.

- [ ] **Step 3: Criar o hook `useLenis`**

Create `frontend/src/hooks/useLenis.ts`:
```ts
import { useEffect } from 'react';
import Lenis from 'lenis';

/**
 * Suaviza a rolagem da página (inércia) enquanto o componente que chama
 * estiver montado. No-op quando o usuário pede menos movimento.
 * Usado só na HomePage — as demais páginas seguem com scroll nativo.
 */
export function useLenis(): void {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    let raf = 0;
    const frame = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);
}
```

- [ ] **Step 4: Ligar o hook na HomePage**

Modify `frontend/src/pages/marketing/HomePage.tsx` — adicionar o import e chamar o hook logo após `usePageTitle(...)`:

```tsx
// no topo, junto aos outros imports:
import { useLenis } from '../../hooks/useLenis';

// dentro de HomePage(), logo após usePageTitle(...):
export function HomePage() {
  usePageTitle('Ramo — seus links num só ramo');
  useLenis();
  // ...restante inalterado
```

- [ ] **Step 5: Type-check e lint**

Run (em `frontend/`):
```bash
npm run build && npm run lint
```
Expected: build e lint passam sem erros.

- [ ] **Step 6: Verificação visual**

Run: `npm run dev` e abra http://localhost:5173/
- Rolar `/` com roda/trackpad → rolagem com **inércia suave**.
- Navegar para `/planos` → rolagem **nativa** (sem inércia).
- Em DevTools, emular `prefers-reduced-motion: reduce` e recarregar `/` → rolagem **nativa**.

- [ ] **Step 7: Commit**

```bash
git add frontend/package.json frontend/package-lock.json frontend/src/hooks/useLenis.ts frontend/src/pages/marketing/HomePage.tsx
git commit -m "feat: rolagem suave (Lenis) na home"
```

---

### Task 2: RamoScroll — traço que se desenha + camadas

**Files:**
- Create: `frontend/src/components/marketing/RamoScroll.tsx`
- Create: `frontend/src/components/marketing/RamoScroll.css`
- Modify: `frontend/src/pages/marketing/HomePage.tsx`

**Interfaces:**
- Consumes: nada de tasks anteriores.
- Produces: `RamoScroll({ containerRef }: { containerRef: React.RefObject<HTMLDivElement | null> }): JSX.Element` — sobreposição que mede `containerRef`, gera o traçado e o desenha conforme `window.scrollY`.

- [ ] **Step 1: Criar o CSS do RamoScroll (traço + camadas + Lenis global)**

Create `frontend/src/components/marketing/RamoScroll.css`:
```css
/* Wrapper da home que ancora a sobreposição e as camadas */
.home-ramo { position: relative; }

/* Conteúdo das seções ACIMA da linha; fundos e blobs ficam abaixo.
   .mkt-cartaz/.mkt-hero são position:relative sem z-index (não criam
   stacking context), então elevar o container interno basta. */
.home-ramo .mkt-container { position: relative; z-index: 2; }
/* A faixa-marquee tem transform (cria contexto próprio) — precisa de z-index positivo. */
.home-ramo .mkt-marquee__faixa { position: relative; z-index: 2; }

/* A linha: sobreposição sobre a home inteira, entre fundo (z:0) e conteúdo (z:2) */
.ramo-scroll {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  overflow: visible; /* o traço grosso pode transbordar as bordas sem ser cortado */
}
.ramo-scroll__caule {
  fill: none;
  stroke: #3f8a4d;
  stroke-width: 170;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ramo-scroll__folha { fill: #629f6d; }

/* CSS recomendado do Lenis (aplica-se só quando o Lenis liga a classe .lenis no html) */
html.lenis, html.lenis body { height: auto; }
.lenis.lenis-smooth { scroll-behavior: auto !important; }
.lenis.lenis-smooth [data-lenis-prevent] { overscroll-behavior: contain; }
.lenis.lenis-stopped { overflow: hidden; }
.lenis.lenis-smooth iframe { pointer-events: none; }
```

- [ ] **Step 2: Criar o componente RamoScroll (sem folhas ainda)**

Create `frontend/src/components/marketing/RamoScroll.tsx`:
```tsx
import { useEffect, useRef } from 'react';
import './RamoScroll.css';

const ESPESSURA = 170; // px — usado no cálculo de escala das folhas (Task 3)
const AMP = 0.85; // curvatura (amplitude lateral)
const FRAC = 0.7; // a ponta fica travada nesta fração da altura da viewport
const SEED = 7; // semente fixa do traçado

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// RNG determinístico (mesmo traçado a cada reload)
function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Caminho serpenteante suave (Catmull-Rom -> Bézier), proporcional à altura
function buildPath(W: number, H: number, amp: number, seed: number): string {
  const cx = W / 2;
  const rand = mulberry32(seed);
  const n = Math.max(5, Math.round(H / 360));
  const pts: number[][] = [[cx + (rand() - 0.5) * 40, -30]];
  for (let i = 1; i <= n; i++) {
    const side = i % 2 ? W * 0.88 : W * 0.12;
    const jit = (rand() - 0.5) * W * 0.14;
    const x = clamp(cx + (side - cx) * amp + jit, W * 0.04, W * 0.96);
    pts.push([x, (i / n) * H]);
  }
  pts.push([cx + (rand() - 0.5) * 40, H + 30]);
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || pts[i + 1];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

interface RamoScrollProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
}

export function RamoScroll({ containerRef }: RamoScrollProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const cauleRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svg = svgRef.current;
    const caule = cauleRef.current;
    if (!container || !svg || !caule) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let len = 0;
    let ys: number[] = [];
    let ls: number[] = [];
    let containerTop = 0;
    let shownS = 0;
    let raf = 0;

    // comprimento de arco correspondente a um y do documento (busca binária)
    const lenAtY = (y: number): number => {
      const n = ys.length - 1;
      if (n < 1) return 0;
      if (y <= ys[0]) return 0;
      if (y >= ys[n]) return len;
      let lo = 0;
      let hi = n;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (ys[m] < y) lo = m;
        else hi = m;
      }
      const t = (y - ys[lo]) / (ys[hi] - ys[lo] || 1);
      return ls[lo] + t * (ls[hi] - ls[lo]);
    };

    const draw = (force: boolean) => {
      if (!len) return;
      const drawnY = window.scrollY + window.innerHeight * FRAC - containerTop;
      const target = clamp(lenAtY(drawnY) / len, 0, 1);
      if (reduce) shownS = 1;
      else if (force) shownS = target;
      else shownS += (target - shownS) * 0.28;
      caule.style.strokeDashoffset = String(len * (1 - shownS));
    };

    const rebuild = () => {
      const rect = container.getBoundingClientRect();
      const W = container.clientWidth;
      const H = rect.height;
      containerTop = rect.top + window.scrollY;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.setAttribute('width', String(W));
      svg.setAttribute('height', String(H));
      const d = buildPath(W, H, AMP, SEED);
      caule.setAttribute('d', d);
      len = caule.getTotalLength();
      const N = 280;
      ys = new Array(N + 1);
      ls = new Array(N + 1);
      let maxy = -1e9;
      for (let i = 0; i <= N; i++) {
        const L = (len * i) / N;
        const pt = caule.getPointAtLength(L);
        maxy = Math.max(maxy, pt.y);
        ls[i] = L;
        ys[i] = maxy;
      }
      caule.style.strokeDasharray = String(len);
      draw(true);
    };

    const loop = () => {
      draw(false);
      raf = requestAnimationFrame(loop);
    };

    rebuild();
    const ro = new ResizeObserver(() => rebuild());
    ro.observe(container);
    window.addEventListener('resize', rebuild);
    if (reduce) draw(true);
    else raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', rebuild);
    };
  }, [containerRef]);

  return (
    <svg
      ref={svgRef}
      className="ramo-scroll"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path ref={cauleRef} className="ramo-scroll__caule" />
    </svg>
  );
}
```

- [ ] **Step 3: Montar na HomePage (wrapper + sobreposição)**

Modify `frontend/src/pages/marketing/HomePage.tsx`:

Adicionar imports:
```tsx
import { useRef } from 'react';
import { RamoScroll } from '../../components/marketing/RamoScroll';
```

Dentro de `HomePage()`, criar a ref e envolver o retorno. Trocar o fragmento externo `<>…</>` por um `<div className="home-ramo" ref={homeRef}>` com o `<RamoScroll>` como primeiro filho:
```tsx
export function HomePage() {
  usePageTitle('Ramo — seus links num só ramo');
  useLenis();
  const homeRef = useRef<HTMLDivElement>(null);

  return (
    <div className="home-ramo" ref={homeRef}>
      <RamoScroll containerRef={homeRef} />

      <section className="mkt-hero">
        {/* ...todo o conteúdo existente permanece inalterado... */}
      </section>

      {/* ...MarqueeFaixa, CenaMontagem, Cartaz×4, Vitrine, Depoimentos, PlanosTeaser, CtaFinal... */}
    </div>
  );
}
```
Nota: apenas o wrapper externo muda de `<>…</>` para `<div className="home-ramo" ref={homeRef}>…</div>` e o `<RamoScroll>` é inserido como primeiro filho. Nada mais no corpo das seções muda.

- [ ] **Step 4: Type-check e lint**

Run (em `frontend/`):
```bash
npm run build && npm run lint
```
Expected: build e lint passam sem erros.

- [ ] **Step 5: Verificação visual**

Run: `npm run dev` e abra http://localhost:5173/
- Rolar para baixo → a linha verde (170px) **se desenha** de cima para baixo; a ponta fica travada ~70% da altura da tela.
- Rolar para cima → a linha **recolhe** (apaga ao subir).
- A linha passa **por baixo** dos títulos/imagens e **por cima** dos fundos coloridos e blobs. O header (sticky) fica por cima.
- Redimensionar a janela → a linha permanece alinhada às seções.
- Emular `prefers-reduced-motion: reduce` e recarregar → a linha aparece **inteira e estática**, sem animação de scroll.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/marketing/RamoScroll.tsx frontend/src/components/marketing/RamoScroll.css frontend/src/pages/marketing/HomePage.tsx
git commit -m "feat: linha-ramo que se desenha no scroll da home"
```

---

### Task 3: Folhagem que brota do caule

**Files:**
- Modify: `frontend/src/components/marketing/RamoScroll.tsx`

**Interfaces:**
- Consumes: `RamoScroll` da Task 2 (`buildPath`, `rebuild`, `draw`, refs).
- Produces: nenhuma nova interface pública; adiciona folhas ao mesmo componente.

- [ ] **Step 1: Adicionar constantes de folha e a ref do grupo**

No topo de `RamoScroll.tsx`, junto às outras constantes, adicionar:
```tsx
const SVGNS = 'http://www.w3.org/2000/svg';
const D_FOLHA =
  'M0 0 C 6 -9, 20 -15, 33 -13 C 41 -11.5, 46 -7, 48 -2 C 42 4, 28 7, 16 5 C 8 3.5, 3 2, 0 0 Z';
```

Dentro do componente, adicionar a ref do grupo de folhas junto às outras refs:
```tsx
const folhasRef = useRef<SVGGElement>(null);
```

- [ ] **Step 2: Guardar/estado das folhas e obter o grupo no effect**

No início do `useEffect`, após obter `caule`, obter também o grupo e validar:
```tsx
    const folhasG = folhasRef.current;
    if (!container || !svg || !caule || !folhasG) return;
```

Adicionar o array de folhas junto às outras variáveis do effect (perto de `let len = 0;`):
```tsx
    let leaves: { at: number; side: number; rf: number; node: SVGPathElement }[] = [];
```

- [ ] **Step 3: Construir as folhas no rebuild**

Dentro do `useEffect`, adicionar a função `buildLeaves` (antes de `rebuild`):
```tsx
    const buildLeaves = () => {
      leaves = [];
      folhasG.textContent = '';
      const step = clamp(ESPESSURA * 4 + 150, 190, 420);
      const rand = mulberry32(SEED * 7 + 3);
      let side = 1;
      for (let L = step * 0.6; L < len - 50; L += step * (0.82 + rand() * 0.42)) {
        const p = caule.getPointAtLength(L);
        const p1 = caule.getPointAtLength(Math.max(0, L - 3));
        const p2 = caule.getPointAtLength(Math.min(len, L + 3));
        const ang = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
        const tilt = side * (46 + rand() * 24);
        const g = document.createElementNS(SVGNS, 'g');
        g.setAttribute('transform', `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) rotate(${(ang + tilt).toFixed(1)})`);
        const path = document.createElementNS(SVGNS, 'path');
        path.setAttribute('class', 'ramo-scroll__folha');
        path.setAttribute('d', D_FOLHA);
        path.setAttribute('transform', 'scale(0)');
        g.appendChild(path);
        folhasG.appendChild(g);
        leaves.push({ at: L, side, rf: 0.8 + rand() * 0.5, node: path });
        side *= -1;
      }
    };
```

Chamar `buildLeaves()` dentro de `rebuild`, logo após preencher a tabela `ys/ls` e antes de `draw(true)`:
```tsx
      caule.style.strokeDasharray = String(len);
      buildLeaves();
      draw(true);
```

- [ ] **Step 4: Animar as folhas no draw**

Dentro de `draw`, após atualizar o `strokeDashoffset`, adicionar a animação de brotar:
```tsx
      caule.style.strokeDashoffset = String(len * (1 - shownS));

      const tipAt = len * shownS;
      const base = (ESPESSURA * 0.9 + 16) / 48;
      const ramp = ESPESSURA * 1.4 + 70;
      for (const lf of leaves) {
        const t = clamp((tipAt - lf.at) / ramp, 0, 1);
        const e = t * t * (3 - 2 * t); // smoothstep
        const s = e * base * lf.rf;
        lf.node.setAttribute('transform', `scale(${s.toFixed(3)} ${(s * lf.side).toFixed(3)})`);
      }
```

- [ ] **Step 5: Renderizar o grupo de folhas (abaixo do caule)**

No JSX, inserir o `<g>` das folhas **antes** do `<path>` do caule (para as folhas brotarem por baixo do traço):
```tsx
    <svg
      ref={svgRef}
      className="ramo-scroll"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <g ref={folhasRef} className="ramo-scroll__folhas" />
      <path ref={cauleRef} className="ramo-scroll__caule" />
    </svg>
```

- [ ] **Step 6: Type-check e lint**

Run (em `frontend/`):
```bash
npm run build && npm run lint
```
Expected: build e lint passam sem erros.

- [ ] **Step 7: Verificação visual**

Run: `npm run dev` e abra http://localhost:5173/
- Rolar para baixo → **folhas brotam** (escala 0→1 suave) alternando os lados do caule, conforme a ponta passa por elas.
- Rolar para cima → as folhas **recolhem** junto com o traço.
- As folhas ficam ligeiramente mais claras que o caule e orientadas ao longo da curva.
- Emular `prefers-reduced-motion: reduce` e recarregar → folhas **totalmente abertas**, estáticas.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/components/marketing/RamoScroll.tsx
git commit -m "feat: folhagem que brota do caule no scroll"
```

---

## Self-Review

**Cobertura do spec:**
- Traço verde 170px/#3f8a4d/curvatura 0.85 → Task 2 (CSS + `buildPath`/AMP).
- Desenho no scroll com ponta a 70% e apaga ao subir → Task 2 (`draw`, FRAC, sem `max()` acumulado).
- Camadas (sob texto/imagem, sobre fundo/blobs) → Task 2 (CSS `.home-ramo`).
- Semente fixa / altura real / ResizeObserver → Task 2 (`SEED`, `rebuild`, `ResizeObserver`).
- Rolagem suave (Lenis) só na home → Task 1.
- Reduced-motion (Lenis off + linha estática) → Task 1 (guard) + Task 2 (`reduce` → `shownS=1`).
- Folhagem simples que brota → Task 3.
- Dependência `lenis` → Task 1.
- Escopo só na `/` → Task 1/2 (hook e wrapper só na HomePage).

**Placeholders:** nenhum — todo passo tem código/commando/expectativa concretos.

**Consistência de tipos:** `containerRef: React.RefObject<HTMLDivElement | null>` idêntico em `RamoScroll` (Task 2) e na chamada em `HomePage` (`useRef<HTMLDivElement>(null)`). `buildPath(W,H,amp,seed)`, `lenAtY(y)`, `draw(force)`, `rebuild()`, `buildLeaves()` referenciadas de forma consistente entre Task 2 e Task 3. `leaves` com shape `{at, side, rf, node}` consistente entre construção (Task 3 Step 3) e animação (Task 3 Step 4).
