# Redesign dos desenhos do marketing + exemplos por template — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir os desenhos estáticos dos blocos do site de marketing por cenas animadas GSAP (hero, como funciona, PIX, aberto agora, guardião, métricas) e tornar os exemplos coerentes: 4 templates com conteúdo próprio, em carrossel infinito na home e na grade de `/exemplos`.

**Architecture:** Um hook `useGsapCena` centraliza carregamento dinâmico do GSAP, ScrollTrigger (play/pause por viewport), reduced-motion e cleanup. Cada cena é um componente com timeline em loop cujo estado de descanso é o **fim da iteração** (os `set()` de reset rodam no t=0 de cada repetição — assim `progress(1)` do reduced-motion mostra a cena completa). Exemplos usam o `PageRenderer` real via `PhoneMockup` com mocks novos; o carrossel é CSS puro (transform infinito, pausa no hover/focus).

**Tech Stack:** React 19, TypeScript, GSAP 3 (+ScrollTrigger) via `import()` dinâmico, CSS puro com tokens `--mkt-*`.

**Spec:** `docs/superpowers/specs/2026-07-10-desenhos-marketing-design.md`. Protótipo aprovado: https://claude.ai/code/artifact/3d504f6a-b23c-4f4c-9c21-febf28b0320e

## Global Constraints

- Identidade **Ipê Cartaz** (`--mkt-*`); nada de UI framework/CSS-in-JS.
- Tudo em **pt-BR**; commits convencionais com trailers `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_01FqpoJA8nSWHdWttvFkmgwp`.
- `RamoScroll`, `MarqueeFaixa`, galho do rodapé/CTA, copy aprovada e backend **não mudam**.
- Cenas decorativas: `aria-hidden="true"`; `prefers-reduced-motion: reduce` → estado final sem animação.
- GSAP só via `import()` dinâmico dentro do hook (a rota `/:slug` não baixa a lib).
- `PageRenderer` intocado; mockups continuam forçando `accentColor: ''` e `livingTheme: false`.
- Verificação: não há infra de teste de componente (vitest cobre só utils) — cada task valida com `npx tsc -b` (em `frontend/`) e conferência visual no dev server; a task final roda `npm run build`, `npm test`, `npm run lint` e o sweep de strings.
- Trabalho direto na `main` (padrão do repositório), commit por task.

---

### Task 1: Dependência GSAP + hook `useGsapCena`

**Files:**
- Modify: `frontend/package.json` (via npm)
- Create: `frontend/src/hooks/useGsapCena.ts`

**Interfaces:**
- Produces: `useGsapCena<T extends HTMLElement>(build: (root: T, gsap: GsapStatic) => CenaTimeline): RefObject<T | null>` — todas as cenas das Tasks 2–4 consomem exatamente esta assinatura. `build` roda dentro de `gsap.context(..., root)`, então **texto seletor nos tweens é escopado ao root** (`tl.to('.cena-pix__toast', …)` só enxerga descendentes do root).

- [ ] **Step 1: Instalar o gsap**

Run (em `frontend/`): `npm install gsap`
Expected: `gsap` (^3.x) em `dependencies` no `package.json`.

- [ ] **Step 2: Criar o hook**

Criar `frontend/src/hooks/useGsapCena.ts`:

```ts
import { useEffect, useRef, type RefObject } from 'react';

type GsapStatic = (typeof import('gsap'))['gsap'];
export type CenaTimeline = ReturnType<GsapStatic['timeline']>;

/**
 * Padrão das cenas animadas do site de marketing (spec
 * 2026-07-10-desenhos-marketing-design):
 * - GSAP + ScrollTrigger carregados por import() dinâmico (a página pública
 *   /:slug não baixa a lib);
 * - `build` roda dentro de gsap.context(root) — seletores nos tweens são
 *   escopados à cena e o revert limpa tudo (StrictMode-safe);
 * - a timeline toca ao entrar na viewport e pausa ao sair;
 * - prefers-reduced-motion: pula para o estado final (progress(1)) sem trigger.
 *
 * Convenção das timelines: os set() de reset ficam no t=0 de cada iteração e o
 * fim da iteração é o estado "completo" da cena — assim progress(1) mostra a
 * cena pronta e o loop reinicia com um corte seco após o repeatDelay.
 */
export function useGsapCena<T extends HTMLElement>(
  build: (root: T, gsapObj: GsapStatic) => CenaTimeline,
): RefObject<T | null> {
  const ref = useRef<T>(null);
  const buildRef = useRef(build);
  buildRef.current = build;

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let cancelado = false;
    let ctx: { revert(): void } | undefined;

    void (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ]);
      if (cancelado) return;
      gsap.registerPlugin(ScrollTrigger);
      const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      ctx = gsap.context(() => {
        const tl = buildRef.current(root, gsap).pause();
        if (reduzir) {
          // suppressEvents=false: os .call() das timelines (textos de status,
          // contadores) precisam disparar no salto para o estado final.
          tl.progress(1, false).pause();
          return;
        }
        ScrollTrigger.create({
          trigger: root,
          start: 'top 85%',
          end: 'bottom top',
          onEnter: () => tl.play(),
          onEnterBack: () => tl.play(),
          onLeave: () => tl.pause(),
          onLeaveBack: () => tl.pause(),
        });
      }, root);
    })();

    return () => {
      cancelado = true;
      ctx?.revert(); // mata tweens e ScrollTriggers criados no context
    };
  }, []);

  return ref;
}
```

- [ ] **Step 3: Verificar tipos**

Run (em `frontend/`): `npx tsc -b`
Expected: sem erros.

- [ ] **Step 4: Commit**

```bash
git add frontend/package.json frontend/package-lock.json frontend/src/hooks/useGsapCena.ts
git commit -m "feat: hook useGsapCena com gsap dinamico para as cenas do marketing" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01FqpoJA8nSWHdWttvFkmgwp"
```

---

### Task 2: Quadro de fone compartilhado + `CenaHeroFone` + hero em 2 colunas

**Files:**
- Create: `frontend/src/components/marketing/fone.css`
- Create: `frontend/src/components/marketing/CenaHeroFone.tsx`
- Create: `frontend/src/components/marketing/CenaHeroFone.css`
- Modify: `frontend/src/pages/marketing/HomePage.tsx` (hero, ~linhas 137–158)
- Modify: `frontend/src/styles/marketing.css` (hero, ~linhas 493–539 e media query ~620)

**Interfaces:**
- Consumes: `useGsapCena` (Task 1).
- Produces: classes CSS compartilhadas `.mkt-fone`, `.mkt-fone--claro`, `.mkt-fone__notch`, `.mkt-fone__tela`, `.mkt-fone__avatar`, `.mkt-fone__nome`, `.mkt-fone__bio`, `.mkt-fone__badge`, `.mkt-fone__links`, `.mkt-fone__link`, `.mkt-fone__caule`, `.mkt-fone__dedo`, `.mkt-fone__toast` — a Task 4 (CenaMontagem) reutiliza todas.

- [ ] **Step 1: Criar `fone.css`** (quadro ilustrativo compartilhado — NÃO é o `PhoneMockup`)

```css
/* Celular ilustrativo das cenas (CenaHeroFone, CenaMontagem).
   Ilustração da ideia — a página real fica no PhoneMockup/PageRenderer. */
.mkt-fone {
  width: 264px;
  border: 3px solid var(--mkt-mata);
  border-radius: 36px;
  padding: 10px;
  background: var(--mkt-papel-claro);
  box-shadow: 10px 10px 0 color-mix(in srgb, var(--mkt-mata) 28%, transparent);
}

/* Variante para seções de fundo mata */
.mkt-fone--claro { border-color: var(--mkt-papel); box-shadow: 10px 10px 0 rgba(0, 0, 0, 0.35); }
.mkt-fone--claro .mkt-fone__notch { background: var(--mkt-papel); }

.mkt-fone__notch { width: 84px; height: 16px; background: var(--mkt-mata); border-radius: 0 0 12px 12px; margin: -10px auto 8px; }

.mkt-fone__tela {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 440px;
  border-radius: 26px;
  background: #eef3ea;
  padding: 22px 16px 18px;
}

.mkt-fone__avatar {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2.5px solid var(--mkt-ipe);
  background: var(--mkt-samambaia);
  font-size: 1.5rem;
}

.mkt-fone__nome { font-family: var(--mkt-font-display); font-size: 0.95rem; color: var(--mkt-mata); margin: 10px 0 2px; }
.mkt-fone__bio { font-size: 0.68rem; color: color-mix(in srgb, var(--mkt-mata) 70%, transparent); margin: 0 0 10px; text-align: center; }

.mkt-fone__badge {
  font-family: var(--mkt-font-mono);
  font-size: 0.58rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  background: var(--mkt-flor);
  color: var(--mkt-mata);
  border-radius: 999px;
  padding: 5px 12px;
  margin-bottom: 14px;
}

.mkt-fone__links { position: relative; width: 100%; display: grid; gap: 10px; }

.mkt-fone__link {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  background: #fff;
  border: 1.5px solid color-mix(in srgb, var(--mkt-samambaia) 50%, transparent);
  border-radius: 12px;
  padding: 11px 12px;
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--mkt-mata);
}

.mkt-fone__caule { position: absolute; z-index: 0; left: 50%; top: -14px; bottom: -6px; width: 20px; transform: translateX(-50%); overflow: visible; }
.mkt-fone__caule path { stroke: var(--mkt-samambaia); stroke-width: 2.5; fill: none; stroke-linecap: round; }

.mkt-fone__dedo {
  position: absolute;
  z-index: 6;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--mkt-ipe) 35%, transparent);
  border: 2px solid var(--mkt-ipe);
  opacity: 0;
  pointer-events: none;
  top: 0;
  left: 0;
}

.mkt-fone__toast {
  position: absolute;
  z-index: 6;
  font-family: var(--mkt-font-mono);
  font-size: 0.62rem;
  background: var(--mkt-mata);
  color: var(--mkt-flor);
  padding: 8px 13px;
  border-radius: 4px;
  opacity: 0;
}
```

