# Site de marketing do ramo.bio — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Site institucional multi-página (Home, Recursos, Planos, Exemplos, Ajuda) no frontend React existente, levando ao cadastro em `/criar`, conforme `docs/superpowers/specs/2026-07-06-landing-page-design.md`.

**Architecture:** Um `MarketingLayout` (header + footer + `<Outlet/>`) com 5 páginas em rotas aninhadas declaradas antes de `/:slug` em `App.tsx`. Componentes compartilhados (mockup de celular reusando `PageRenderer`, cartão de plano, FAQ, faixa CTA) em `frontend/src/components/marketing/`. Conteúdo 100% estático em PT-BR. No backend, apenas ampliação da lista de slugs reservados.

**Tech Stack:** React 19 + Vite + TypeScript + react-router-dom 7, CSS puro com tokens existentes (`tokens.css`). Backend Spring Boot (Java) só no ajuste de `Slugs.java`.

## Global Constraints

- Identidade visual: SOMENTE tokens de `frontend/src/styles/tokens.css` (névoa/mata/ipê/samambaia/flor). CTA primário sempre ipê (`--color-accent`). Amarelo flor só no selo "Popular".
- Tipografia: `--font-display` (Bricolage Grotesque) em títulos, `--font-body` (Instrument Sans) no corpo, `--font-mono` (Spline Sans Mono) em eyebrows (caixa alta, tracking largo). Fontes já carregadas em `frontend/index.html` — não adicionar `<link>` novos.
- Todo movimento respeita `prefers-reduced-motion` (o reset global em `tokens.css:110-117` já zera animações — não burlar com `!important`).
- Copy em PT-BR, sentence case, sem exclamações em série (ver `docs/identidade-visual.md` seção "Voz e escrita").
- Nenhuma dependência npm nova. Nenhuma chamada de API nas páginas de marketing.
- Prefixo de classes CSS do site de marketing: `mkt-`.
- Botões de plano levam a `/criar`; planos pagos exibem "Pagamento em breve — comece grátis".
- Comandos Windows/PowerShell (repo em `C:\dev\arvore-links`).
- Verificação frontend por task: `npm run lint` e `npm run build` (não há framework de teste — não introduzir).
- Mensagens de commit: Conventional Commits em inglês (`feat:`, `chore:`, `docs:`).

---

### Task 1: Inicializar o repositório git

O diretório ainda não é um repositório git; o plano exige commits frequentes.

**Files:**
- Create: `.gitignore` (raiz)

**Interfaces:**
- Produces: repositório git na raiz `C:\dev\arvore-links` com commit inicial; tasks seguintes fazem `git add`/`git commit` normalmente.

- [ ] **Step 1: Criar `.gitignore` na raiz**

`frontend/.gitignore` e `backend/.gitignore` já existem e cobrem seus diretórios. Na raiz, criar `.gitignore` com:

```gitignore
.DS_Store
Thumbs.db
```

- [ ] **Step 2: Inicializar e fazer o commit inicial**

```powershell
cd C:\dev\arvore-links
git init -b main
git add -A
git status
```

Conferir no `git status` que `frontend/node_modules` e `backend/target` NÃO aparecem (os .gitignore existentes cuidam disso). Então:

```powershell
git commit -m "chore: initial commit (backend, frontend, docs)"
```

Expected: commit criado sem `node_modules` no índice (`git ls-files | Select-String node_modules` vazio).

---

### Task 2: Backend — reservar slugs das rotas de marketing

`entrar`, `criar` e `painel` são rotas atuais do frontend que hoje podem ser registradas como slug de usuário; as novas rotas de marketing têm o mesmo problema.

**Files:**
- Create: `backend/src/test/java/bio/ramo/api/common/SlugsTest.java`
- Modify: `backend/src/main/java/bio/ramo/api/common/Slugs.java:14-18`

**Interfaces:**
- Consumes: `Slugs.isReserved(String)` e `Slugs.RESERVED` existentes.
- Produces: `Slugs.RESERVED` passa a conter `recursos`, `planos`, `exemplos`, `modelos`, `entrar`, `criar`, `painel` (além dos atuais).

- [ ] **Step 1: Escrever o teste que falha**

Criar `backend/src/test/java/bio/ramo/api/common/SlugsTest.java`:

```java
package bio.ramo.api.common;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SlugsTest {

    @ParameterizedTest
    @ValueSource(strings = {
            // rotas do app que nunca podem virar slug de usuário
            "entrar", "criar", "painel",
            // rotas do site de marketing
            "recursos", "planos", "exemplos", "modelos", "ajuda",
            // já reservados antes — não podem regredir
            "admin", "api", "ramo"
    })
    void reservaSlugsDeRotas(String slug) {
        assertTrue(Slugs.isReserved(slug), slug + " deveria ser reservado");
    }

    @Test
    void naoReservaSlugComum() {
        assertFalse(Slugs.isReserved("cafejardim"));
    }
}
```

- [ ] **Step 2: Rodar o teste e ver falhar**

```powershell
cd C:\dev\arvore-links\backend
.\mvnw.cmd test "-Dtest=SlugsTest"
```

Expected: FAIL — casos `entrar`, `criar`, `painel`, `recursos`, `planos`, `exemplos`, `modelos` falham ("deveria ser reservado"); `ajuda`, `admin`, `api`, `ramo` passam.

- [ ] **Step 3: Ampliar `RESERVED`**

Em `backend/src/main/java/bio/ramo/api/common/Slugs.java`, substituir o bloco do `RESERVED` por:

```java
    /** Reserved slugs that users may never claim. */
    public static final Set<String> RESERVED = Set.of(
            "admin", "api", "app", "www", "login", "logout", "register", "auth",
            "ramo", "ajuda", "suporte", "sobre", "termos", "privacidade", "contato",
            "me", "my", "public", "static", "assets", "health", "status", "root",
            "dashboard", "settings", "config", "billing", "pricing", "blog", "docs",
            "entrar", "criar", "painel", "recursos", "planos", "exemplos", "modelos");
```

- [ ] **Step 4: Rodar o teste e ver passar**

```powershell
cd C:\dev\arvore-links\backend
.\mvnw.cmd test "-Dtest=SlugsTest"
```

Expected: PASS (todos os casos).

- [ ] **Step 5: Rodar a suíte inteira do backend**

```powershell
cd C:\dev\arvore-links\backend
.\mvnw.cmd test
```

Expected: BUILD SUCCESS, nenhum teste quebrado.

- [ ] **Step 6: Commit**

```powershell
cd C:\dev\arvore-links
git add backend/src/main/java/bio/ramo/api/common/Slugs.java backend/src/test/java/bio/ramo/api/common/SlugsTest.java
git commit -m "feat(backend): reserve marketing and app route slugs"
```

---

### Task 3: RegisterPage lê `?slug=` da URL

O hero da Home vai navegar para `/criar?slug=<valor>`; o cadastro deve chegar com o endereço pré-preenchido.

**Files:**
- Modify: `frontend/src/pages/admin/RegisterPage.tsx:1-28`

**Interfaces:**
- Consumes: query param `slug` (string) na rota `/criar`.
- Produces: contrato de URL `/criar?slug=<slug>` usado pelo componente `ClaimLinkField` da Task 5.

- [ ] **Step 1: Inicializar o estado a partir do query param**

Em `frontend/src/pages/admin/RegisterPage.tsx`, trocar o import do router (linha 3):

```tsx
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
```

E dentro do componente, substituir as linhas 27–28:

```tsx
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
```

por:

```tsx
  const [searchParams] = useSearchParams();
  const slugFromUrl = (searchParams.get('slug') ?? '').toLowerCase();
  const [slug, setSlug] = useState(slugFromUrl);
  // Slug vindo da home conta como "tocado": digitar o nome não o sobrescreve.
  const [slugTouched, setSlugTouched] = useState(slugFromUrl !== '');
```

(`useNavigate` já está declarado acima; `searchParams` só é lido na montagem — o `useState` inicializa uma vez. Slug inválido vindo da URL não precisa de tratamento extra: a validação existente no submit já cobre.)

- [ ] **Step 2: Lint e build**

```powershell
cd C:\dev\arvore-links\frontend
npm run lint
npm run build
```

Expected: ambos sem erros.

- [ ] **Step 3: Commit**

```powershell
cd C:\dev\arvore-links
git add frontend/src/pages/admin/RegisterPage.tsx
git commit -m "feat(frontend): prefill register slug from query param"
```

---

### Task 4: Fundação do site de marketing — layout, header, footer, rotas

Cria a moldura compartilhada e as 5 rotas com páginas mínimas (título + eyebrow), para que cada página seguinte seja um incremento isolado.

**Files:**
- Create: `frontend/src/styles/marketing.css`
- Create: `frontend/src/hooks/usePageTitle.ts`
- Create: `frontend/src/components/marketing/ScrollToTop.tsx`
- Create: `frontend/src/components/marketing/MarketingHeader.tsx`
- Create: `frontend/src/components/marketing/MarketingFooter.tsx`
- Create: `frontend/src/components/marketing/MarketingLayout.tsx`
- Create: `frontend/src/pages/marketing/HomePage.tsx` (stub)
- Create: `frontend/src/pages/marketing/FeaturesPage.tsx` (stub)
- Create: `frontend/src/pages/marketing/PricingPage.tsx` (stub)
- Create: `frontend/src/pages/marketing/ExamplesPage.tsx` (stub)
- Create: `frontend/src/pages/marketing/HelpPage.tsx` (stub)
- Modify: `frontend/src/App.tsx`

