# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

**Ramo** — a Brazilian link-in-bio product (Linktree alternative) for creators and local businesses. Freemium: Grátis, Pro and Negócios, paid through Mercado Pago. Monorepo:

- `backend-py/` — REST API used in production. Python 3.13 · Starlette · uvicorn · asyncpg (raw SQL) · PostgreSQL everywhere (dev, tests, prod). Built to use little memory: one async process, few dependencies, rare ones imported lazily.
- `backend/` — the previous Java/Spring version of the same API, kept only until the Python port is reviewed. Do not add features there; while it exists, its migrations and the ones in `backend-py/migracoes/` must stay equal (a test checks).
- `frontend/` — SPA. React 19 · Vite · TypeScript · plain CSS with design tokens (no UI framework, no CSS-in-JS).
- `docs/` — **source of truth**. The API is implemented from `docs/api-contrato.md` (public contract) and `docs/api-painel.md` (authenticated panel API); visual identity in `docs/identidade-visual.md` and `docs/painel-design.md`; going live in `docs/publicar.md`; reports and takedowns in `docs/moderacao.md`; staff admin panel in `docs/painel-admin.md`; legal texts in `docs/legal/README.md`; security findings in `docs/auditoria-seguranca.md`; roadmap in `docs/proximos-passos.md`. Check the relevant doc before changing endpoints or design.

All docs, UI copy, and API error messages are in **Portuguese (pt-BR)**. Commit messages use conventional-commit prefixes.

## Commands

### Backend (`backend-py/`)

```bash
python -m venv .venv && .venv/Scripts/pip install -r requirements-dev.txt
.venv/Scripts/python -m pytest -q                        # starts a throwaway embedded PostgreSQL
.venv/Scripts/python -m pytest -q tests/test_cobranca.py
.venv/Scripts/ruff check . && .venv/Scripts/ruff format .
.venv/Scripts/python ferramentas/banco_local.py 5432     # dev database, no Docker
.venv/Scripts/python -m ramo                             # :8080; needs DB_URL=postgresql://127.0.0.1:5432/postgres
```

Dev profile seeds the demo account `demo@cafejardim.com.br` / `cafejardim123` (page slug `cafejardim`). API base path: `/api/v1`. `SPRING_PROFILES_ACTIVE=prod` requires all secrets via env vars and fails fast (list in `backend-py/README.md`). `ferramentas/paridade.py` compares this API with the Java jar; `ferramentas/memoria.py` measures memory.

### Previous Java backend (`backend/`)

```bash
.\mvnw.cmd verify                      # tests + package (PowerShell; ./mvnw in Git Bash)
.\mvnw.cmd test -Dtest=SlugsTest       # single test class
.\mvnw.cmd spring-boot:run             # run on :8080, profile dev (H2 in-memory, seeds demo data)
```

Tests use in-memory H2 — no database setup needed.

### Frontend (`frontend/`)

```bash
npm run dev        # http://localhost:5173
npm run build      # type check, bundle and prerender of the marketing pages
npm run lint       # oxlint
npm test           # vitest run
```

API base configurable via `VITE_API_URL` (default `http://localhost:8080` in dev, same origin in production). Slugs in `src/data/exemplos.ts` still render without an API.

### Production

`docker-compose.yml` runs Caddy (SPA, HTTPS, on-demand certificates for customer domains), the API, PostgreSQL and a daily backup. `sh deploy/fumaca.sh` smoke-tests a running environment.

## Backend architecture

One flat package, `backend-py/ramo/`, one module per feature (map in `backend-py/README.md`). A handler is `async def x(request)`; shared state is `request.app.state.core` (config, connection pool, rate limits, payment gateway, clock). Bodies are declared as `Schema` objects in `validation.py`. English names, pt-BR comments.