- [ ] **Step 2: Criar `CenaHeroFone.tsx`**

```tsx
import { useGsapCena } from '../../hooks/useGsapCena';
import './fone.css';
import './CenaHeroFone.css';

/** Hero: uma página Ramo se montando sozinha, em loop (spec §Cenas, 01). */
export function CenaHeroFone() {
  const ref = useGsapCena<HTMLDivElement>((root, gsap) => {
    const caule = root.querySelector<SVGPathElement>('.mkt-fone__caule path');
    const len = caule?.getTotalLength() ?? 0;
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.4 });
    tl.set(['.mkt-fone__avatar', '.mkt-fone__nome', '.mkt-fone__bio', '.mkt-fone__badge', '.mkt-fone__link'], { opacity: 0 })
      .set('.mkt-fone__caule path', { strokeDasharray: len, strokeDashoffset: len })
      .set('.mkt-fone__toast', { opacity: 0, y: 10 })
      .set('.mkt-fone__dedo', { opacity: 0 })
      .set('.hero-fone__broto', { scale: 0, opacity: 0 })
      .fromTo('.mkt-fone__avatar', { scale: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2)' })
      .fromTo('.mkt-fone__nome', { y: 8 }, { y: 0, opacity: 1, duration: 0.35 }, '-=0.1')
      .fromTo('.mkt-fone__bio', { y: 8 }, { y: 0, opacity: 1, duration: 0.35 }, '-=0.15')
      .fromTo('.mkt-fone__badge', { rotateX: -90 }, { rotateX: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.7)' })
      .to('.mkt-fone__caule path', { strokeDashoffset: 0, duration: 1.1, ease: 'power1.inOut' }, '-=0.1')
      .fromTo('.hero-fone__l1', { y: 18 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.4)' }, '-=0.9')
      .fromTo('.hero-fone__l2', { y: 18 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.4)' }, '-=0.55')
      .fromTo('.hero-fone__l3', { y: 18 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.4)' }, '-=0.2')
      .to('.hero-fone__broto', { scale: 1, opacity: 0.9, duration: 0.5, ease: 'back.out(2)', stagger: 0.25 }, '-=0.6')
      .fromTo('.mkt-fone__dedo', { x: 190, y: 400 }, { x: 132, y: 368, opacity: 1, duration: 0.55, ease: 'power2.out' }, '+=0.4')
      .to('.mkt-fone__dedo', { scale: 0.75, duration: 0.12, yoyo: true, repeat: 1 })
      .to('.hero-fone__l3', { scale: 0.96, duration: 0.12, yoyo: true, repeat: 1 }, '<')
      .to('.mkt-fone__toast', { opacity: 1, y: 0, duration: 0.3 })
      .to('.mkt-fone__dedo', { opacity: 0, duration: 0.3 }, '-=0.1');
    return tl;
  });

  return (
    <div className="hero-fone" aria-hidden="true" ref={ref}>
      <div className="mkt-fone">
        <div className="mkt-fone__notch" />
        <div className="mkt-fone__tela">
          <span className="mkt-fone__avatar">☕</span>
          <p className="mkt-fone__nome">Café Jardim</p>
          <p className="mkt-fone__bio">Café de bairro &amp; pães de fermentação</p>
          <span className="mkt-fone__badge">● aberto agora</span>
          <div className="mkt-fone__links">
            <svg className="mkt-fone__caule" viewBox="0 0 20 200" preserveAspectRatio="none">
              <path d="M10 0 C 14 40, 6 80, 10 120 C 12 150, 10 180, 10 200" />
            </svg>
            <span className="mkt-fone__link hero-fone__l1"><span>💬</span> Pedir pelo WhatsApp</span>
            <span className="mkt-fone__link hero-fone__l2"><span>📋</span> Cardápio da semana</span>
            <span className="mkt-fone__link hero-fone__l3"><span>⚡</span> Pagar com PIX</span>
          </div>
          <div className="mkt-fone__toast hero-fone__toast">Chave PIX copiada ✓</div>
          <div className="mkt-fone__dedo" />
        </div>
      </div>
      <span className="hero-fone__broto hero-fone__broto--1">✿</span>
      <span className="hero-fone__broto hero-fone__broto--2">❀</span>
      <span className="hero-fone__broto hero-fone__broto--3">✿</span>
    </div>
  );
}
```

- [ ] **Step 3: Criar `CenaHeroFone.css`**

```css
.hero-fone { position: relative; justify-self: end; }
.hero-fone__toast { right: 12px; bottom: 14px; }
.hero-fone__broto { position: absolute; font-size: 1.5rem; color: var(--mkt-samambaia); opacity: 0; }
.hero-fone__broto--1 { top: 6%; left: -28px; }
.hero-fone__broto--2 { top: 34%; right: -26px; }
.hero-fone__broto--3 { bottom: 10%; left: -18px; }

@media (max-width: 900px) {
  .hero-fone { display: none; }
}
```

- [ ] **Step 4: Hero em 2 colunas no `HomePage.tsx`**

Importar a cena e envolver o texto do hero (o bloco existente fica intacto dentro do wrapper):

```tsx
import { CenaHeroFone } from '../../components/marketing/CenaHeroFone';
```

```tsx
<div className="mkt-container mkt-hero__inner">
  <div className="mkt-hero__texto">
    <p className="mkt-eyebrow">O link na bio brasileiro</p>
    <h1 className="mkt-display mkt-hero__title">
      Tudo seu, num <em>link só</em>.
    </h1>
    <p className="mkt-hero__lead">
      O Ramo cria sua página com endereço único — ramo.bio/você — reunindo WhatsApp,
      cardápio, PIX, redes e o que mais você quiser mostrar. Cole na bio do Instagram e
      pronto: seu cliente encontra tudo num toque.
    </p>
    <div className="mkt-chips mkt-hero__chips">
      <span className="mkt-chip mkt-chip--cheia">⚡ PIX num toque</span>
      <span className="mkt-chip">● Aberto agora</span>
      <span className="mkt-chip">✓ Links vigiados</span>
    </div>
    <ClaimLinkField hint="Grátis, sem cartão. No ar em um minuto — e o endereço é de quem chega primeiro." />
  </div>
  <CenaHeroFone />
</div>
```

- [ ] **Step 5: CSS do hero em `marketing.css`**

Substituir a regra `.mkt-hero__inner` (linha ~508) e ajustar os blobs (linhas ~505–506) para virarem apoio atrás do celular:

```css
.mkt-hero__blob1 { right: -70px; top: -60px; width: 300px; height: 300px; }
.mkt-hero__blob2 { right: 120px; bottom: -80px; width: 200px; height: 200px; }

.mkt-hero__inner {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: var(--space-7);
  align-items: center;
}
```

E na media query mobile existente (~linha 620, onde já há `.mkt-hero { min-height: auto; }`), acrescentar:

```css
  .mkt-hero__inner { grid-template-columns: 1fr; }
```

- [ ] **Step 6: Verificar**

Run (em `frontend/`): `npx tsc -b` — sem erros.
Com `npm run dev`: hero desktop mostra o celular animando em loop à direita sem deslocar o campo de claim; ≤900px a cena some e o hero volta a 1 coluna.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/components/marketing/fone.css frontend/src/components/marketing/CenaHeroFone.tsx frontend/src/components/marketing/CenaHeroFone.css frontend/src/pages/marketing/HomePage.tsx frontend/src/styles/marketing.css
git commit -m "feat: celular animado no hero da home (CenaHeroFone)" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01FqpoJA8nSWHdWttvFkmgwp"
```

---

### Task 3: Reescrever as 4 cenas dos cartazes (`CartazCenas`)

**Files:**
- Modify (reescrever): `frontend/src/components/marketing/CartazCenas.tsx`
- Modify (reescrever): `frontend/src/components/marketing/CartazCenas.css`
- Modify: `frontend/src/components/marketing/Cartaz.tsx` (remover `useInViewOnce`/classe `--visivel`, que ficam sem consumidor)

**Interfaces:**
- Consumes: `useGsapCena` (Task 1).
- Produces: mesmos exports de hoje — `CenaPix`, `CenaAbertoAgora`, `CenaGuardiao`, `CenaMetricas`, todos `() => JSX` sem props. `HomePage` e `FeaturesPage` não mudam nesta task.

- [ ] **Step 1: Reescrever `CartazCenas.tsx`**

```tsx
import { useGsapCena } from '../../hooks/useGsapCena';
import './CartazCenas.css';