**Interfaces:**
- Consumes: tokens CSS globais (`--color-*`, `--font-*`, `--space-*`, `--radius-link`).
- Produces:
  - `usePageTitle(title: string): void` — hook que define `document.title` e restaura no unmount.
  - `MarketingLayout(): JSX` — moldura com `<Outlet/>`; importa `marketing.css`.
  - Classes CSS compartilhadas: `mkt-container`, `mkt-section`, `mkt-section--elevated`, `mkt-eyebrow`, `mkt-title`, `mkt-lead`, `mkt-btn`, `mkt-btn--primary`, `mkt-btn--ghost`, `mkt-btn--lg`, `mkt-card`, `mkt-grid`, `mkt-arrow-link`, `sr-only`.
  - Rotas `/`, `/recursos`, `/planos`, `/exemplos`, `/ajuda` ativas.

- [ ] **Step 1: Criar `frontend/src/hooks/usePageTitle.ts`**

```ts
import { useEffect } from 'react';

/** Define o título do documento enquanto a página está montada. */
export function usePageTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
```

- [ ] **Step 2: Criar `frontend/src/components/marketing/ScrollToTop.tsx`**

```tsx
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Volta ao topo a cada troca de rota do site de marketing. */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}
```

- [ ] **Step 3: Criar `frontend/src/styles/marketing.css`**

```css
/*
 * Ramo — site de marketing (Home, Recursos, Planos, Exemplos, Ajuda).
 * Usa os tokens globais de tokens.css; prefixo mkt- para não colidir com
 * a página pública (ramo-*) nem com o painel (adm-*).
 */

.mkt {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: var(--color-bg);
  color: var(--color-text);
}

.mkt-main {
  flex: 1;
}

.mkt-container {
  width: 100%;
  max-width: 1080px;
  margin-inline: auto;
  padding-inline: var(--space-5);
}

/* Utilitário de acessibilidade */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

/* Seções */
.mkt-section {
  padding-block: var(--space-7);
}

.mkt-section--elevated {
  background: var(--color-bg-elevated);
  border-block: 1px solid var(--color-border);
}

.mkt-eyebrow {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--color-accent);
  margin: 0 0 var(--space-3);
}

.mkt-title {
  font-family: var(--font-display);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.12;
  margin: 0 0 var(--space-4);
  font-size: clamp(1.6rem, 3.5vw, 2.25rem);
}

.mkt-lead {
  color: var(--color-text-muted);
  max-width: 560px;
  margin: 0 0 var(--space-5);
}

/* Botões */
.mkt-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: 10px 20px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  transition: transform var(--dur-fast) var(--ease-out), background var(--dur-fast) var(--ease-out);
}

.mkt-btn:hover {
  transform: translateY(-1px);
}

.mkt-btn--primary {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
}

.mkt-btn--primary:hover {
  background: color-mix(in srgb, var(--color-accent) 88%, var(--color-text));
}

.mkt-btn--ghost {
  border-color: var(--color-border);
  color: var(--color-text);
  background: transparent;
}

.mkt-btn--ghost:hover {
  border-color: var(--color-accent);
}

.mkt-btn--lg {
  padding: 14px 28px;
  font-size: 1.05rem;
}

/* Cartões e grades */
.mkt-card {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-link);
  padding: var(--space-5);
}

.mkt-grid {
  display: grid;
  gap: var(--space-4);
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
}

.mkt-arrow-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-accent);
  font-weight: 500;
  text-decoration: none;
}

.mkt-arrow-link:hover {
  text-decoration: underline;
}

/* Header */
.mkt-header {
  border-bottom: 1px solid var(--color-border);
  background: var(--color-bg);
}

.mkt-header__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-height: 68px;
}

.mkt-header__brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.35rem;
  text-decoration: none;
  color: var(--color-text);
}

.mkt-header__nav {
  display: flex;
  align-items: center;
  gap: var(--space-5);
}

.mkt-header__link {
  text-decoration: none;
  color: var(--color-text-muted);
  font-weight: 500;
  padding-block: var(--space-2);
}

.mkt-header__link:hover {
  color: var(--color-text);
}

.mkt-header__link--active {
  color: var(--color-text);
  box-shadow: inset 0 -2px 0 var(--color-accent);
}

.mkt-header__toggle {
  display: none;
  background: none;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  padding: var(--space-2);
  cursor: pointer;
  line-height: 0;
}

@media (max-width: 820px) {
  .mkt-header__toggle {
    display: inline-flex;
  }

  .mkt-header__nav {
    display: none;
  }

  .mkt-header__nav--open {
    display: flex;
    position: absolute;
    top: 68px;
    left: 0;
    right: 0;
    z-index: 20;
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-2);
    padding: var(--space-4) var(--space-5) var(--space-5);
    background: var(--color-bg);
    border-bottom: 1px solid var(--color-border);
  }

  .mkt-header {
    position: relative;
  }
}

/* Footer */
.mkt-footer {
  border-top: 1px solid var(--color-border);
  padding-block: var(--space-6);
  color: var(--color-text-muted);
}

.mkt-footer__grid {
  display: grid;
  gap: var(--space-5);
  grid-template-columns: 2fr 1fr 1fr 1fr;
}

@media (max-width: 700px) {
  .mkt-footer__grid {
    grid-template-columns: 1fr 1fr;
  }
}

.mkt-footer__brand {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.2rem;
  color: var(--color-text);
}

.mkt-footer__col h3 {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  margin: 0 0 var(--space-3);
}

.mkt-footer__col ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.mkt-footer__col a {
  text-decoration: none;
  color: var(--color-text-muted);
}

.mkt-footer__col a:hover {
  color: var(--color-text);
}

.mkt-footer__note {
  margin-top: var(--space-5);
  font-size: var(--text-small);
}
```

- [ ] **Step 4: Criar `frontend/src/components/marketing/MarketingHeader.tsx`**

```tsx
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

const NAV = [
  { to: '/recursos', label: 'Recursos' },
  { to: '/planos', label: 'Planos' },
  { to: '/exemplos', label: 'Exemplos' },
  { to: '/ajuda', label: 'Ajuda' },
];

/** Marca (mesmo desenho do AuthLayout) */
function BrandMark() {
  return (
    <svg width="20" height="28" viewBox="0 0 28 40" fill="none" aria-hidden="true" focusable="false">
      <path d="M14 38V10" stroke="var(--color-secondary)" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M14 24c-5-1-8-5-7-10M14 16c4-1 6-4 6-8"
        stroke="var(--color-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function MarketingHeader() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  function navLinkClass({ isActive }: { isActive: boolean }) {
    return isActive ? 'mkt-header__link mkt-header__link--active' : 'mkt-header__link';
  }

  return (
    <header className="mkt-header">
      <div className="mkt-container mkt-header__row">
        <Link to="/" className="mkt-header__brand" onClick={close}>
          <BrandMark />
          Ramo
        </Link>

        <nav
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
          <Link to="/criar" className="mkt-btn mkt-btn--primary" onClick={close}>
            Criar meu ramo
          </Link>
        </nav>

        <button
          type="button"
          className="mkt-header__toggle"
          aria-expanded={open}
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
    </header>
  );
}
```

- [ ] **Step 5: Criar `frontend/src/components/marketing/MarketingFooter.tsx`**

```tsx
import { Link } from 'react-router-dom';

export function MarketingFooter() {
  return (
    <footer className="mkt-footer">
      <div className="mkt-container">
        <div className="mkt-footer__grid">
          <div>
            <p className="mkt-footer__brand">Ramo</p>
            <p>Todos os seus links num só ramo.</p>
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
              <li><Link to="/criar">Criar meu ramo</Link></li>
            </ul>
          </div>
          <div className="mkt-footer__col">
            <h3>Exemplo</h3>
            <ul>
              <li><Link to="/cafejardim">Página do Café Jardim</Link></li>
            </ul>
          </div>
        </div>
        <p className="mkt-footer__note">Feito no Brasil.</p>
      </div>
    </footer>
  );
}
```

- [ ] **Step 6: Criar `frontend/src/components/marketing/MarketingLayout.tsx`**

```tsx
import { Outlet } from 'react-router-dom';
import { MarketingHeader } from './MarketingHeader';
import { MarketingFooter } from './MarketingFooter';
import { ScrollToTop } from './ScrollToTop';
import '../../styles/marketing.css';

/** Moldura compartilhada das páginas institucionais (/, /recursos, /planos, /exemplos, /ajuda). */
export function MarketingLayout() {
  return (
    <div className="mkt">
      <ScrollToTop />
      <MarketingHeader />
      <main className="mkt-main">
        <Outlet />
      </main>
      <MarketingFooter />
    </div>
  );
}
```

- [ ] **Step 7: Criar as 5 páginas stub**

`frontend/src/pages/marketing/HomePage.tsx`:

```tsx
import { usePageTitle } from '../../hooks/usePageTitle';

export function HomePage() {
  usePageTitle('Ramo — todos os seus links num só ramo');
  return (
    <section className="mkt-section">
      <div className="mkt-container">
        <h1 className="mkt-title">Todos os seus links num só ramo</h1>
      </div>
    </section>
  );
}
```

`frontend/src/pages/marketing/FeaturesPage.tsx`:

```tsx
import { usePageTitle } from '../../hooks/usePageTitle';

export function FeaturesPage() {
  usePageTitle('Recursos — Ramo');
  return (
    <section className="mkt-section">
      <div className="mkt-container">
        <p className="mkt-eyebrow">Recursos</p>
        <h1 className="mkt-title">Feito para o Brasil de verdade</h1>
      </div>
    </section>
  );
}
```

`frontend/src/pages/marketing/PricingPage.tsx`:

```tsx
import { usePageTitle } from '../../hooks/usePageTitle';

export function PricingPage() {
  usePageTitle('Planos — Ramo');
  return (
    <section className="mkt-section">
      <div className="mkt-container">
        <p className="mkt-eyebrow">Planos</p>
        <h1 className="mkt-title">Comece grátis, cresça quando quiser</h1>
      </div>
    </section>
  );
}
```

`frontend/src/pages/marketing/ExamplesPage.tsx`:

```tsx
import { usePageTitle } from '../../hooks/usePageTitle';

export function ExamplesPage() {
  usePageTitle('Exemplos — Ramo');
  return (
    <section className="mkt-section">
      <div className="mkt-container">
        <p className="mkt-eyebrow">Exemplos</p>
        <h1 className="mkt-title">Um ramo para cada clima</h1>
      </div>
    </section>
  );
}
```

`frontend/src/pages/marketing/HelpPage.tsx`:

```tsx
import { usePageTitle } from '../../hooks/usePageTitle';

export function HelpPage() {
  usePageTitle('Ajuda — Ramo');
  return (
    <section className="mkt-section">
      <div className="mkt-container">
        <p className="mkt-eyebrow">Ajuda</p>
        <h1 className="mkt-title">Perguntas frequentes</h1>
      </div>
    </section>
  );
}
```

- [ ] **Step 8: Ligar as rotas em `frontend/src/App.tsx`**

Substituir o arquivo inteiro por:

```tsx
import { Route, Routes } from 'react-router-dom';
import { PublicPage } from './pages/PublicPage';
import { AuthProvider } from './auth/AuthContext';
import { RequireAuth, RedirectIfAuthed } from './auth/RequireAuth';
import { LoginPage } from './pages/admin/LoginPage';
import { RegisterPage } from './pages/admin/RegisterPage';
import { AppShell } from './components/admin/AppShell/AppShell';
import { EditorPage } from './pages/admin/EditorPage';
import { MetricsPage } from './pages/admin/MetricsPage';
import { HealthPage } from './pages/admin/HealthPage';
import { MarketingLayout } from './components/marketing/MarketingLayout';
import { HomePage } from './pages/marketing/HomePage';
import { FeaturesPage } from './pages/marketing/FeaturesPage';
import { PricingPage } from './pages/marketing/PricingPage';
import { ExamplesPage } from './pages/marketing/ExamplesPage';
import { HelpPage } from './pages/marketing/HelpPage';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<MarketingLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/recursos" element={<FeaturesPage />} />
          <Route path="/planos" element={<PricingPage />} />
          <Route path="/exemplos" element={<ExamplesPage />} />
          <Route path="/ajuda" element={<HelpPage />} />
        </Route>

        <Route
          path="/entrar"
          element={
            <RedirectIfAuthed>
              <LoginPage />
            </RedirectIfAuthed>
          }
        />
        <Route
          path="/criar"
          element={
            <RedirectIfAuthed>
              <RegisterPage />
            </RedirectIfAuthed>
          }
        />

        <Route
          path="/painel"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<EditorPage />} />
          <Route path="metricas" element={<MetricsPage />} />
          <Route path="saude" element={<HealthPage />} />
        </Route>

        <Route path="/:slug" element={<PublicPage />} />
      </Routes>
    </AuthProvider>
  );
}
```

(O `Navigate`/redirect de `/` para `/cafejardim` sai; o import de `Navigate` também.)

- [ ] **Step 9: Lint e build**

```powershell
cd C:\dev\arvore-links\frontend
npm run lint
npm run build
```

Expected: sem erros.

- [ ] **Step 10: Verificação rápida no navegador**

```powershell
cd C:\dev\arvore-links\frontend
npm run dev
```

Abrir `http://localhost:5173/` e conferir: header com nav e CTA, stub da Home, navegação para /recursos, /planos, /exemplos, /ajuda funciona com link ativo destacado, footer presente, menu hambúrguer aparece abaixo de 820px. `/cafejardim` continua renderizando a página pública. Encerrar o dev server.

- [ ] **Step 11: Commit**

```powershell
cd C:\dev\arvore-links
git add frontend/src
git commit -m "feat(frontend): marketing site shell with layout, nav and routes"
```

---

### Task 5: Componentes compartilhados — PhoneMockup, CtaBand, FaqItem e dados de planos

**Files:**
- Create: `frontend/src/components/marketing/PhoneMockup.tsx`
- Create: `frontend/src/components/marketing/PhoneMockup.css`
- Create: `frontend/src/components/marketing/CtaBand.tsx`
- Create: `frontend/src/components/marketing/FaqItem.tsx`
- Create: `frontend/src/data/plans.ts`

**Interfaces:**
- Consumes: `PageRenderer({ data, isMock?, onOpenLink? })`, `mockCafeJardim: PublicPageData`, tipo `ThemePreset = 'mata' | 'noite' | 'areia' | 'ipe'`.
- Produces:
  - `PhoneMockup({ preset?: ThemePreset; caption?: string }): JSX` — mockup de celular com o Café Jardim renderizado no preset dado (default `mata`).
  - `CtaBand({ title?: string; buttonLabel?: string }): JSX` — faixa escura de CTA (classes `mkt-cta*` e `mkt-faq*` vivem em `marketing.css`, acrescentadas no Step 3).
  - `FaqItem({ question: string; children: ReactNode }): JSX` — item `<details>`.
  - `PLANS: Plan[]` e `COMPARISON: ComparisonGroup[]` com os tipos abaixo.

- [ ] **Step 1: Criar `frontend/src/data/plans.ts`**

```ts
// Planos exibidos no site de marketing. Cobrança ainda não existe:
// todos os botões levam ao cadastro grátis (/criar).

export interface Plan {
  id: 'gratis' | 'pro' | 'business';
  name: string;
  /** Preço mensal em reais (0 = grátis). */
  price: number;
  blurb: string;
  highlights: string[];
  popular?: boolean;
  /** Plano pago ainda sem cobrança — mostra a nota "pagamento em breve". */
  comingSoon?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: 'gratis',
    name: 'Grátis',
    price: 0,
    blurb: 'Tudo o que você precisa para colocar seus links no ar hoje.',
    highlights: [
      'Página completa com sua cara',
      'Links ilimitados',
      'Botão PIX e salvar contato',
      'Aberto agora com horários',
      'Analytics básico sem cookies',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 12,
    blurb: 'Para quem vive da própria página e quer mais controle.',
    highlights: [
      'Tudo do Grátis',
      'Analytics avançado',
      'Temas premium',
      'Destaque inteligente',
      'Grupos ilimitados',
    ],
    popular: true,
    comingSoon: true,
  },
  {
    id: 'business',
    name: 'Business',
    price: 29,
    blurb: 'Para marcas e estabelecimentos com presença própria.',
    highlights: [
      'Tudo do Pro',
      'Domínio próprio',
      'Sem a marca Ramo',
      'Suporte prioritário',
    ],
    comingSoon: true,
  },
];

/** Valor de uma célula do comparativo: incluído/não (boolean) ou texto ("Ilimitados", "Básico"…). */
export type ComparisonValue = boolean | string;

export interface ComparisonRow {
  label: string;
  gratis: ComparisonValue;
  pro: ComparisonValue;
  business: ComparisonValue;
}

export interface ComparisonGroup {
  group: string;
  rows: ComparisonRow[];
}

export const COMPARISON: ComparisonGroup[] = [
  {
    group: 'Página',
    rows: [
      { label: 'Links', gratis: 'Ilimitados', pro: 'Ilimitados', business: 'Ilimitados' },
      { label: 'Grupos dobráveis', gratis: 'Até 3', pro: 'Ilimitados', business: 'Ilimitados' },
      { label: 'Endereço ramo.bio/você', gratis: true, pro: true, business: true },
      { label: 'Domínio próprio', gratis: false, pro: false, business: true },
      { label: 'Sem a marca Ramo', gratis: false, pro: false, business: true },
    ],
  },
  {
    group: 'Recursos brasileiros',
    rows: [
      { label: 'Botão PIX com QR', gratis: true, pro: true, business: true },
      { label: 'Salvar contato (vCard)', gratis: true, pro: true, business: true },
      { label: 'Aberto agora com horários', gratis: true, pro: true, business: true },
      { label: 'Links com agenda', gratis: true, pro: true, business: true },
      { label: 'Guardião de links', gratis: true, pro: true, business: true },
      { label: 'QR pronto para imprimir', gratis: true, pro: true, business: true },
    ],
  },
  {
    group: 'Analytics',
    rows: [
      { label: 'Views e cliques por dia', gratis: true, pro: true, business: true },
      { label: 'Analytics avançado', gratis: false, pro: true, business: true },
      { label: 'Sem cookies (LGPD)', gratis: true, pro: true, business: true },
    ],
  },
  {
    group: 'Personalização',
    rows: [
      { label: 'Temas', gratis: '4 presets', pro: 'Presets + premium', business: 'Presets + premium' },
      { label: 'Cor de acento livre', gratis: true, pro: true, business: true },
      { label: 'Destaque inteligente', gratis: false, pro: true, business: true },
      { label: 'Tema Vivo', gratis: true, pro: true, business: true },
    ],
  },
  {
    group: 'Suporte',
    rows: [
      { label: 'Central de ajuda', gratis: true, pro: true, business: true },
      { label: 'Suporte prioritário', gratis: false, pro: false, business: true },
    ],
  },
];
```