**Concurrency rules**: anything that issues or revokes sessions calls `auth.lock_user` first, then touches tokens; anything that changes a page takes `own_page(lock=True)`; every subscription change goes through `ledger.open_ledger`, which locks all of that person's subscriptions. No database connection is held during network calls.

**Schema**: `backend-py/migracoes/V*.sql` is the only source of schema truth, applied in order at startup by `db.migrate`, which refuses to start if an applied file changed.

The Java version (`backend/`) follows the same rules with these names:

Package-by-feature under `bio.ramo.api`: `auth`, `user`, `page` (open-now, QR, vCard, public endpoints), `link`, `analytics`, `guardian` (broken-link checker), `billing` (plans, Mercado Pago, webhook), `domain` (customer domains), `share` (Open Graph for preview bots), `upload`, `mail`, plus cross-cutting `common`, `security`, `config`. Controllers are thin, logic lives in services, DTOs are records.

**Java schema**: Flyway migrations (`src/main/resources/db/migration/`), `ddl-auto=none`. Migrations are written in PostgreSQL syntax; H2 runs in `MODE=PostgreSQL`. Note: `day` is a reserved word in H2 — analytics tables use `event_day`.

**Security invariants — do not weaken when editing:**
- Access JWT is short-lived (15 min) HS256; refresh token is opaque, stored only as SHA-256 hash, delivered as httpOnly `SameSite=Strict` cookie scoped to `/api/v1/auth`, rotated on every refresh (reuse of a revoked token revokes the whole family).
- No account enumeration: generic messages for email conflicts/login failures, constant-time login (BCrypt runs against a decoy hash for unknown emails), unpublished page and missing slug return identical 404s.
- URL sanitization (http/https only) is enforced twice: in the body schema *and* where the value is saved.
- Guardian (link health checker) has an SSRF guard: validates scheme, resolves the host and blocks loopback/link-local/private/multicast IPs, connects to the very IP it checked (no DNS rebinding), never follows redirects.
- Client IP for rate limiting/analytics only trusts `X-Forwarded-*` when `APP_TRUST_FORWARDED_HEADERS=true` (behind a trusted proxy).
- Analytics is cookieless (LGPD): dedup via daily-rotating SHA-256 hash; the IP is never stored with analytics or contacts. It exists in exactly two places: the 6-month access log written by Caddy (Marco Civil; no headers, no query string) and `legal_acceptance`. The privacy policy describes both, so change them together.
- Suspended pages (`page.suspended_at`) and pages of blocked accounts (`app_user.blocked_at`) behave as missing on every public endpoint, and the owner cannot undo it. Any new public read of `page` must use `pages.ON_AIR`.
- Every `/api/v1/admin/*` route is wrapped by `admin_auth.guard` (a test walks the route table): non-admins get the same 404 as an unknown path, admins also need the e-mailed code session. Admins are created only by `python -m ramo.administracao`. Admin never sees passwords or the contacts left on pages, and every change goes to `admin_log` with field names, never values.
- Legal texts (`TermsPage.tsx`, `PrivacyPage.tsx`) describe what the code does: a change in retention, billing, refunds or stored data changes them too.
- Mercado Pago webhook: the signature is mandatory and the body is never trusted; we query the API with our credential. All subscription changes go through `ledger.py` (`SubscriptionLedger` in Java), which locks every subscription of that person first.
- Plan limits are enforced on the server (402 with `plano`); the frontend only explains them.
- Errors are RFC 9457 Problem Details, in Portuguese, never leaking internals.

## Frontend architecture

Key structural facts (details in `frontend/README.md`):