/** Cena PIX: dedo toca, toast confirma, QR vira em cena, flor pipoca (cartaz amarelo). */
export function CenaPix() {
  const ref = useGsapCena<HTMLDivElement>((_root, gsap) => {
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.6 });
    tl.set('.cena-pix__toast', { opacity: 0, y: 10 })
      .set('.cena-pix__qr', { opacity: 0, rotateY: 90 })
      .set('.cena-pix__flor', { opacity: 0, scale: 0 })
      .set('.cena-pix__dedo', { opacity: 0, scale: 1 })
      .fromTo('.cena-pix__dedo', { x: 40, y: 190 }, { x: 96, y: 132, opacity: 1, duration: 0.6, ease: 'power2.out' }, 0.4)
      .to('.cena-pix__dedo', { scale: 0.75, duration: 0.12, yoyo: true, repeat: 1 })
      .to('.cena-pix__botao', { scale: 0.94, duration: 0.12, yoyo: true, repeat: 1, transformOrigin: 'center' }, '<')
      .to('.cena-pix__toast', { opacity: 1, y: 0, duration: 0.3 })
      .to('.cena-pix__dedo', { opacity: 0, duration: 0.25 }, '-=0.1')
      .to('.cena-pix__qr', { opacity: 1, rotateY: 0, duration: 0.6, ease: 'back.out(1.4)' }, '-=0.05')
      .to('.cena-pix__flor', { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(2.5)' }, '-=0.2');
    return tl;
  });

  return (
    <div className="cena cena-pix" aria-hidden="true" ref={ref}>
      <div className="cena-pix__cartao">
        <span className="cena-pix__flor">✿</span>
        <span className="cena-pix__rotulo">PIX · Chave</span>
        <span className="cena-pix__chave">cafe@jardim.com.br</span>
        <span className="cena-pix__botao">Copiar chave PIX</span>
        <div className="cena-pix__toast">Chave copiada ✓</div>
      </div>
      <figure className="cena-pix__qr">
        <svg viewBox="0 0 84 84">
          <rect width="84" height="84" fill="var(--mkt-papel-claro)" />
          <g fill="var(--mkt-mata)">
            <path d="M4 4h20v20H4z M8 8v12h12V8z" fillRule="evenodd" />
            <path d="M60 4h20v20H60z M64 8v12h12V8z" fillRule="evenodd" />
            <path d="M4 60h20v20H4z M8 64v12h12V64z" fillRule="evenodd" />
            <rect x="32" y="6" width="6" height="6" /><rect x="44" y="6" width="6" height="6" />
            <rect x="38" y="14" width="6" height="6" /><rect x="30" y="22" width="6" height="6" /><rect x="46" y="22" width="6" height="6" />
            <rect x="6" y="32" width="6" height="6" /><rect x="18" y="34" width="6" height="6" /><rect x="30" y="32" width="8" height="8" /><rect x="46" y="30" width="6" height="6" /><rect x="60" y="32" width="6" height="6" /><rect x="72" y="30" width="6" height="6" />
            <rect x="10" y="46" width="6" height="6" /><rect x="24" y="44" width="6" height="6" /><rect x="38" y="46" width="6" height="6" /><rect x="52" y="44" width="8" height="8" /><rect x="68" y="46" width="6" height="6" />
            <rect x="32" y="58" width="6" height="6" /><rect x="44" y="60" width="6" height="6" /><rect x="58" y="58" width="6" height="6" /><rect x="70" y="60" width="8" height="8" />
            <rect x="32" y="70" width="8" height="8" /><rect x="48" y="72" width="6" height="6" /><rect x="62" y="70" width="6" height="6" />
          </g>
        </svg>
        <figcaption>aponte a câmera</figcaption>
      </figure>
      <div className="cena-pix__dedo" />
    </div>
  );
}

/** Cena Aberto agora: sol e lua cruzam o arco; badge vira e o cardápio sobe (cartaz papel). */
export function CenaAbertoAgora() {
  const ref = useGsapCena<HTMLDivElement>((root, gsap) => {
    const hora = root.querySelector<SVGTextElement>('.cena-aberto__hora');
    const wpp = root.querySelector<HTMLElement>('.cena-aberto__wpp');
    const mapa = root.querySelector<HTMLElement>('.cena-aberto__mapa');
    const setHora = (t: string) => () => { if (hora) hora.textContent = t; };
    // Deslocamento medido no DOM — nada de altura hardcoded (spec §Cenas, 04)
    const passo = wpp && mapa ? mapa.offsetTop - wpp.offsetTop : 56;
    // O ciclo começa E termina no estado "aberto/dia" (estado t0 == estado
    // final): loop sem emenda e reduced-motion mostra a página aberta.
    const tl = gsap.timeline({ repeat: -1 });
    tl.set('.cena-aberto__orbita', { attr: { transform: 'rotate(-6 120 180)' } })
      .set('.cena-aberto__sol', { opacity: 1 })
      .set('.cena-aberto__lua', { opacity: 0 })
      .set('.cena-aberto__face--aberto', { opacity: 1, rotateX: 0 })
      .set('.cena-aberto__face--fechado', { opacity: 0, rotateX: 90 })
      .set('.cena-aberto__cardapio', { y: -passo * 2 })
      .set(['.cena-aberto__wpp', '.cena-aberto__mapa'], { y: passo })
      .set('.cena-aberto__pin', { opacity: 1 })
      .call(setHora('12:00'))
      // dia aberto (respiro)
      .to({}, { duration: 1.6 })
      // entardecer: sol desce até o horizonte e vira lua
      .to('.cena-aberto__orbita', { attr: { transform: 'rotate(64 120 180)' }, duration: 1.4, ease: 'none' })
      .call(setHora('17:59'))
      .to('.cena-aberto__sol', { opacity: 0, duration: 0.4 })
      .to('.cena-aberto__lua', { opacity: 1, duration: 0.4 }, '<')
      .call(setHora('22:00'))
      // fecha: badge volta, cardápio desce
      .to('.cena-aberto__face--aberto', { rotateX: -90, opacity: 0, duration: 0.35, ease: 'power2.in' }, '+=0.2')
      .to('.cena-aberto__face--fechado', { rotateX: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.7)' }, '-=0.05')
      .to('.cena-aberto__pin', { opacity: 0, duration: 0.25 }, '<')
      .to('.cena-aberto__cardapio', { y: 0, duration: 0.5, ease: 'power3.inOut' }, '-=0.2')
      .to(['.cena-aberto__wpp', '.cena-aberto__mapa'], { y: 0, duration: 0.5, ease: 'power3.inOut' }, '<')
      // madrugada (respiro) e o astro volta escondido para o leste
      .to({}, { duration: 1.0 })
      .set('.cena-aberto__orbita', { attr: { transform: 'rotate(-82 120 180)' } })
      .set('.cena-aberto__lua', { opacity: 0 })
      .set('.cena-aberto__sol', { opacity: 1 })
      // amanhece: sol sobe até o meio-dia
      .call(setHora('07:00'))
      .to('.cena-aberto__orbita', { attr: { transform: 'rotate(-6 120 180)' }, duration: 1.6, ease: 'none' })
      .call(setHora('12:00'))
      // reabre: badge vira, cardápio sobe com pin — de volta ao estado t0
      .to('.cena-aberto__face--fechado', { rotateX: 90, opacity: 0, duration: 0.35, ease: 'power2.in' })
      .to('.cena-aberto__face--aberto', { rotateX: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.7)' }, '-=0.05')
      .to('.cena-aberto__cardapio', { y: -passo * 2, duration: 0.55, ease: 'power3.inOut' }, '+=0.2')
      .to(['.cena-aberto__wpp', '.cena-aberto__mapa'], { y: passo, duration: 0.55, ease: 'power3.inOut' }, '<')
      .to('.cena-aberto__pin', { opacity: 1, scale: 1.2, duration: 0.3, ease: 'back.out(2)' });
    return tl;
  });

  return (
    <div className="cena cena-aberto" aria-hidden="true" ref={ref}>
      <div className="cena-aberto__ceu">
        <svg viewBox="0 0 240 210">
          <path d="M20 180 A 100 100 0 0 1 220 180" fill="none" stroke="var(--mkt-samambaia)" strokeWidth="2" strokeDasharray="4 7" />
          <line x1="8" y1="180" x2="232" y2="180" stroke="var(--mkt-mata)" strokeWidth="2.5" strokeLinecap="round" />
          <g className="cena-aberto__orbita" transform="rotate(-82 120 180)">
            <g transform="translate(220 180)">
              <circle className="cena-aberto__sol" r="16" fill="var(--mkt-flor)" stroke="var(--mkt-mata)" strokeWidth="2.5" />
              <path className="cena-aberto__lua" d="M6 -12 A 13 13 0 1 0 6 12 A 10.5 10.5 0 0 1 6 -12 Z" fill="var(--mkt-mata)" />
            </g>
          </g>
          <text className="cena-aberto__hora" x="120" y="204" textAnchor="middle">07:00</text>
        </svg>
      </div>
      <div className="cena-aberto__pagina">
        <span className="cena-aberto__badge">
          <span className="cena-aberto__face cena-aberto__face--fechado">○ fechado</span>
          <span className="cena-aberto__face cena-aberto__face--aberto">● aberto agora</span>
        </span>
        <span className="cena-aberto__link cena-aberto__wpp"><span>💬</span> Pedir pelo WhatsApp</span>
        <span className="cena-aberto__link cena-aberto__mapa"><span>📍</span> Como chegar</span>
        <span className="cena-aberto__link cena-aberto__link--destaque cena-aberto__cardapio">
          <span>🍽</span> Cardápio do almoço <b className="cena-aberto__pin">✿</b>
        </span>
      </div>
    </div>
  );
}

/** Cena Guardião: feixe varre, o 404 cai, escudo alerta — e fecha no resolvido (cartaz rosa). */
export function CenaGuardiao() {
  const ref = useGsapCena<HTMLDivElement>((root, gsap) => {
    const status = root.querySelector<HTMLElement>('.cena-guardiao__status');
    const toastTxt = root.querySelector<HTMLElement>('.cena-guardiao__toast-txt');
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.4 });
    tl.set('.cena-guardiao__feixe', { top: '-18%', opacity: 0 })
      .set('.cena-guardiao__toast', { opacity: 0, y: 8 })
      .set('.cena-guardiao__caido', { rotate: 0, borderColor: 'var(--mkt-samambaia)', backgroundColor: '#ffffff' })
      .set('.cena-guardiao__escudo-alerta', { opacity: 0 })
      .set('.cena-guardiao__escudo-folha', { opacity: 1 })
      .call(() => {
        if (status) { status.textContent = '200 ✓'; status.style.color = ''; }
        if (toastTxt) toastTxt.textContent = '⚠ promo-antiga.com saiu do ar — avisamos você, e só você';
      })
      // 1ª varredura: tudo verde
      .to('.cena-guardiao__feixe', { opacity: 1, duration: 0.15 }, 0.3)
      .to('.cena-guardiao__feixe', { top: '108%', duration: 1.0, ease: 'none' }, 0.3)
      .set('.cena-guardiao__feixe', { opacity: 0 })
      // 2ª varredura: acha o 404
      .set('.cena-guardiao__feixe', { top: '-18%' }, '+=0.7')
      .to('.cena-guardiao__feixe', { opacity: 1, duration: 0.15 })
      .to('.cena-guardiao__feixe', { top: '108%', duration: 1.0, ease: 'none' }, '<')
      .call(() => {
        if (status) { status.textContent = '404 ✕'; status.style.color = 'var(--mkt-ipe-profundo)'; }
      }, undefined, '-=0.55')
      .to('.cena-guardiao__caido', { rotate: -1.5, borderColor: 'var(--mkt-ipe-profundo)', backgroundColor: '#fdf3f6', duration: 0.35 }, '-=0.5')
      .set('.cena-guardiao__feixe', { opacity: 0 })
      // escudo alerta + toast
      .to('.cena-guardiao__escudo-folha', { opacity: 0, duration: 0.2 })
      .to('.cena-guardiao__escudo-alerta', { opacity: 1, duration: 0.2 }, '<')
      .fromTo('.cena-guardiao__escudo', { scale: 1 }, { scale: 1.15, duration: 0.18, yoyo: true, repeat: 3, transformOrigin: 'center' })
      .to('.cena-guardiao__toast', { opacity: 1, y: 0, duration: 0.35 }, '-=0.3')
      // resolução: fecha no verde
      .call(() => { if (toastTxt) toastTxt.textContent = '✓ Link trocado no painel — tudo verde de novo'; }, undefined, '+=1.6')
      .call(() => { if (status) { status.textContent = '200 ✓'; status.style.color = ''; } })
      .to('.cena-guardiao__caido', { rotate: 0, borderColor: 'var(--mkt-samambaia)', backgroundColor: '#ffffff', duration: 0.4 })
      .to('.cena-guardiao__escudo-alerta', { opacity: 0, duration: 0.2 })
      .to('.cena-guardiao__escudo-folha', { opacity: 1, duration: 0.2 }, '<');
    return tl;
  });

  return (
    <div className="cena cena-guardiao" aria-hidden="true" ref={ref}>
      <svg className="cena-guardiao__escudo" viewBox="0 0 60 68">
        <path d="M30 3 L55 12 V34 C55 50 44 60 30 65 C16 60 5 50 5 34 V12 Z" fill="var(--mkt-flor)" stroke="var(--mkt-mata)" strokeWidth="3" strokeLinejoin="round" />
        <path className="cena-guardiao__escudo-folha" d="M30 44 C 26 36, 27 26, 34 20 C 40 26, 40 36, 34 43 C 32.5 44.5, 31 44.8, 30 44 Z M30 44 C 29 38, 29 30, 32 24" fill="none" stroke="var(--mkt-mata)" strokeWidth="2.5" strokeLinecap="round" />
        <text className="cena-guardiao__escudo-alerta" x="30" y="41" textAnchor="middle">!</text>
      </svg>
      <div className="cena-guardiao__lista">
        <span className="cena-guardiao__feixe" />
        <span className="cena-guardiao__item">meusite.com.br <b>200 ✓</b></span>
        <span className="cena-guardiao__item cena-guardiao__caido">promo-antiga.com <b className="cena-guardiao__status">200 ✓</b></span>
        <span className="cena-guardiao__item">instagram.com/cafe <b>200 ✓</b></span>
      </div>
      <div className="cena-guardiao__toast"><span className="cena-guardiao__toast-txt">⚠ promo-antiga.com saiu do ar — avisamos você, e só você</span></div>
    </div>
  );
}