- [ ] **Step 2: Criar `PhoneMockup.tsx` e `PhoneMockup.css`**

`frontend/src/components/marketing/PhoneMockup.tsx`:

```tsx
import { useMemo } from 'react';
import type { ThemePreset } from '../../types/page';
import { mockCafeJardim } from '../../data/mockCafeJardim';
import { PageRenderer } from '../PageRenderer/PageRenderer';
import './PhoneMockup.css';

interface PhoneMockupProps {
  preset?: ThemePreset;
  caption?: string;
}

/**
 * Mockup de celular do site de marketing: renderiza a página REAL do
 * Café Jardim (PageRenderer + dados mock) dentro de um quadro de celular.
 * accentColor vazio para o acento do preset prevalecer; Tema Vivo desligado
 * para o mockup ficar determinístico.
 */
export function PhoneMockup({ preset = 'mata', caption }: PhoneMockupProps) {
  const data = useMemo(
    () => ({
      ...mockCafeJardim,
      theme: { ...mockCafeJardim.theme, preset, accentColor: '', livingTheme: false },
    }),
    [preset],
  );

  return (
    <figure className="mkt-phone">
      <div className="mkt-phone__device">
        <div className="mkt-phone__notch" aria-hidden="true" />
        <div className="mkt-phone__screen" aria-label={`Exemplo de página Ramo no tema ${preset}`}>
          <PageRenderer data={data} />
        </div>
      </div>
      {caption ? <figcaption className="mkt-phone__caption">{caption}</figcaption> : null}
    </figure>
  );
}
```

`frontend/src/components/marketing/PhoneMockup.css`:

```css
.mkt-phone {
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
}

.mkt-phone__device {
  position: relative;
  width: 100%;
  max-width: 320px;
  aspect-ratio: 320 / 660;
  border-radius: 36px;
  padding: 12px;
  background: var(--ramo-mata);
  box-shadow: 0 12px 32px color-mix(in srgb, var(--ramo-mata) 22%, transparent);
}

.mkt-phone__notch {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  width: 40%;
  height: 18px;
  background: var(--ramo-mata);
  border-radius: 0 0 12px 12px;
  z-index: 2;
}

.mkt-phone__screen {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 24px;
  overflow-y: auto;
  overflow-x: hidden;
  background: var(--ramo-nevoa);
  scrollbar-width: thin;
}

/* Dentro do quadro, a página ocupa a altura do vidro, não a viewport. */
.mkt-phone__screen .ramo-page {
  min-height: 100%;
  height: auto;
}

.mkt-phone__caption {
  color: var(--color-text-muted);
  font-size: var(--text-small);
}
```

- [ ] **Step 3: Adicionar classes da faixa CTA em `frontend/src/styles/marketing.css`**

Acrescentar ao final do arquivo:

```css
/* Faixa CTA final — a única seção escura de cada página */
.mkt-cta {
  background: var(--ramo-mata);
  color: #e7eee6;
  padding-block: var(--space-7);
}

.mkt-cta__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-5);
}

.mkt-cta__title {
  margin: 0;
  font-size: clamp(1.5rem, 3vw, 2rem);
}

/* FAQ (details) */
.mkt-faq {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-link);
  background: var(--color-bg-elevated);
}

.mkt-faq + .mkt-faq {
  margin-top: var(--space-3);
}

.mkt-faq__q {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-5);
  cursor: pointer;
  font-weight: 500;
  list-style: none;
}

.mkt-faq__q::-webkit-details-marker {
  display: none;
}

.mkt-faq__chevron {
  flex-shrink: 0;
  transition: transform var(--dur-fast) var(--ease-out);
}

.mkt-faq[open] .mkt-faq__chevron {
  transform: rotate(180deg);
}

.mkt-faq__a {
  padding: 0 var(--space-5) var(--space-4);
  color: var(--color-text-muted);
}

.mkt-faq__a p {
  margin: 0 0 var(--space-2);
}
```

- [ ] **Step 4: Criar `CtaBand.tsx` e `FaqItem.tsx`**

`frontend/src/components/marketing/CtaBand.tsx`:

```tsx
import { Link } from 'react-router-dom';

interface CtaBandProps {
  title?: string;
  buttonLabel?: string;
}

/** Faixa escura de chamada final — usada ao pé de cada página de marketing. */
export function CtaBand({
  title = 'Comece hoje. Leva menos de um minuto.',
  buttonLabel = 'Criar meu ramo grátis',
}: CtaBandProps) {
  return (
    <section className="mkt-cta">
      <div className="mkt-container mkt-cta__inner">
        <h2 className="mkt-title mkt-cta__title">{title}</h2>
        <Link to="/criar" className="mkt-btn mkt-btn--primary mkt-btn--lg">
          {buttonLabel}
        </Link>
      </div>
    </section>
  );
}
```

`frontend/src/components/marketing/FaqItem.tsx`:

```tsx
import type { ReactNode } from 'react';

interface FaqItemProps {
  question: string;
  children: ReactNode;
}

/** Pergunta de FAQ em <details> nativo — sem JS de estado. */
export function FaqItem({ question, children }: FaqItemProps) {
  return (
    <details className="mkt-faq">
      <summary className="mkt-faq__q">
        {question}
        <svg
          className="mkt-faq__chevron"
          width="16"
          height="16"
          viewBox="0 0 16 16"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M3 6l5 5 5-5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      </summary>
      <div className="mkt-faq__a">{children}</div>
    </details>
  );
}
```

- [ ] **Step 5: Lint e build**

```powershell
cd C:\dev\arvore-links\frontend
npm run lint
npm run build
```

Expected: sem erros. (Componentes ainda não usados nas páginas — o build valida tipos e imports. Se o oxlint reclamar de export não usado, ignorar: as próximas tasks consomem.)

- [ ] **Step 6: Commit**

```powershell
cd C:\dev\arvore-links
git add frontend/src
git commit -m "feat(frontend): marketing shared components and plan data"
```

---

### Task 6: Home completa

**Files:**
- Create: `frontend/src/components/marketing/ClaimLinkField.tsx`
- Modify: `frontend/src/pages/marketing/HomePage.tsx` (substituir o stub)
- Modify: `frontend/src/styles/marketing.css` (acrescentar estilos do hero/claim)

**Interfaces:**
- Consumes: `PhoneMockup`, `CtaBand`, `PLANS`, `usePageTitle`; contrato `/criar?slug=` da Task 3.
- Produces: `ClaimLinkField(): JSX` (usado só na Home); Home final na rota `/`.

- [ ] **Step 1: Criar `frontend/src/components/marketing/ClaimLinkField.tsx`**

```tsx
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

// Mesma regra do cadastro (RegisterPage) e do backend (Slugs.PATTERN).
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,29}$/;

/** Campo "garanta seu link" do hero: valida o slug e leva para /criar?slug=… */
export function ClaimLinkField() {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const slug = value.trim();
    if (!slug) {
      navigate('/criar');
      return;
    }
    if (!SLUG_PATTERN.test(slug)) {
      setError('Use 3 a 30 letras minúsculas, números ou hífen, começando por letra ou número.');
      return;
    }
    navigate(`/criar?slug=${encodeURIComponent(slug)}`);
  }

  return (
    <form className="mkt-claim" onSubmit={handleSubmit} noValidate>
      <label className="sr-only" htmlFor={inputId}>
        Endereço da sua página
      </label>
      <div className="mkt-claim__row">
        <div className="mkt-claim__field">
          <span className="mkt-claim__prefix" aria-hidden="true">
            ramo.bio/
          </span>
          <input
            id={inputId}
            className="mkt-claim__input"
            value={value}
            onChange={(e) => {
              setValue(e.target.value.toLowerCase());
              setError(null);
            }}
            placeholder="seunome"
            maxLength={30}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={!!error}
          />
        </div>
        <button type="submit" className="mkt-btn mkt-btn--primary">
          Garantir meu link
        </button>
      </div>
      {error ? (
        <p className="mkt-claim__error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
```

- [ ] **Step 2: Acrescentar estilos do hero e do claim em `frontend/src/styles/marketing.css`**