- **Route map** (`src/App.tsx`): site, auth and panel are lazy chunks (`src/rotas/`); the public page `/:slug` is in the main bundle. On a customer domain only that page is rendered. New site paths shadow slugs: reserve them in `RESERVED_SLUGS` (`backend-py/ramo/text.py`) too, and in `Slugs.java` while it exists.
- **One public-page renderer**: `src/components/PageRenderer/` is the single implementation of the public page UI, shared by the `/:slug` route and the panel's live preview. Never fork it. The preview feeds it via `src/utils/adminPreviewMapper.ts` (which deliberately skips publish/schedule filtering) and computes "open now" client-side (`src/utils/openNowPreview.ts`).
- **Auth**: access token lives only in a module variable in `src/api/adminClient.ts` — never localStorage. Session survives reloads via silent refresh on boot (`AuthProvider`). `adminClient` retries a 401 once after a deduped refresh attempt.
- **Staff admin** (`/admin`, `src/pages/gestao/`, `src/components/gestao/`; "admin" in the code already means the owner's panel): it reuses the owner's editor. Owner screens call the API through `usePainelApi()` (`src/admin/PainelContext.tsx`), never `adminClient` directly, or edits made by staff would land on their own page. Use `usePlano()` for the page owner's plan and `useContaAberta()` to hide upsell and `/painel` links.
- **Editor**: tapping the preview routes to the matching control through `PreviewFrame/destino.ts`; a new block on the public page needs an entry there. Public items carry `data-item`. Orders with several products live in `src/components/Sacola/`.
- **Autosave** (`src/hooks/useAutosave.ts`): one hook instance per editor section, ~600ms debounce, partial PATCHes. It compares against the baseline by content (`JSON.stringify`) — a mutable-flag approach breaks under React StrictMode's double effects (this was a real bug). Create/delete/reorder are immediate, not debounced.
- **Theming**: everything via CSS custom properties. `themeClassName()` (`src/utils/theme.ts`) maps a page's theme to classes defined in `src/styles/themes.css` and `src/styles/page-theme/` that redefine semantic tokens (`--color-accent`, `--radius-link`, …). Base tokens in `src/styles/tokens.css`; panel chrome (`src/styles/admin.css`, `adm-*` classes) follows the OS theme, independent of the owner's page theme.
- **Components**: one component per folder with its own `.css` file. The optional "Caule" (stem) is `src/components/Stem/`, fed measured link-card positions by `LinksColumn`.
- **Brand type**: the site, auth screens and panel use Figtree (they override `--rm-letra` in `.mk` / `.auth` / `.ramo-admin`), real photos from `public/fotos/` (licences in `docs/creditos-fotos.md`), rounded corners and soft shadows (panel corners come from `--adm-raio` and `--adm-raio-cartao`). Gabarito and Instrument Sans belong to customer page themes. Home sections live in `src/pages/marketing/home/`, styles scoped to `.lp-*` so nothing leaks into the phone preview; only storytelling scenes follow the scroll (`src/hooks/useCena.ts`, writes `--p`, 0 to 1), everything else plays by itself once on entering the screen (`src/hooks/useEntrada.ts`, writes `--e`, paced by CSS `transition`); every `var(--p, …)` and `var(--e, 1)` needs its final state as fallback, because nothing runs under reduced motion.
- **Search and AI bots** (`docs/busca-e-ia.md`): `npm run build` prerenders every marketing route to static HTML (`src/prerender.tsx`, `scripts/prerender.mjs`) and `main.tsx` hydrates it, so first render must not depend on the clock, the window or the URL query. `app.html` is the empty shell for the panel and customer pages. Titles, descriptions, sitemap and llms.txt all come from `src/data/seo.ts`; a new marketing route needs an entry there.
- **Terms version** lives in `backend-py/ramo/legal.py` and `src/data/legal.ts`: a test checks they match; raising it asks every account to accept again.
- **Prices** live in `backend-py/ramo/plans.py` (charged; also `billing/Plan.java` while it exists) and `src/data/plans.ts` (shown): change both.
- **Conventions**: no emoji in the UI, semantic HTML, every form field gets an accessible name, inline two-step confirmation instead of `window.confirm`, `prefers-reduced-motion` respected, WCAG AA contrast per theme preset.