const DIAS_METRICAS = [
  { dia: 'S', valor: 34 }, { dia: 'T', valor: 58 }, { dia: 'Q', valor: 42 }, { dia: 'Q', valor: 76 },
  { dia: 'S', valor: 64 }, { dia: 'S', valor: 90, pico: true }, { dia: 'D', valor: 71 },
];

/** Cena Métricas: painel claro, contadores, barras, tooltip no pico e selo LGPD (cartaz mata). */
export function CenaMetricas() {
  const ref = useGsapCena<HTMLDivElement>((root, gsap) => {
    const vEl = root.querySelector<HTMLElement>('.cena-metricas__views');
    const cEl = root.querySelector<HTMLElement>('.cena-metricas__cliques');
    const contador = { views: 0, cliques: 0 };
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 3.6 });
    tl.set('.cena-metricas__barra', { height: '0%' })
      .set(['.cena-metricas__tooltip', '.cena-metricas__selo'], { opacity: 0 })
      .call(() => {
        contador.views = 0;
        contador.cliques = 0;
        if (vEl) vEl.textContent = '0';
        if (cEl) cEl.textContent = '0';
      })
      .to(contador, {
        views: 1284, cliques: 435, duration: 1.4, ease: 'power2.out',
        onUpdate: () => {
          if (vEl) vEl.textContent = String(Math.round(contador.views)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
          if (cEl) cEl.textContent = String(Math.round(contador.cliques));
        },
      }, 0.2);
    root.querySelectorAll<HTMLElement>('.cena-metricas__barra').forEach((barra, i) => {
      tl.to(barra, { height: `${barra.dataset.valor}%`, duration: 0.55, ease: 'power3.out' }, 0.25 + i * 0.09);
    });
    tl.fromTo('.cena-metricas__tooltip', { y: 14 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.6)' }, '+=0.15')
      .fromTo('.cena-metricas__selo', { scale: 2.4, rotate: -14 }, { scale: 1, rotate: -4, opacity: 1, duration: 0.45, ease: 'power4.in' }, '+=0.2');
    return tl;
  });

  return (
    <div className="cena cena-metricas" aria-hidden="true" ref={ref}>
      <div className="cena-metricas__painel">
        <div className="cena-metricas__cabecalho">
          <h3>Últimos 7 dias</h3>
          <div className="cena-metricas__contadores">
            <span><b className="cena-metricas__views">0</b> visitas</span>
            <span><b className="cena-metricas__cliques">0</b> cliques</span>
          </div>
        </div>
        <div className="cena-metricas__grafico">
          {DIAS_METRICAS.map((p, i) => (
            <div className={p.pico ? 'cena-metricas__col cena-metricas__col--pico' : 'cena-metricas__col'} key={i}>
              {p.pico ? <span className="cena-metricas__tooltip">sábado · 90 cliques</span> : null}
              <span className="cena-metricas__barra" data-valor={p.valor} />
              <span className="cena-metricas__dia">{p.dia}</span>
            </div>
          ))}
        </div>
        <div className="cena-metricas__rodape"><span>🍪</span> <s>cookies</s> · nada de banner de consentimento — o IP nunca é guardado</div>
        <span className="cena-metricas__selo">LGPD de fábrica ✿</span>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Reescrever `CartazCenas.css`** (estilos estáticos; estados iniciais/finais são do GSAP — sem keyframes, sem `--visivel`)

```css
.cena { position: relative; max-width: 460px; margin-inline: auto; }

/* ---- PIX (cartaz amarelo) ---- */
.cena-pix { display: flex; gap: 22px; align-items: flex-start; justify-content: center; flex-wrap: wrap; padding-bottom: 24px; }

.cena-pix__cartao {
  position: relative;
  display: grid;
  gap: 12px;
  width: 270px;
  background: var(--mkt-papel-claro);
  border: 2px solid var(--mkt-mata);
  box-shadow: 8px 8px 0 var(--mkt-mata);
  padding: 22px;
}

.cena-pix__rotulo { font-family: var(--mkt-font-mono); font-size: 0.62rem; text-transform: uppercase; letter-spacing: 0.12em; color: var(--mkt-ipe-profundo); }
.cena-pix__chave { font-family: var(--mkt-font-mono); font-size: 0.92rem; color: var(--mkt-mata); }

.cena-pix__botao {
  justify-self: start;
  background: var(--mkt-mata);
  color: var(--mkt-papel);
  font-weight: 700;
  font-size: 0.85rem;
  padding: 11px 18px;
  border-radius: 4px;
}

.cena-pix__toast {
  position: absolute;
  right: -10px;
  bottom: -16px;
  font-family: var(--mkt-font-mono);
  font-size: 0.62rem;
  background: var(--mkt-mata);
  color: var(--mkt-flor);
  padding: 8px 13px;
  border-radius: 4px;
  opacity: 0;
}

.cena-pix__flor { position: absolute; top: -18px; left: -14px; font-size: 1.8rem; color: var(--mkt-ipe); opacity: 0; z-index: 3; }

.cena-pix__qr {
  margin: 0;
  width: 148px;
  background: var(--mkt-papel-claro);
  border: 2px solid var(--mkt-mata);
  box-shadow: 8px 8px 0 var(--mkt-mata);
  padding: 14px;
  opacity: 0;
}
.cena-pix__qr svg { display: block; width: 100%; }
.cena-pix__qr figcaption { font-family: var(--mkt-font-mono); font-size: 0.58rem; text-transform: uppercase; letter-spacing: 0.1em; text-align: center; margin-top: 8px; color: var(--mkt-mata); }

.cena-pix__dedo {
  position: absolute;
  top: 0;
  left: 0;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--mkt-ipe) 35%, transparent);
  border: 2px solid var(--mkt-ipe);
  opacity: 0;
  pointer-events: none;
  z-index: 6;
}

/* ---- Aberto agora (cartaz papel) ---- */
.cena-aberto { display: flex; gap: 28px; align-items: center; justify-content: center; flex-wrap: wrap; }

.cena-aberto__ceu { width: 220px; }
.cena-aberto__ceu svg { width: 100%; overflow: visible; }
.cena-aberto__hora { font-family: var(--mkt-font-mono); font-size: 13px; fill: var(--mkt-mata); }

.cena-aberto__pagina {
  width: 250px;
  display: grid;
  gap: 10px;
  background: var(--mkt-papel-claro);
  border: 2px solid var(--mkt-mata);
  border-radius: 16px;
  padding: 18px;
}

.cena-aberto__badge { position: relative; justify-self: center; height: 26px; width: 140px; }
.cena-aberto__face {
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
}
.cena-aberto__face--fechado { background: var(--mkt-mata); color: var(--mkt-papel); }
.cena-aberto__face--aberto { background: var(--mkt-flor); color: var(--mkt-mata); }

.cena-aberto__link {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #fff;
  border: 1.5px solid color-mix(in srgb, var(--mkt-mata) 35%, transparent);
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--mkt-mata);
}
.cena-aberto__link--destaque { border-color: var(--mkt-ipe); border-width: 2px; }
.cena-aberto__pin { margin-left: auto; color: var(--mkt-ipe); opacity: 0; }

/* ---- Guardião (cartaz rosa / fundo ipê-profundo) ---- */
.cena-guardiao { max-width: 480px; }

.cena-guardiao__escudo { position: absolute; top: -26px; right: -18px; width: 60px; z-index: 4; }
.cena-guardiao__escudo-alerta { font-size: 26px; font-weight: 700; font-family: var(--mkt-font-body); fill: var(--mkt-mata); opacity: 0; }

.cena-guardiao__lista {
  position: relative;
  display: grid;
  gap: 10px;
  background: var(--mkt-papel-claro);
  border: 2px solid var(--mkt-mata);
  border-radius: 6px;
  padding: 18px;
  overflow: hidden;
}

.cena-guardiao__item {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: var(--mkt-font-mono);
  font-size: 0.75rem;
  color: var(--mkt-mata);
  background: #fff;
  border: 1.5px solid var(--mkt-samambaia);
  border-radius: 8px;
  padding: 10px 12px;
}
.cena-guardiao__item b { font-weight: 700; }

.cena-guardiao__feixe {
  position: absolute;
  inset-inline: 0;
  top: -18%;
  height: 34px;
  background: linear-gradient(to bottom, transparent, color-mix(in srgb, var(--mkt-flor) 55%, transparent), transparent);
  opacity: 0;
  z-index: 2;
}

.cena-guardiao__toast {
  margin-top: 14px;
  display: flex;
  gap: 10px;
  align-items: center;
  background: var(--mkt-mata);
  color: var(--mkt-flor);
  font-family: var(--mkt-font-mono);
  font-size: 0.72rem;
  padding: 11px 14px;
  border-radius: 6px;
  opacity: 0;
}

/* ---- Métricas (cartaz mata) ---- */
.cena-metricas__painel {
  position: relative;
  background: var(--mkt-papel-claro);
  color: var(--mkt-mata);
  border: 2px solid var(--mkt-mata);
  border-radius: 10px;
  padding: 20px 20px 14px;
  box-shadow: 10px 10px 0 rgba(0, 0, 0, 0.35);
}

.cena-metricas__cabecalho { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.cena-metricas__cabecalho h3 { font-family: var(--mkt-font-mono); font-size: 0.66rem; font-weight: 500; text-transform: uppercase; letter-spacing: 0.12em; margin: 0; color: var(--mkt-ipe-profundo); }
.cena-metricas__contadores { display: flex; gap: 14px; font-family: var(--mkt-font-mono); font-size: 0.78rem; }
.cena-metricas__contadores b { color: var(--mkt-ipe); }

.cena-metricas__grafico { display: flex; gap: 10px; align-items: flex-end; height: 150px; padding-top: 26px; }
.cena-metricas__col { position: relative; flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; height: 100%; }
.cena-metricas__barra { width: 100%; height: 0%; background: var(--mkt-samambaia); border-radius: 5px 5px 0 0; }
.cena-metricas__col--pico .cena-metricas__barra { background: var(--mkt-ipe); }
.cena-metricas__dia { font-family: var(--mkt-font-mono); font-size: 0.62rem; color: color-mix(in srgb, var(--mkt-mata) 60%, transparent); }

.cena-metricas__tooltip {
  position: absolute;
  top: -22px;
  left: 50%;
  transform: translateX(-50%);
  font-family: var(--mkt-font-mono);
  font-size: 0.62rem;
  background: var(--mkt-mata);
  color: var(--mkt-flor);
  padding: 6px 10px;
  border-radius: 5px;
  white-space: nowrap;
  opacity: 0;
  z-index: 3;
}
.cena-metricas__tooltip::after { content: ''; position: absolute; left: 50%; bottom: -4px; width: 8px; height: 8px; background: var(--mkt-mata); transform: translateX(-50%) rotate(45deg); }

.cena-metricas__rodape {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1.5px dashed color-mix(in srgb, var(--mkt-mata) 25%, transparent);
  font-size: 0.72rem;
  color: color-mix(in srgb, var(--mkt-mata) 75%, transparent);
}

.cena-metricas__selo {
  position: absolute;
  right: -14px;
  bottom: -16px;
  font-family: var(--mkt-font-mono);
  font-size: 0.6rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  background: var(--mkt-flor);
  color: var(--mkt-mata);
  border: 2px solid var(--mkt-mata);
  padding: 8px 13px;
  transform: rotate(-4deg);
  opacity: 0;
}
```

- [ ] **Step 3: Simplificar `Cartaz.tsx`** (a classe `mkt-cartaz--visivel` fica sem consumidor)

```tsx
import type { ReactNode } from 'react';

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
  const classes = ['mkt-cartaz', `mkt-cartaz--${cor}`, invertido ? 'mkt-cartaz--invertido' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <section className={classes}>
      <div className="mkt-container mkt-cartaz__grid">
        <div className="mkt-cartaz__texto">
          <p className="mkt-eyebrow">{eyebrow}</p>
          <h2 className="mkt-display mkt-cartaz__titulo">{titulo}</h2>
          <p className="mkt-cartaz__lead">{texto}</p>
        </div>
        <div className="mkt-cartaz__cena">{cena}</div>
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Verificar**

Run (em `frontend/`): `npx tsc -b` — sem erros.
Com `npm run dev`: na home e em `/recursos`, as 4 cenas animam ao entrar na viewport, pausam fora, repetem em loop; nenhum estouro de layout nos 4 cartazes (conferir também `mkt-cartaz--invertido`).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/marketing/CartazCenas.tsx frontend/src/components/marketing/CartazCenas.css frontend/src/components/marketing/Cartaz.tsx
git commit -m "feat: cenas dos cartazes redesenhadas com timelines GSAP" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01FqpoJA8nSWHdWttvFkmgwp"
```

---

### Task 4: `CenaMontagem` sincronizada (3 passos ↔ celular)

**Files:**
- Modify (reescrever): `frontend/src/components/marketing/CenaMontagem.tsx`
- Modify (reescrever): `frontend/src/components/marketing/CenaMontagem.css`

**Interfaces:**
- Consumes: `useGsapCena` (Task 1); classes `.mkt-fone*` de `fone.css` (Task 2).
- Produces: export `CenaMontagem` inalterado (sem props); `HomePage` não muda.

- [ ] **Step 1: Reescrever `CenaMontagem.tsx`** (a copy das etapas NÃO muda)

```tsx
import { useGsapCena } from '../../hooks/useGsapCena';
import './fone.css';
import './CenaMontagem.css';

const ETAPAS = [
  'Garanta seu endereço — ramo.bio/você, grátis e sem cartão',
  'Monte sua página — links, PIX, horários, contato e o tema com a sua cara',
  'Cole o link na bio — Instagram, TikTok, WhatsApp: tudo seu, num lugar só',
];

/**
 * Cena-mestra "Como funciona": os três passos acontecem no celular, em
 * capítulos sincronizados — o <li> do capítulo corrente ganha .ativo
 * (spec §Cenas, 02). Ilustração da ideia — NÃO usa o PageRenderer.
 */
export function CenaMontagem() {
  const ref = useGsapCena<HTMLElement>((root, gsap) => {
    const passos = root.querySelectorAll<HTMLElement>('.mkt-montagem__etapa');
    const url = root.querySelector<HTMLElement>('.montagem-url__digitado');
    const acender = (i: number) => () => {
      passos.forEach((p, j) => p.classList.toggle('ativo', i === j));
    };
    const ALVO = 'cafejardim';
    const digitacao = { p: 0 };
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.6 });
    tl.set(['.montagem-fone .mkt-fone__avatar', '.montagem-fone .mkt-fone__nome', '.montagem-fone .mkt-fone__badge', '.montagem-fone .mkt-fone__link', '.montagem-url__check'], { opacity: 0 })
      .set('.montagem-insta', { y: '120%' })
      .set('.montagem-fone .mkt-fone__dedo', { opacity: 0 })
      .call(() => { digitacao.p = 0; if (url) url.textContent = ''; })
      // capítulo 1 — endereço
      .call(acender(0))
      .to('.montagem-url__caret', { opacity: 0, duration: 0.35, repeat: 3, yoyo: true }, 0.2)
      .to(digitacao, {
        p: 1, duration: 1.0, ease: 'none',
        onUpdate: () => {
          if (url) url.textContent = ALVO.slice(0, Math.round(digitacao.p * ALVO.length));
        },
      }, 0.3)
      .fromTo('.montagem-url__check', { scale: 0.6 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2)' })
      // capítulo 2 — montar
      .call(acender(1), undefined, '+=0.7')
      .fromTo('.montagem-fone .mkt-fone__avatar', { scale: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(2)' })
      .to('.montagem-fone .mkt-fone__nome', { opacity: 1, duration: 0.3 }, '-=0.1')
      .fromTo('.montagem-fone .mkt-fone__badge', { rotateX: -90 }, { rotateX: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.7)' })
      .fromTo('.montagem-l1', { y: 16 }, { y: 0, opacity: 1, duration: 0.35, ease: 'back.out(1.4)' })
      .fromTo('.montagem-l2', { y: 16 }, { y: 0, opacity: 1, duration: 0.35, ease: 'back.out(1.4)' }, '-=0.15')
      .fromTo('.montagem-l3', { y: 16 }, { y: 0, opacity: 1, duration: 0.35, ease: 'back.out(1.4)' }, '-=0.15')
      // capítulo 3 — colar na bio
      .call(acender(2), undefined, '+=0.7')
      .to('.montagem-insta', { y: '0%', duration: 0.55, ease: 'power3.out' })
      .fromTo('.montagem-fone .mkt-fone__dedo', { x: 60, y: 400 }, { x: 74, y: 372, opacity: 1, duration: 0.5 }, '-=0.1')
      .to('.montagem-fone .mkt-fone__dedo', { scale: 0.75, duration: 0.12, yoyo: true, repeat: 1 })
      .fromTo('.montagem-insta__link', { backgroundColor: 'rgba(226, 62, 116, 0)' }, { backgroundColor: 'rgba(226, 62, 116, 0.14)', duration: 0.3 }, '<')
      .to('.montagem-fone .mkt-fone__dedo', { opacity: 0, duration: 0.3 }, '+=0.3');
    return tl;
  });

  return (
    <section className="mkt-montagem" aria-label="Como uma página Ramo entra no ar" ref={ref}>
      <div className="mkt-container mkt-montagem__grid">
        <div className="mkt-montagem__texto">
          <p className="mkt-eyebrow">Como funciona</p>
          <h2 className="mkt-display mkt-montagem__titulo">
            No ar em <em>três passos</em>.
          </h2>
          <ol className="mkt-montagem__etapas">
            {ETAPAS.map((etapa) => (
              <li key={etapa} className="mkt-montagem__etapa">
                {etapa}
              </li>
            ))}
          </ol>
        </div>

        <div className="mkt-fone mkt-fone--claro montagem-fone" aria-hidden="true">
          <div className="mkt-fone__notch" />
          <div className="mkt-fone__tela">
            <div className="montagem-url">
              ramo.bio/<span className="montagem-url__digitado" />
              <span className="montagem-url__caret" />
              <span className="montagem-url__check">✓ seu</span>
            </div>
            <span className="mkt-fone__avatar">☕</span>
            <p className="mkt-fone__nome">Café Jardim</p>
            <span className="mkt-fone__badge">● aberto agora</span>
            <div className="mkt-fone__links">
              <span className="mkt-fone__link montagem-l1"><span>💬</span> WhatsApp</span>
              <span className="mkt-fone__link montagem-l2"><span>📋</span> Cardápio</span>
              <span className="mkt-fone__link montagem-l3"><span>⚡</span> PIX</span>
            </div>
            <div className="montagem-insta">
              <div className="montagem-insta__topo">
                <span className="montagem-insta__pic" />
                <div>
                  <div className="montagem-insta__nick">@cafejardim</div>
                  <div className="montagem-insta__legenda">café de bairro · pães · plantas</div>
                </div>
              </div>
              <span className="montagem-insta__link">🔗 ramo.bio/cafejardim</span>
            </div>
            <div className="mkt-fone__dedo" />
          </div>
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Reescrever `CenaMontagem.css`** (mantém seção/grid/etapas; o celular velho de retângulos morre — o quadro agora vem de `fone.css`)

```css
.mkt-montagem {
  padding-block: clamp(56px, 8vw, 96px);
  background: var(--mkt-mata);
  color: var(--mkt-papel);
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
  padding: var(--space-3) var(--space-4);
  border: 1.5px solid color-mix(in srgb, var(--mkt-papel) 28%, transparent);
  border-radius: 14px;
  transition: border-color 300ms, background 300ms;
}

.mkt-montagem__etapa::before {
  content: '✿ ';
  color: var(--mkt-flor);
}

.mkt-montagem__etapa.ativo {
  border-color: var(--mkt-flor);
  background: color-mix(in srgb, var(--mkt-flor) 8%, transparent);
}

/* Pílula de navegador dentro da tela */
.montagem-url {
  display: flex;
  align-items: center;
  gap: 4px;
  width: max-content;
  margin: 0 auto 12px;
  font-family: var(--mkt-font-mono);
  font-size: 0.7rem;
  color: var(--mkt-mata);
  background: #fff;
  border: 1.5px solid color-mix(in srgb, var(--mkt-mata) 40%, transparent);
  border-radius: 999px;
  padding: 8px 14px;
}
.montagem-url__digitado { color: var(--mkt-ipe); font-weight: 700; }
.montagem-url__caret { width: 1.5px; height: 12px; background: var(--mkt-ipe); }
.montagem-url__check {
  font-size: 0.6rem;
  background: var(--mkt-mata);
  color: var(--mkt-flor);
  border-radius: 999px;
  padding: 4px 10px;
  margin-left: 4px;
  opacity: 0;
}

/* Cartão estilo Instagram que sobe no capítulo 3 */
.montagem-insta {
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 10px;
  z-index: 4;
  background: #fff;
  color: var(--mkt-mata);
  border: 1.5px solid color-mix(in srgb, var(--mkt-mata) 25%, transparent);
  border-radius: 16px;
  padding: 14px;
  box-shadow: 0 -6px 24px rgba(0, 0, 0, 0.12);
  transform: translateY(120%);
}
.montagem-insta__topo { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.montagem-insta__pic { width: 34px; height: 34px; border-radius: 50%; background: conic-gradient(var(--mkt-flor), var(--mkt-ipe), var(--mkt-samambaia), var(--mkt-flor)); }
.montagem-insta__nick { font-weight: 700; font-size: 0.78rem; }
.montagem-insta__legenda { font-size: 0.68rem; color: color-mix(in srgb, var(--mkt-mata) 66%, transparent); }
.montagem-insta__link {
  display: inline-block;
  font-family: var(--mkt-font-mono);
  font-size: 0.68rem;
  color: var(--mkt-ipe);
  border: 1.5px dashed var(--mkt-ipe);
  border-radius: 8px;
  padding: 6px 10px;
  margin-top: 4px;
}

@media (max-width: 780px) {
  .mkt-montagem__grid { grid-template-columns: 1fr; justify-items: center; gap: var(--space-5); }
}
```

- [ ] **Step 3: Verificar**

Run (em `frontend/`): `npx tsc -b` — sem erros.
Com `npm run dev`: na home, os capítulos rodam em loop e o passo corrente acende (borda flor) em sincronia com o celular; a lista continua legível como conteúdo real (só o celular é `aria-hidden`).

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/marketing/CenaMontagem.tsx frontend/src/components/marketing/CenaMontagem.css
git commit -m "feat: cena Como funciona sincronizada com os tres passos" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01FqpoJA8nSWHdWttvFkmgwp"
```

---

### Task 5: Mocks por template + `PhoneMockup` com prop `data`

**Files:**
- Create: `frontend/src/data/mockTemplates.ts`
- Modify: `frontend/src/components/marketing/PhoneMockup.tsx`

**Interfaces:**
- Consumes: `PublicPageData` de `types/page.ts`; `mockCafeJardim` de `data/mockCafeJardim.ts`.
- Produces: exports `mockBarAurora`, `mockBarbeariaVila`, `mockAnaCria` (todos `PublicPageData`); `PhoneMockup({ data?: PublicPageData; preset?: ThemePreset; caption?: string })` — Tasks 6 e 7 consomem.

- [ ] **Step 1: Criar `mockTemplates.ts`**

```ts
import type { PublicPageData } from '../types/page';

// Exemplos por template do site de marketing (spec
// 2026-07-10-desenhos-marketing-design §Exemplos): cada preset padrão vira um
// exemplo com conteúdo próprio. accentColor vazio para o acento do preset
// prevalecer no mockup. Conteúdo enxuto: grupo principal + 1 grupo dobrável.

export const mockBarAurora: PublicPageData = {
  slug: 'baraurora',
  displayName: 'Bar Aurora',
  bio: 'Coquetéis autorais e vinil até tarde, no coração do centro.',
  avatarUrl: null,
  theme: {
    preset: 'noite',
    accentColor: '',
    buttonShape: 'reto',
    fontPair: 'moderno',
    showStem: true,
    livingTheme: false,
  },
  openNow: {
    enabled: true,
    open: true,
    label: 'Aberto · fecha à 1h',
    timezone: 'America/Sao_Paulo',
  },
  pix: {
    enabled: true,
    keyType: 'ALEATORIA',
    key: '9f2b6a51-7c04-4de2-9b1f-3a8e5d2c7f10',
    merchantName: 'Bar Aurora LTDA',
  },
  vcard: { enabled: false, phone: '', email: '' },
  social: [
    { platform: 'instagram', url: 'https://instagram.com/baraurora' },
    { platform: 'site', url: 'https://baraurora.com.br' },
  ],
  groups: [
    {
      id: 'grupo-principal',
      title: null,
      collapsible: false,
      links: [
        { id: 'link-drinques', title: 'Drinques da casa', url: 'https://baraurora.com.br/drinques', emoji: '🍸', highlighted: true, highlightOnlyWhenOpen: false, badge: null },
        { id: 'link-programacao', title: 'Programação da semana', url: 'https://baraurora.com.br/agenda', emoji: '🎶', highlighted: false, highlightOnlyWhenOpen: false, badge: null },
        { id: 'link-reservas', title: 'Reservar mesa', url: 'https://baraurora.com.br/reservas', emoji: null, highlighted: false, highlightOnlyWhenOpen: false, badge: null },
      ],
    },
    {
      id: 'grupo-eventos',
      title: 'Para eventos',
      collapsible: true,
      links: [
        { id: 'link-festas', title: 'Orçamento de festas', url: 'https://baraurora.com.br/festas', emoji: null, highlighted: false, highlightOnlyWhenOpen: false, badge: null },
        { id: 'link-shows', title: 'Espaço para shows', url: 'https://baraurora.com.br/shows', emoji: null, highlighted: false, highlightOnlyWhenOpen: false, badge: null },
      ],
    },
  ],
};

export const mockBarbeariaVila: PublicPageData = {
  slug: 'barbeariavila',
  displayName: 'Barbearia Vila',
  bio: 'Corte na régua, barba quente e cadeira marcada — desde 2015.',
  avatarUrl: null,
  theme: {
    preset: 'areia',
    accentColor: '',
    buttonShape: 'arredondado',
    fontPair: 'impacto',
    showStem: true,
    livingTheme: false,
  },
  openNow: {
    enabled: true,
    open: true,
    label: 'Aberto · fecha às 19h',
    timezone: 'America/Sao_Paulo',
  },
  pix: { enabled: false, keyType: '', key: '', merchantName: '' },
  vcard: {
    enabled: true,
    phone: '+5511988887777',
    email: 'contato@barbeariavila.com.br',
  },
  social: [
    { platform: 'instagram', url: 'https://instagram.com/barbeariavila' },
    { platform: 'whatsapp', url: 'https://wa.me/5511988887777' },
  ],
  groups: [
    {
      id: 'grupo-principal',
      title: null,
      collapsible: false,
      links: [
        { id: 'link-agenda', title: 'Agendar horário', url: 'https://barbeariavila.com.br/agenda', emoji: '📅', highlighted: true, highlightOnlyWhenOpen: false, badge: null },
        { id: 'link-precos', title: 'Tabela de preços', url: 'https://barbeariavila.com.br/precos', emoji: null, highlighted: false, highlightOnlyWhenOpen: false, badge: null },
        { id: 'link-mapa', title: 'Como chegar', url: 'https://maps.google.com/?q=barbearia+vila', emoji: '📍', highlighted: false, highlightOnlyWhenOpen: false, badge: null },
      ],
    },
    {
      id: 'grupo-cuidados',
      title: 'Cuidados',
      collapsible: true,
      links: [
        { id: 'link-produtos', title: 'Produtos que usamos', url: 'https://barbeariavila.com.br/produtos', emoji: null, highlighted: false, highlightOnlyWhenOpen: false, badge: null },
        { id: 'link-dicas', title: 'Dicas de barba', url: 'https://barbeariavila.com.br/dicas', emoji: null, highlighted: false, highlightOnlyWhenOpen: false, badge: null },
      ],
    },
  ],
};

export const mockAnaCria: PublicPageData = {
  slug: 'anacria',
  displayName: 'Ana Cria',
  bio: 'Vídeos sobre criar, empreender e viver de internet no Brasil.',
  avatarUrl: null,
  theme: {
    preset: 'ipe',
    accentColor: '',
    buttonShape: 'pilula',
    fontPair: 'amigavel',
    showStem: true,
    livingTheme: false,
  },
  openNow: { enabled: false, open: false, label: '', timezone: 'America/Sao_Paulo' },
  pix: {
    enabled: true,
    keyType: 'EMAIL',
    key: 'oi@anacria.com.br',
    merchantName: 'Ana Cria',
  },
  vcard: { enabled: false, phone: '', email: '' },
  social: [
    { platform: 'instagram', url: 'https://instagram.com/anacria' },
    { platform: 'youtube', url: 'https://youtube.com/@anacria' },
    { platform: 'tiktok', url: 'https://tiktok.com/@anacria' },
  ],
  groups: [
    {
      id: 'grupo-principal',
      title: null,
      collapsible: false,
      links: [
        { id: 'link-youtube', title: 'Canal no YouTube', url: 'https://youtube.com/@anacria', emoji: '▶', highlighted: true, highlightOnlyWhenOpen: false, badge: 'novo' },
        { id: 'link-loja', title: 'Lojinha', url: 'https://loja.anacria.com.br', emoji: '🛍', highlighted: false, highlightOnlyWhenOpen: false, badge: null },
        { id: 'link-news', title: 'Newsletter', url: 'https://anacria.com.br/news', emoji: '✉', highlighted: false, highlightOnlyWhenOpen: false, badge: null },
      ],
    },
    {
      id: 'grupo-parcerias',
      title: 'Parcerias',
      collapsible: true,
      links: [
        { id: 'link-midiakit', title: 'Mídia kit', url: 'https://anacria.com.br/midiakit', emoji: null, highlighted: false, highlightOnlyWhenOpen: false, badge: null },
        { id: 'link-comercial', title: 'Contato comercial', url: 'https://anacria.com.br/comercial', emoji: null, highlighted: false, highlightOnlyWhenOpen: false, badge: null },
      ],
    },
  ],
};
```

- [ ] **Step 2: `PhoneMockup` ganha prop `data`**

```tsx
import { useMemo } from 'react';
import type { PublicPageData, ThemePreset } from '../../types/page';
import { mockCafeJardim } from '../../data/mockCafeJardim';
import { PageRenderer } from '../PageRenderer/PageRenderer';
import './PhoneMockup.css';

interface PhoneMockupProps {
  /** Página exibida no quadro. Default: Café Jardim. */
  data?: PublicPageData;
  /** Sobrescreve o preset do data (ex.: vitrine de temas). */
  preset?: ThemePreset;
  caption?: string;
}

/**
 * Mockup de celular do site de marketing: renderiza uma página REAL
 * (PageRenderer + dados mock) dentro de um quadro de celular.
 * accentColor vazio para o acento do preset prevalecer; Tema Vivo desligado
 * para o mockup ficar determinístico.
 */
export function PhoneMockup({ data = mockCafeJardim, preset, caption }: PhoneMockupProps) {
  const pagina = useMemo(
    () => ({
      ...data,
      theme: { ...data.theme, preset: preset ?? data.theme.preset, accentColor: '', livingTheme: false },
    }),
    [data, preset],
  );

  return (
    <figure className="mkt-phone">
      <div className="mkt-phone__device">
        <div className="mkt-phone__notch" aria-hidden="true" />
        <div className="mkt-phone__screen" aria-label={`Exemplo de página Ramo no tema ${pagina.theme.preset}`}>
          <PageRenderer data={pagina} />
        </div>
      </div>
      {caption ? <figcaption className="mkt-phone__caption">{caption}</figcaption> : null}
    </figure>
  );
}
```

- [ ] **Step 3: Verificar**

Run (em `frontend/`): `npx tsc -b` — sem erros (os 3 mocks compilam contra `PublicPageData`; chamadas existentes de `PhoneMockup` seguem válidas).

- [ ] **Step 4: Commit**

```bash
git add frontend/src/data/mockTemplates.ts frontend/src/components/marketing/PhoneMockup.tsx
git commit -m "feat: mocks por template e PhoneMockup com prop data" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01FqpoJA8nSWHdWttvFkmgwp"
```

---

### Task 6: Carrossel infinito na home + remoção do ShowreelVideo

**Files:**
- Create: `frontend/src/components/marketing/CarrosselTemplates.tsx`
- Create: `frontend/src/components/marketing/CarrosselTemplates.css`
- Modify: `frontend/src/pages/marketing/HomePage.tsx` (função `Vitrine`, ~linhas 17–49)
- Delete: `frontend/src/components/marketing/ShowreelVideo.tsx`
- Modify: `frontend/src/styles/marketing.css` (remover `.mkt-vitrine__video`, `.mkt-vitrine__trilho`, `.mkt-vitrine__item`, ~linhas 766–777)

**Interfaces:**
- Consumes: `PhoneMockup({ data, caption })` e mocks (Task 5).
- Produces: `CarrosselTemplates()` sem props, usado só pela `Vitrine`.

- [ ] **Step 1: Criar `CarrosselTemplates.tsx`**

```tsx
import { mockCafeJardim } from '../../data/mockCafeJardim';
import { mockAnaCria, mockBarAurora, mockBarbeariaVila } from '../../data/mockTemplates';
import { PhoneMockup } from './PhoneMockup';
import './CarrosselTemplates.css';

const CARDS = [
  { data: mockCafeJardim, legenda: 'Tema Mata · pro café do bairro' },
  { data: mockBarAurora, legenda: 'Tema Noite · pra quem abre tarde' },
  { data: mockBarbeariaVila, legenda: 'Tema Areia · pra agenda cheia' },
  { data: mockAnaCria, legenda: 'Tema Ipê · pra quem cria' },
];

/**
 * Carrossel infinito da vitrine da home (spec §Exemplos): o trilho contém o
 * conjunto de templates duplicado; a animação CSS desloca -50% em loop sem
 * emenda. Pausa no hover/focus; reduced-motion vira trilho rolável.
 */
export function CarrosselTemplates() {
  return (
    <div className="mkt-carrossel">
      <div className="mkt-carrossel__trilho">
        <ul className="mkt-carrossel__grupo" aria-label="Exemplos de páginas Ramo por template">
          {CARDS.map((c) => (
            <li className="mkt-carrossel__item" key={c.data.slug}>
              <PhoneMockup data={c.data} caption={c.legenda} />
            </li>
          ))}
        </ul>
        <ul className="mkt-carrossel__grupo" aria-hidden="true">
          {CARDS.map((c) => (
            <li className="mkt-carrossel__item" key={c.data.slug}>
              <PhoneMockup data={c.data} caption={c.legenda} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Criar `CarrosselTemplates.css`**

```css
.mkt-carrossel {
  overflow: hidden;
  margin-top: var(--space-5);
  -webkit-mask-image: linear-gradient(to right, transparent, #000 8%, #000 92%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 8%, #000 92%, transparent);
}

.mkt-carrossel__trilho {
  display: flex;
  gap: var(--space-5);
  width: max-content;
  padding-block: var(--space-5);
  animation: mkt-carrossel-rolar 40s linear infinite;
}

.mkt-carrossel:hover .mkt-carrossel__trilho,
.mkt-carrossel:focus-within .mkt-carrossel__trilho {
  animation-play-state: paused;
}

.mkt-carrossel__grupo {
  display: flex;
  gap: var(--space-5);
  list-style: none;
  margin: 0;
  padding: 0;
}

.mkt-carrossel__item { width: 240px; flex-shrink: 0; }

/* Um grupo + um gap = metade exata do trilho → loop sem emenda */
@keyframes mkt-carrossel-rolar {
  to { transform: translateX(calc(-50% - (var(--space-5) / 2))); }
}

@media (prefers-reduced-motion: reduce) {
  .mkt-carrossel {
    overflow-x: auto;
    -webkit-mask-image: none;
    mask-image: none;
  }
  .mkt-carrossel__trilho { animation: none; width: auto; }
  .mkt-carrossel__grupo[aria-hidden='true'] { display: none; }
}
```

- [ ] **Step 3: Atualizar a `Vitrine` no `HomePage.tsx`**

Remover o const `TEMAS_VITRINE`, os imports de `PhoneMockup` e `ShowreelVideo`, e importar `CarrosselTemplates`:

```tsx
import { CarrosselTemplates } from '../../components/marketing/CarrosselTemplates';
```

```tsx
function Vitrine() {
  return (
    <section className="mkt-cartaz mkt-cartaz--papel">
      <div className="mkt-container">
        <p className="mkt-eyebrow">Exemplos</p>
        <h2 className="mkt-display mkt-cartaz__titulo">
          Uma página com a <em>sua cara</em>.
        </h2>
        <CarrosselTemplates />
        <p className="mkt-vitrine__mais">
          <Link to="/exemplos" className="mkt-btn-carimbo">Ver todos os exemplos</Link>{' '}
          <Link to="/cafejardim" className="mkt-header__link">
            Ou visite uma página de verdade: ramo.bio/cafejardim →
          </Link>
        </p>
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Apagar `ShowreelVideo.tsx` e o CSS morto**

Deletar `frontend/src/components/marketing/ShowreelVideo.tsx`. Em `marketing.css`, remover as regras `.mkt-vitrine__video`, `.mkt-vitrine__trilho` e `.mkt-vitrine__item` (o `.mkt-vitrine__mais` fica).

- [ ] **Step 5: Verificar**

Run (em `frontend/`): `npx tsc -b` — sem erros.
Com `npm run dev`: o carrossel gira sozinho, pausa no hover, não estoura scroll horizontal da página (body sem scrollbar horizontal); emulando reduced-motion (DevTools → Rendering), vira trilho estático rolável e o clone some.

- [ ] **Step 6: Commit**

```bash
git add -A frontend/src/components/marketing frontend/src/pages/marketing/HomePage.tsx frontend/src/styles/marketing.css
git commit -m "feat: carrossel infinito de templates na vitrine da home" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01FqpoJA8nSWHdWttvFkmgwp"
```

---

### Task 7: `/exemplos` com os 4 templates

**Files:**
- Modify: `frontend/src/pages/marketing/ExamplesPage.tsx`

**Interfaces:**
- Consumes: `PhoneMockup({ data, caption })` e mocks (Task 5).

- [ ] **Step 1: Reescrever `ExamplesPage.tsx`**

```tsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { PublicPageData, ThemePreset } from '../../types/page';
import { usePageTitle } from '../../hooks/usePageTitle';
import { mockCafeJardim } from '../../data/mockCafeJardim';
import { mockAnaCria, mockBarAurora, mockBarbeariaVila } from '../../data/mockTemplates';
import { PhoneMockup } from '../../components/marketing/PhoneMockup';
import { FaixaFinal } from '../../components/marketing/FaixaFinal';

const TEMAS: { preset: ThemePreset; nome: string; data: PublicPageData; rotulo: string }[] = [
  { preset: 'mata', nome: 'Mata', data: mockCafeJardim, rotulo: 'Café Jardim · Tema Mata — cardápio, PIX e balcão' },
  { preset: 'noite', nome: 'Noite', data: mockBarAurora, rotulo: 'Bar Aurora · Tema Noite — programação e reservas' },
  { preset: 'areia', nome: 'Areia', data: mockBarbeariaVila, rotulo: 'Barbearia Vila · Tema Areia — agenda e contato num toque' },
  { preset: 'ipe', nome: 'Ipê', data: mockAnaCria, rotulo: 'Ana Cria · Tema Ipê — canais, loja e parcerias' },
];

export function ExamplesPage() {
  usePageTitle('Exemplos — Ramo');
  const [filtro, setFiltro] = useState<ThemePreset | 'todos'>('todos');

  const visiveis = filtro === 'todos' ? TEMAS : TEMAS.filter((t) => t.preset === filtro);

  return (
    <>
      <section className="mkt-cartaz mkt-cartaz--papel">
        <div className="mkt-container">
          <p className="mkt-eyebrow">Exemplos</p>
          <h1 className="mkt-display mkt-cartaz__titulo">
            Veja o Ramo <em>em ação</em>.
          </h1>
          <p className="mkt-cartaz__lead">
            Quatro negócios, quatro templates — e uma página de verdade para fuçar à vontade.
            Todos os temas personalizáveis: cor de acento livre, forma dos botões e par
            tipográfico.
          </p>

          <p className="mkt-vitrine__mais">
            <Link to="/cafejardim" className="mkt-btn-carimbo">Visitar a demo: ramo.bio/cafejardim →</Link>
          </p>

          <div className="mkt-chips mkt-filtros" role="group" aria-label="Filtrar exemplos por tema">
            <button
              type="button"
              className={filtro === 'todos' ? 'mkt-chip mkt-chip--cheia' : 'mkt-chip'}
              aria-pressed={filtro === 'todos'}
              onClick={() => setFiltro('todos')}
            >
              Todos
            </button>
            {TEMAS.map((t) => (
              <button
                key={t.preset}
                type="button"
                className={filtro === t.preset ? 'mkt-chip mkt-chip--cheia' : 'mkt-chip'}
                aria-pressed={filtro === t.preset}
                onClick={() => setFiltro(t.preset)}
              >
                {t.nome}
              </button>
            ))}
          </div>

          <div className="mkt-vitrine-grid">
            {visiveis.map((t) => (
              <div className="mkt-vitrine-grid__item" key={t.preset}>
                <PhoneMockup data={t.data} caption={t.rotulo} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <FaixaFinal titulo={<>Escolha um tema e deixe com a <em>sua cara</em>.</>} />
    </>
  );
}
```

- [ ] **Step 2: Verificar**

Run (em `frontend/`): `npx tsc -b` — sem erros.
Com `npm run dev` em `/exemplos`: 4 páginas visivelmente diferentes (conteúdo E tema); filtros mostram o template certo.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/marketing/ExamplesPage.tsx
git commit -m "feat: /exemplos com os quatro templates e conteudo proprio" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01FqpoJA8nSWHdWttvFkmgwp"
```

---

### Task 8: Verificação final

**Files:** nenhum novo (correções pontuais se a verificação falhar).

- [ ] **Step 1: Suíte completa**

Run (em `frontend/`): `npm run build` && `npm test` && `npm run lint`
Expected: build OK; 5/5 testes; lint só com os 3 warnings pré-existentes de `react(only-export-components)`.

- [ ] **Step 2: Sweep de strings velhas**

Run: `git grep -n -e "Bar · tema Noite" -e "Barbearia · tema Areia" -e "Criadora · tema Ipê" -e "O mesmo café" -e "Showreel" -e "SHOWREEL" -- frontend/src`
Expected: exit 1 (nenhuma ocorrência).

- [ ] **Step 3: Confirmar chunk dinâmico do GSAP**

No output do `npm run build`, confirmar que o gsap aparece como chunk separado (ex.: `dist/assets/index-….js` + um chunk contendo gsap), não embutido no bundle principal.

- [ ] **Step 4: Smoke visual completo**

Com `npm run dev` (e critérios de aceite da spec em mãos):
- Home: hero animando; "Como funciona" sincronizado; 4 cenas dos cartazes em loop pausando fora da viewport; carrossel girando com pausa no hover; caule gigante intocado por cima/baixo das camadas como antes.
- `/recursos`: 4 cenas sem regressão de layout.
- `/exemplos`: grade + filtros com os 4 templates.
- DevTools → Rendering → `prefers-reduced-motion: reduce`: cenas no estado final, carrossel vira trilho rolável.
- Sem scroll horizontal no body em nenhuma página.

- [ ] **Step 5: Commit final (se houve correções)**

```bash
git add -A
git commit -m "fix: ajustes finais da revisao de desenhos do marketing" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01FqpoJA8nSWHdWttvFkmgwp"
```