Acrescentar ao final:

```css
/* Hero da Home */
.mkt-hero {
  position: relative;
  padding-block: var(--space-7);
  overflow: hidden;
}

.mkt-hero__grid {
  display: grid;
  gap: var(--space-6);
  align-items: center;
  grid-template-columns: 1.15fr 0.85fr;
}

@media (max-width: 860px) {
  .mkt-hero__grid {
    grid-template-columns: 1fr;
  }
}

.mkt-hero__title {
  font-size: clamp(2.2rem, 5.5vw, 3.4rem);
}

/* O caule do hero — único ponto de floração do site */
.mkt-hero__stem {
  position: absolute;
  right: max(2vw, 8px);
  top: var(--space-6);
  height: 260px;
  width: auto;
  pointer-events: none;
  color: var(--color-secondary);
}

@media (max-width: 860px) {
  .mkt-hero__stem {
    display: none;
  }
}

.mkt-hero__stem path {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-dasharray: 600;
  stroke-dashoffset: 600;
  animation: mkt-stem-grow var(--dur-caule) var(--ease-out) forwards;
}

.mkt-hero__stem circle {
  fill: var(--color-accent);
  opacity: 0;
  animation: mkt-node-bloom var(--dur-base) var(--ease-out) 700ms forwards;
}

@keyframes mkt-stem-grow {
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes mkt-node-bloom {
  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mkt-hero__stem path {
    stroke-dashoffset: 0;
    animation: none;
  }

  .mkt-hero__stem circle {
    opacity: 1;
    animation: none;
  }
}

/* Campo "garanta seu link" */
.mkt-claim__row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  align-items: stretch;
}

.mkt-claim__field {
  display: inline-flex;
  align-items: center;
  flex: 1 1 260px;
  max-width: 380px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-bg-elevated);
  padding-left: var(--space-4);
}

.mkt-claim__field:focus-within {
  border-color: var(--color-accent);
}

.mkt-claim__prefix {
  font-family: var(--font-mono);
  font-size: var(--text-small);
  color: var(--color-text-muted);
  white-space: nowrap;
}

.mkt-claim__input {
  flex: 1;
  min-width: 0;
  border: none;
  background: none;
  padding: 12px var(--space-3) 12px 2px;
  font: inherit;
  color: inherit;
  outline: none;
}

.mkt-claim__error {
  margin: var(--space-2) 0 0;
  color: var(--color-accent);
  font-size: var(--text-small);
}

/* Cards de recurso (prévia na Home e usados como base na página Recursos) */
.mkt-feature-card h3 {
  font-family: var(--font-display);
  font-size: 1.1rem;
  margin: var(--space-3) 0 var(--space-2);
}

.mkt-feature-card p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--text-small);
}

.mkt-feature-card__icon {
  display: inline-flex;
  width: 40px;
  height: 40px;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: color-mix(in srgb, var(--color-accent) 12%, transparent);
  color: var(--color-accent);
}

/* Teaser de planos na Home */
.mkt-plan-teaser {
  text-align: left;
}

.mkt-plan-teaser__price {
  font-family: var(--font-display);
  font-size: 1.8rem;
  font-weight: 700;
  margin: var(--space-2) 0;
}

.mkt-plan-teaser__price span {
  font-size: var(--text-small);
  font-weight: 400;
  color: var(--color-text-muted);
}

.mkt-section__footer {
  margin-top: var(--space-5);
}
```

- [ ] **Step 3: Substituir `frontend/src/pages/marketing/HomePage.tsx`**

```tsx
import { Link } from 'react-router-dom';
import { usePageTitle } from '../../hooks/usePageTitle';
import { ClaimLinkField } from '../../components/marketing/ClaimLinkField';
import { PhoneMockup } from '../../components/marketing/PhoneMockup';
import { CtaBand } from '../../components/marketing/CtaBand';
import { PLANS } from '../../data/plans';

/** Caule decorativo do hero — cresce uma única vez no load (CSS). */
function HeroStem() {
  return (
    <svg className="mkt-hero__stem" viewBox="0 0 120 300" aria-hidden="true" focusable="false">
      <path d="M14 292 C 34 224, 2 172, 44 122 S 104 58, 112 12" pathLength="600" />
      <circle cx="44" cy="122" r="3.4" />
      <circle cx="112" cy="12" r="3.4" />
    </svg>
  );
}

const FEATURE_PREVIEW = [
  {
    title: 'Aberto agora',
    text: 'Cadastre seus horários e a página avisa quando você está aberto — e destaca o link certo na hora certa.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.8" fill="none" />
        <path d="M10 5.5V10l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    title: 'Botão PIX',
    text: 'Sua chave PIX copiada com um toque, com QR na tela. Chega de chave colada na bio como texto solto.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <rect x="6" y="6" width="8" height="8" rx="2" transform="rotate(45 10 10)" stroke="currentColor" strokeWidth="1.8" fill="none" />
      </svg>
    ),
  },
  {
    title: 'Guardião de links',
    text: 'Checamos seus links de tempos em tempos e avisamos você — só você — quando algum sai do ar.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <path d="M10 2l6 2.5V9c0 4-2.5 6.8-6 8-3.5-1.2-6-4-6-8V4.5L10 2z" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export function HomePage() {
  usePageTitle('Ramo — todos os seus links num só ramo');

  return (
    <>
      <section className="mkt-hero">
        <HeroStem />
        <div className="mkt-container mkt-hero__grid">
          <div>
            <p className="mkt-eyebrow">Link na bio, do jeito brasileiro</p>
            <h1 className="mkt-title mkt-hero__title">Todos os seus links num só ramo</h1>
            <p className="mkt-lead">
              Uma página bonita para criadores e estabelecimentos: horários com “Aberto agora”,
              botão PIX, salvar contato e analytics sem cookies. Grátis para começar.
            </p>
            <ClaimLinkField />
          </div>
          <PhoneMockup caption="ramo.bio/cafejardim — página de exemplo" />
        </div>
      </section>

      <section className="mkt-section mkt-section--elevated">
        <div className="mkt-container">
          <p className="mkt-eyebrow">Recursos</p>
          <h2 className="mkt-title">Feito para quem atende gente de verdade</h2>
          <div className="mkt-grid">
            {FEATURE_PREVIEW.map((f) => (
              <article key={f.title} className="mkt-card mkt-feature-card">
                <span className="mkt-feature-card__icon">{f.icon}</span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
          <p className="mkt-section__footer">
            <Link to="/recursos" className="mkt-arrow-link">
              Ver todos os recursos →
            </Link>
          </p>
        </div>
      </section>

      <section className="mkt-section">
        <div className="mkt-container">
          <p className="mkt-eyebrow">Planos</p>
          <h2 className="mkt-title">Comece grátis, cresça quando quiser</h2>
          <div className="mkt-grid">
            {PLANS.map((plan) => (
              <article key={plan.id} className="mkt-card mkt-plan-teaser">
                <h3>{plan.name}</h3>
                <p className="mkt-plan-teaser__price">
                  {plan.price === 0 ? 'R$ 0' : `R$ ${plan.price}`}
                  <span>{plan.price === 0 ? ' para sempre' : ' /mês'}</span>
                </p>
                <p>{plan.blurb}</p>
              </article>
            ))}
          </div>
          <p className="mkt-section__footer">
            <Link to="/planos" className="mkt-arrow-link">
              Comparar planos →
            </Link>
          </p>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
```

- [ ] **Step 4: Lint e build**

```powershell
cd C:\dev\arvore-links\frontend
npm run lint
npm run build
```

Expected: sem erros.

- [ ] **Step 5: Verificar no navegador**

`npm run dev` → `http://localhost:5173/`:
- Hero com headline, campo `ramo.bio/ + input`, mockup do Café Jardim renderizado de verdade (caule, badge aberto, PIX).
- Caule decorativo cresce no canto direito (desktop) uma única vez.
- Digitar `Meu Café!` no campo → erro inline de slug. Digitar `meucafe` → navega para `/criar?slug=meucafe` e o cadastro chega com "meucafe" no endereço.
- Campo vazio + submit → `/criar` sem query.
- Prévia de recursos e teaser de planos com preços R$ 0 / R$ 12 / R$ 29; links para /recursos e /planos funcionam.
Encerrar o dev server.

- [ ] **Step 6: Commit**

```powershell
cd C:\dev\arvore-links
git add frontend/src
git commit -m "feat(frontend): marketing home with hero, claim field and teasers"
```

---

### Task 7: Página Recursos

**Files:**
- Modify: `frontend/src/pages/marketing/FeaturesPage.tsx` (substituir o stub)
- Modify: `frontend/src/styles/marketing.css` (estilos das seções alternadas e micro-demos)

**Interfaces:**
- Consumes: `CtaBand`, `usePageTitle`, classes `mkt-*` existentes.
- Produces: página `/recursos` final.

- [ ] **Step 1: Acrescentar estilos em `frontend/src/styles/marketing.css`**

Acrescentar ao final:

```css
/* Página Recursos — seções alternadas texto/visual */
.mkt-feature-row {
  display: grid;
  gap: var(--space-6);
  align-items: center;
  grid-template-columns: 1fr 1fr;
  padding-block: var(--space-6);
}

.mkt-feature-row + .mkt-feature-row {
  border-top: 1px solid var(--color-border);
}

.mkt-feature-row--flip .mkt-feature-row__visual {
  order: -1;
}

@media (max-width: 800px) {
  .mkt-feature-row {
    grid-template-columns: 1fr;
  }

  .mkt-feature-row--flip .mkt-feature-row__visual {
    order: 0;
  }
}

.mkt-feature-row__visual {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 180px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-link);
  background: var(--color-bg-elevated);
  padding: var(--space-5);
}

/* Micro-demos estáticas */
.mkt-demo {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  align-items: center;
  width: 100%;
  max-width: 300px;
}

.mkt-demo__badge {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: 6px 14px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ramo-flor) 30%, transparent);
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 0.06em;
}

.mkt-demo__dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--ramo-mata);
}

.mkt-demo__link {
  width: 100%;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-link);
  background: var(--color-bg);
  font-weight: 500;
  text-align: center;
}

.mkt-demo__link--accent {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 1px var(--color-accent);
}

.mkt-demo__toast {
  padding: 8px 16px;
  border-radius: 999px;
  background: var(--ramo-mata);
  color: #e7eee6;
  font-size: var(--text-small);
}

.mkt-demo__meta {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  color: var(--color-text-muted);
  letter-spacing: 0.06em;
}

.mkt-demo__warn {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-small);
  color: var(--color-text-muted);
}

.mkt-demo__warn-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--color-accent);
}

.mkt-demo__bars {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 90px;
}

.mkt-demo__bar {
  width: 22px;
  border-radius: 6px 6px 2px 2px;
  background: color-mix(in srgb, var(--color-secondary) 55%, transparent);
}

.mkt-demo__bar--hot {
  background: var(--color-accent);
}
```

- [ ] **Step 2: Substituir `frontend/src/pages/marketing/FeaturesPage.tsx`**

```tsx
import type { ReactNode } from 'react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { CtaBand } from '../../components/marketing/CtaBand';

interface Feature {
  id: string;
  eyebrow: string;
  title: string;
  text: string;
  visual: ReactNode;
}

const FEATURES: Feature[] = [
  {
    id: 'aberto-agora',
    eyebrow: 'Aberto agora',
    title: 'Sua página sabe seu horário',
    text:
      'Cadastre o horário de funcionamento e a página mostra “Aberto · fecha às 18h” ou “Fechado · abre às 8h” — e pode destacar automaticamente o link do WhatsApp ou do delivery só enquanto você está aberto. Ninguém mais pede delivery às 2h da manhã.',
    visual: (
      <div className="mkt-demo">
        <span className="mkt-demo__badge">
          <span className="mkt-demo__dot" aria-hidden="true" />
          Aberto · fecha às 18h
        </span>
        <div className="mkt-demo__link mkt-demo__link--accent">💬 Pedir pelo WhatsApp</div>
      </div>
    ),
  },
  {
    id: 'pix',
    eyebrow: 'Botão PIX',
    title: 'Chave PIX copiada com um toque',
    text:
      'Um bloco especial copia sua chave PIX na hora e mostra o QR para quem prefere apontar a câmera. Sem chave colada na bio como texto solto, sem cliente digitando CNPJ errado.',
    visual: (
      <div className="mkt-demo">
        <div className="mkt-demo__link">Copiar chave PIX</div>
        <span className="mkt-demo__toast">Chave PIX copiada</span>
      </div>
    ),
  },
  {
    id: 'vcard',
    eyebrow: 'Salvar contato',
    title: 'Direto para a agenda do cliente',
    text:
      'Um botão baixa seu contato completo — nome, telefone, e-mail e o endereço da sua página — direto para a agenda do visitante. Seu WhatsApp nos contatos do cliente, sem ninguém decorar número.',
    visual: (
      <div className="mkt-demo">
        <div className="mkt-demo__link">Salvar contato</div>
        <span className="mkt-demo__meta">cafe-jardim.vcf · 1 KB</span>
      </div>
    ),
  },
  {
    id: 'agenda',
    eyebrow: 'Links com agenda',
    title: 'Promoções que se cuidam sozinhas',
    text:
      'Cada link pode ter data para entrar no ar e data para sair. A promoção da Black Friday aparece na sexta e some no domingo — sem você lembrar de editar nada em março.',
    visual: (
      <div className="mkt-demo">
        <div className="mkt-demo__link mkt-demo__link--accent">🔥 Promo da semana</div>
        <span className="mkt-demo__meta">publica 24/11 · expira 30/11</span>
      </div>
    ),
  },
  {
    id: 'guardiao',
    eyebrow: 'Guardião de links',
    title: 'Nenhum link morto passa despercebido',
    text:
      'O Ramo confere seus links de tempos em tempos. Se algum sair do ar, você recebe o aviso no painel — o visitante nunca vê um link marcado como quebrado. Chega de link morto na bio por semanas.',
    visual: (
      <div className="mkt-demo">
        <div className="mkt-demo__link">Cardápio da semana</div>
        <span className="mkt-demo__warn">
          <span className="mkt-demo__warn-dot" aria-hidden="true" />
          Link fora do ar — só você vê este aviso
        </span>
      </div>
    ),
  },
  {
    id: 'analytics',
    eyebrow: 'Analytics sem cookies',
    title: 'Números claros, visitantes em paz',
    text:
      'Views e cliques por dia, sem cookie e sem armazenar o IP de ninguém — do jeito que a LGPD gosta. Sua página de bio não precisa de banner de consentimento.',
    visual: (
      <div className="mkt-demo">
        <div className="mkt-demo__bars" aria-hidden="true">
          <div className="mkt-demo__bar" style={{ height: '40%' }} />
          <div className="mkt-demo__bar" style={{ height: '55%' }} />
          <div className="mkt-demo__bar" style={{ height: '38%' }} />
          <div className="mkt-demo__bar mkt-demo__bar--hot" style={{ height: '85%' }} />
          <div className="mkt-demo__bar" style={{ height: '62%' }} />
          <div className="mkt-demo__bar" style={{ height: '70%' }} />
          <div className="mkt-demo__bar" style={{ height: '48%' }} />
        </div>
        <span className="mkt-demo__meta">cliques por dia · sem cookies</span>
      </div>
    ),
  },
];

export function FeaturesPage() {
  usePageTitle('Recursos — Ramo');

  return (
    <>
      <section className="mkt-section">
        <div className="mkt-container">
          <p className="mkt-eyebrow">Recursos</p>
          <h1 className="mkt-title">Feito para o Brasil de verdade</h1>
          <p className="mkt-lead">
            Cada recurso do Ramo ataca uma dor real de quem usa link na bio hoje — do café de
            bairro ao criador de conteúdo.
          </p>

          {FEATURES.map((feature, i) => (
            <div
              key={feature.id}
              className={i % 2 === 1 ? 'mkt-feature-row mkt-feature-row--flip' : 'mkt-feature-row'}
            >
              <div>
                <p className="mkt-eyebrow">{feature.eyebrow}</p>
                <h2 className="mkt-title">{feature.title}</h2>
                <p className="mkt-lead">{feature.text}</p>
              </div>
              <div className="mkt-feature-row__visual">{feature.visual}</div>
            </div>
          ))}
        </div>
      </section>

      <CtaBand title="Tudo isso já no plano grátis." />
    </>
  );
}
```

- [ ] **Step 3: Lint e build**

```powershell
cd C:\dev\arvore-links\frontend
npm run lint
npm run build
```

Expected: sem erros.

- [ ] **Step 4: Verificar no navegador**

`npm run dev` → `http://localhost:5173/recursos`: 6 seções alternando texto/visual (ímpares com o visual à esquerda no desktop), micro-demos renderizadas, empilhamento correto em tela estreita, CTA final. Encerrar o dev server.

- [ ] **Step 5: Commit**

```powershell
cd C:\dev\arvore-links
git add frontend/src
git commit -m "feat(frontend): marketing features page with per-feature sections"
```

---

### Task 8: Página Planos — cards, comparativo e mini-FAQ

**Files:**
- Create: `frontend/src/components/marketing/PlanCard.tsx`
- Modify: `frontend/src/pages/marketing/PricingPage.tsx` (substituir o stub)
- Modify: `frontend/src/styles/marketing.css` (estilos de plano e tabela)

**Interfaces:**
- Consumes: `PLANS`, `COMPARISON`, `Plan`, `ComparisonValue` de `data/plans.ts`; `FaqItem`, `CtaBand`, `usePageTitle`.
- Produces: `PlanCard({ plan: Plan }): JSX`; página `/planos` final.

- [ ] **Step 1: Acrescentar estilos em `frontend/src/styles/marketing.css`**

Acrescentar ao final:

```css
/* Cards de plano */
.mkt-plan {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.mkt-plan--popular {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 1px var(--color-accent);
}

.mkt-plan__badge {
  position: absolute;
  top: calc(-1 * var(--space-3));
  right: var(--space-4);
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--ramo-flor);
  color: var(--ramo-mata);
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.mkt-plan h3 {
  font-family: var(--font-display);
  font-size: 1.2rem;
  margin: 0;
}

.mkt-plan__price {
  font-family: var(--font-display);
  font-size: 2.2rem;
  font-weight: 700;
  margin: 0;
}

.mkt-plan__price span {
  font-size: var(--text-small);
  font-weight: 400;
  color: var(--color-text-muted);
}

.mkt-plan__blurb {
  margin: 0;
  color: var(--color-text-muted);
}

.mkt-plan__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  flex: 1;
}

.mkt-plan__list li {
  display: flex;
  gap: var(--space-2);
  align-items: baseline;
  font-size: var(--text-small);
}

.mkt-plan__list li::before {
  content: '✓';
  color: var(--color-accent);
  font-weight: 700;
}

.mkt-plan__note {
  margin: 0;
  font-size: var(--text-mono);
  font-family: var(--font-mono);
  color: var(--color-text-muted);
  text-align: center;
}

/* Tabela comparativa */
.mkt-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-link);
  background: var(--color-bg-elevated);
}

.mkt-table {
  width: 100%;
  min-width: 560px;
  border-collapse: collapse;
  font-size: var(--text-small);
}

.mkt-table th,
.mkt-table td {
  padding: var(--space-3) var(--space-4);
  text-align: center;
  border-top: 1px solid var(--color-border);
}

.mkt-table th[scope='row'],
.mkt-table td:first-child {
  text-align: left;
  font-weight: 400;
}

.mkt-table thead th {
  border-top: none;
  font-family: var(--font-display);
  font-size: 1rem;
}

.mkt-table__group th {
  text-align: left;
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--color-accent);
  background: color-mix(in srgb, var(--color-secondary) 8%, transparent);
}

.mkt-table__yes {
  color: var(--color-accent);
  font-weight: 700;
}

.mkt-table__no {
  color: var(--color-text-muted);
}
```

- [ ] **Step 2: Criar `frontend/src/components/marketing/PlanCard.tsx`**

```tsx
import { Link } from 'react-router-dom';
import type { Plan } from '../../data/plans';

export function PlanCard({ plan }: { plan: Plan }) {
  return (
    <article className={plan.popular ? 'mkt-card mkt-plan mkt-plan--popular' : 'mkt-card mkt-plan'}>
      {plan.popular ? <span className="mkt-plan__badge">Popular</span> : null}
      <h3>{plan.name}</h3>
      <p className="mkt-plan__price">
        R$ {plan.price}
        <span>{plan.price === 0 ? ' para sempre' : ' /mês'}</span>
      </p>
      <p className="mkt-plan__blurb">{plan.blurb}</p>
      <ul className="mkt-plan__list">
        {plan.highlights.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <Link to="/criar" className={plan.popular ? 'mkt-btn mkt-btn--primary' : 'mkt-btn mkt-btn--ghost'}>
        Começar grátis
      </Link>
      {plan.comingSoon ? <p className="mkt-plan__note">Pagamento em breve — comece grátis</p> : null}
    </article>
  );
}
```

- [ ] **Step 3: Substituir `frontend/src/pages/marketing/PricingPage.tsx`**

```tsx
import { usePageTitle } from '../../hooks/usePageTitle';
import { PlanCard } from '../../components/marketing/PlanCard';
import { FaqItem } from '../../components/marketing/FaqItem';
import { CtaBand } from '../../components/marketing/CtaBand';
import { COMPARISON, PLANS } from '../../data/plans';
import type { ComparisonValue } from '../../data/plans';

function Cell({ value }: { value: ComparisonValue }) {
  if (value === true) {
    return (
      <span className="mkt-table__yes" aria-label="incluído">
        ✓
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="mkt-table__no" aria-label="não incluído">
        —
      </span>
    );
  }
  return <>{value}</>;
}

export function PricingPage() {
  usePageTitle('Planos — Ramo');

  return (
    <>
      <section className="mkt-section">
        <div className="mkt-container">
          <p className="mkt-eyebrow">Planos</p>
          <h1 className="mkt-title">Comece grátis, cresça quando quiser</h1>
          <p className="mkt-lead">
            O plano Grátis já traz tudo o que sua página precisa. Os planos pagos abrem em breve —
            quem começar agora não perde nada.
          </p>
          <div className="mkt-grid">
            {PLANS.map((plan) => (
              <PlanCard key={plan.id} plan={plan} />
            ))}
          </div>
        </div>
      </section>

      <section className="mkt-section mkt-section--elevated">
        <div className="mkt-container">
          <p className="mkt-eyebrow">Comparativo</p>
          <h2 className="mkt-title">Cada recurso, lado a lado</h2>
          <div className="mkt-table-wrap">
            <table className="mkt-table">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Recurso</span>
                  </th>
                  <th scope="col">Grátis</th>
                  <th scope="col">Pro</th>
                  <th scope="col">Business</th>
                </tr>
              </thead>
              {COMPARISON.map((group) => (
                <tbody key={group.group}>
                  <tr className="mkt-table__group">
                    <th colSpan={4} scope="rowgroup">
                      {group.group}
                    </th>
                  </tr>
                  {group.rows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      <td>
                        <Cell value={row.gratis} />
                      </td>
                      <td>
                        <Cell value={row.pro} />
                      </td>
                      <td>
                        <Cell value={row.business} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </div>
      </section>

      <section className="mkt-section">
        <div className="mkt-container">
          <p className="mkt-eyebrow">Dúvidas de cobrança</p>
          <h2 className="mkt-title">Antes de escolher</h2>
          <FaqItem question="Posso mudar de plano depois?">
            <p>
              Sim. Quando os planos pagos abrirem, você poderá subir ou voltar de plano a qualquer
              momento, sem perder sua página nem seus links.
            </p>
          </FaqItem>
          <FaqItem question="Preciso de cartão de crédito para começar?">
            <p>Não. O plano Grátis não pede cartão — é criar a conta e publicar.</p>
          </FaqItem>
          <FaqItem question="Quando os planos pagos ficam disponíveis?">
            <p>
              Estamos terminando a parte de pagamento. Enquanto isso, todos os recursos listados no
              Grátis já funcionam — e quem criar a página agora será avisado quando o Pro e o
              Business abrirem.
            </p>
          </FaqItem>
        </div>
      </section>

      <CtaBand title="Sua página grátis está a um minuto daqui." />
    </>
  );
}
```

- [ ] **Step 4: Lint e build**

```powershell
cd C:\dev\arvore-links\frontend
npm run lint
npm run build
```

Expected: sem erros.

- [ ] **Step 5: Verificar no navegador**

`npm run dev` → `http://localhost:5173/planos`: 3 cards (Pro com selo "Popular" amarelo e borda ipê), notas "Pagamento em breve" nos pagos, tabela comparativa com grupos e ✓/—, rolagem horizontal contida em tela estreita (reduzir a janela para < 600px), mini-FAQ abre/fecha. Encerrar o dev server.

- [ ] **Step 6: Commit**

```powershell
cd C:\dev\arvore-links
git add frontend/src
git commit -m "feat(frontend): marketing pricing page with comparison table"
```

---

### Task 9: Página Exemplos

**Files:**
- Modify: `frontend/src/pages/marketing/ExamplesPage.tsx` (substituir o stub)
- Modify: `frontend/src/styles/marketing.css` (grade de exemplos)

**Interfaces:**
- Consumes: `PhoneMockup({ preset, caption })`, `CtaBand`, `usePageTitle`, tipo `ThemePreset`.
- Produces: página `/exemplos` final.

- [ ] **Step 1: Acrescentar estilos em `frontend/src/styles/marketing.css`**

Acrescentar ao final:

```css
/* Página Exemplos */
.mkt-examples {
  display: grid;
  gap: var(--space-6);
  grid-template-columns: 1fr 1fr;
}

@media (max-width: 800px) {
  .mkt-examples {
    grid-template-columns: 1fr;
  }
}

.mkt-example {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  text-align: center;
}

.mkt-example h2 {
  font-family: var(--font-display);
  font-size: 1.2rem;
  margin: 0;
}

.mkt-example p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--text-small);
  max-width: 320px;
}
```

- [ ] **Step 2: Substituir `frontend/src/pages/marketing/ExamplesPage.tsx`**

```tsx
import { Link } from 'react-router-dom';
import type { ThemePreset } from '../../types/page';
import { usePageTitle } from '../../hooks/usePageTitle';
import { PhoneMockup } from '../../components/marketing/PhoneMockup';
import { CtaBand } from '../../components/marketing/CtaBand';

const THEMES: { preset: ThemePreset; name: string; blurb: string }[] = [
  { preset: 'mata', name: 'Mata', blurb: 'Claro e orgânico, com o rosa-ipê como único acento. O padrão Ramo.' },
  { preset: 'noite', name: 'Noite', blurb: 'Escuro verde-profundo — nada de cinza — para páginas com clima noturno.' },
  { preset: 'areia', name: 'Areia', blurb: 'Neutro quente com acento terracota, bom para marcas de comida e artesanato.' },
  { preset: 'ipe', name: 'Ipê', blurb: 'Fundo rosado suave com acento rosa profundo, para quem quer floração o ano todo.' },
];

export function ExamplesPage() {
  usePageTitle('Exemplos — Ramo');

  return (
    <>
      <section className="mkt-section">
        <div className="mkt-container">
          <p className="mkt-eyebrow">Exemplos</p>
          <h1 className="mkt-title">Um ramo para cada clima</h1>
          <p className="mkt-lead">
            A mesma página do Café Jardim nos quatro temas do Ramo. Todos personalizáveis: cor de
            acento livre, forma dos botões e par tipográfico.
          </p>
          <div className="mkt-examples">
            {THEMES.map((t) => (
              <article key={t.preset} className="mkt-example">
                <PhoneMockup preset={t.preset} />
                <h2>{t.name}</h2>
                <p>{t.blurb}</p>
                <Link to="/criar" className="mkt-btn mkt-btn--ghost">
                  Começar com este tema
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <CtaBand title="Escolha um tema e deixe com a sua cara." />
    </>
  );
}
```

- [ ] **Step 3: Lint e build**

```powershell
cd C:\dev\arvore-links\frontend
npm run lint
npm run build
```

Expected: sem erros.

- [ ] **Step 4: Verificar no navegador**

`npm run dev` → `http://localhost:5173/exemplos`: 4 mockups renderizando o Café Jardim em mata (claro), noite (escuro), areia (terracota) e ipê (rosado) — cada um com o acento do próprio preset. Grade 2×2 no desktop, coluna única no mobile. Encerrar o dev server.

- [ ] **Step 5: Commit**

```powershell
cd C:\dev\arvore-links
git add frontend/src
git commit -m "feat(frontend): marketing examples page with themed mockups"
```

---

### Task 10: Página Ajuda

**Files:**
- Modify: `frontend/src/pages/marketing/HelpPage.tsx` (substituir o stub)
- Modify: `frontend/src/styles/marketing.css` (grupos de FAQ)

**Interfaces:**
- Consumes: `FaqItem`, `CtaBand`, `usePageTitle`.
- Produces: página `/ajuda` final.

- [ ] **Step 1: Acrescentar estilos em `frontend/src/styles/marketing.css`**

Acrescentar ao final:

```css
/* Página Ajuda */
.mkt-help-group {
  margin-top: var(--space-6);
}

.mkt-help-group h2 {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--color-accent);
  margin: 0 0 var(--space-3);
}
```

- [ ] **Step 2: Substituir `frontend/src/pages/marketing/HelpPage.tsx`**

```tsx
import { Link } from 'react-router-dom';
import { usePageTitle } from '../../hooks/usePageTitle';
import { FaqItem } from '../../components/marketing/FaqItem';
import { CtaBand } from '../../components/marketing/CtaBand';

export function HelpPage() {
  usePageTitle('Ajuda — Ramo');

  return (
    <>
      <section className="mkt-section">
        <div className="mkt-container">
          <p className="mkt-eyebrow">Ajuda</p>
          <h1 className="mkt-title">Perguntas frequentes</h1>

          <div className="mkt-help-group">
            <h2>Começando</h2>
            <FaqItem question="O que é o Ramo?">
              <p>
                O Ramo é uma página de “link na bio” brasileira: um endereço único
                (ramo.bio/voce) que reúne todos os seus links, com recursos pensados para
                criadores e estabelecimentos daqui — botão PIX, horários com “Aberto agora”,
                salvar contato e mais.
              </p>
            </FaqItem>
            <FaqItem question="Como crio minha página?">
              <p>
                Clique em “Criar meu ramo”, escolha seu endereço e pronto: você já pode adicionar
                links, ajustar o tema e publicar. Leva menos de um minuto.
              </p>
            </FaqItem>
            <FaqItem question="Posso usar no Instagram e no TikTok?">
              <p>
                Sim — é exatamente para isso. Cole o endereço da sua página (ramo.bio/voce) no
                campo de site/bio das suas redes e todos os seus links ficam a um toque.
              </p>
            </FaqItem>
            <FaqItem question="Funciona para loja física?">
              <p>
                Funciona muito bem: cadastre seus horários para o “Aberto agora”, ative o botão
                PIX, deixe o cliente salvar seu contato e imprima o QR code da página para o
                balcão e a vitrine.
              </p>
            </FaqItem>
          </div>

          <div className="mkt-help-group">
            <h2>Planos e cobrança</h2>
            <FaqItem question="Quanto custa?">
              <p>
                O plano Grátis é grátis para sempre. O Pro (R$ 12/mês) e o Business (R$ 29/mês)
                abrem em breve — veja o comparativo em <Link to="/planos">Planos</Link>.
              </p>
            </FaqItem>
            <FaqItem question="Preciso de cartão de crédito?">
              <p>Não. O plano Grátis não pede cartão em nenhum momento.</p>
            </FaqItem>
            <FaqItem question="Quando os planos pagos ficam disponíveis?">
              <p>
                Estamos terminando a parte de pagamento. Quem já tiver conta será avisado por
                e-mail quando o Pro e o Business abrirem.
              </p>
            </FaqItem>
            <FaqItem question="Posso cancelar quando quiser?">
              <p>
                Sim. Quando houver planos pagos, o cancelamento valerá até o fim do período já
                pago e sua página volta ao plano Grátis — nada é apagado.
              </p>
            </FaqItem>
          </div>

          <div className="mkt-help-group">
            <h2>Privacidade e LGPD</h2>
            <FaqItem question="Que dados vocês coletam dos visitantes da minha página?">
              <p>
                O mínimo: contamos views e cliques por dia usando um código irreversível, sem
                cookie e sem guardar o IP de ninguém. Por isso sua página não precisa de banner
                de consentimento.
              </p>
            </FaqItem>
            <FaqItem question="A página usa cookies?">
              <p>Não. A página pública não usa cookies de rastreamento.</p>
            </FaqItem>
            <FaqItem question="Minha chave PIX fica exposta?">
              <p>
                A chave que você cadastrar aparece para quem visitar sua página — como aconteceria
                num cartaz no balcão. Prefira chaves de CNPJ, e-mail ou aleatórias se não quiser
                expor CPF ou telefone pessoal.
              </p>
            </FaqItem>
            <FaqItem question="Como excluo minha conta?">
              <p>
                Escreva para o suporte pelo e-mail indicado no painel e excluímos sua conta e sua
                página. A exclusão pelo próprio painel está a caminho.
              </p>
            </FaqItem>
          </div>
        </div>
      </section>

      <CtaBand title="Ficou com dúvida? Comece grátis e explore." />
    </>
  );
}
```

- [ ] **Step 3: Lint e build**

```powershell
cd C:\dev\arvore-links\frontend
npm run lint
npm run build
```

Expected: sem erros.

- [ ] **Step 4: Verificar no navegador**

`npm run dev` → `http://localhost:5173/ajuda`: 3 grupos (Começando, Planos e cobrança, Privacidade e LGPD) com 4 perguntas cada, details abre/fecha com chevron girando, link interno para /planos funciona. Encerrar o dev server.

- [ ] **Step 5: Commit**

```powershell
cd C:\dev\arvore-links
git add frontend/src
git commit -m "feat(frontend): marketing help page with grouped FAQ"
```

---

### Task 11: Verificação final e atualização dos docs

**Files:**
- Modify: `docs/proximos-passos.md:16`

**Interfaces:**
- Consumes: todo o trabalho anterior.
- Produces: checklist manual completo aprovado; roadmap atualizado.

- [ ] **Step 1: Build e lint finais**

```powershell
cd C:\dev\arvore-links\frontend
npm run lint
npm run build
cd C:\dev\arvore-links\backend
.\mvnw.cmd test
```

Expected: tudo verde.

- [ ] **Step 2: Checklist manual no navegador (`npm run dev`)**

- [ ] `/` — hero completo; caule anima uma vez; mockup do Café Jardim rola dentro do frame.
- [ ] Campo do hero: `meucafe` → `/criar?slug=meucafe` com endereço pré-preenchido e hint "ramo.bio/meucafe"; `Meu Café!` → erro inline; vazio → `/criar`.
- [ ] Navegação entre as 5 páginas pelo header, com link ativo destacado e scroll voltando ao topo.
- [ ] Menu hambúrguer em janela < 820px: abre, navega, fecha.
- [ ] `/planos` — tabela com rolagem horizontal contida em janela < 600px (a página não ganha scroll horizontal).
- [ ] `/exemplos` — 4 temas visivelmente diferentes.
- [ ] `/cafejardim`, `/entrar`, `/criar`, `/painel` continuam funcionando como antes.
- [ ] Com “reduzir movimento” ativado no SO, o caule do hero aparece já desenhado, sem animação.

- [ ] **Step 3: Atualizar o roadmap**

Em `docs/proximos-passos.md`, linha 16, substituir:

```markdown
- **Site institucional / landing page** — a home de `ramo.bio` (marketing, planos, "crie o seu ramo") usando a mesma identidade.
```

por:

```markdown
- ~~**Site institucional / landing page**~~ — feito (2026-07-06): site multi-página em `/`, `/recursos`, `/planos`, `/exemplos`, `/ajuda`; ver `docs/superpowers/specs/2026-07-06-landing-page-design.md`.
```

- [ ] **Step 4: Commit final**

```powershell
cd C:\dev\arvore-links
git add docs
git commit -m "docs: mark marketing site as done in roadmap"
```
