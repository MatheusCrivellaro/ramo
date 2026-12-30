# Fase 1 — Alterações Baratas: Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** fechar o pacote de ergonomia do editor identificado na análise competitiva: toggle liga/desliga por link, cliques visíveis no cartão, compartilhar link, bloco de texto, SEO da página e checklist de onboarding.

**Architecture:** cada recurso atravessa as camadas na ordem migration → entidade → DTO → service → controller → docs → painel → página pública. Backend package-by-feature (`bio.ramo.api.link`, `bio.ramo.api.page`); frontend com um único renderer público (`PageRenderer`) e seções de painel com autosave.

**Tech Stack:** Java 21 / Spring Boot 3.5 / Flyway / H2(test)+PostgreSQL(prod) · React 19 / TypeScript / Vite / vitest · CSS puro com tokens.

## Global Constraints

- Todo texto de UI e mensagens de erro em pt-BR; erros RFC 9457.
- Migrations Flyway novas, sintaxe PostgreSQL compatível com H2 MODE=PostgreSQL. Próximas livres: V5, V6, V7.
- `docs/api-contrato.md` e `docs/api-painel.md` atualizados na mesma tarefa que muda o endpoint.
- Backend: `cd backend` e `.\mvnw.cmd verify` (PowerShell) — testes padrão `@SpringBootTest + @AutoConfigureMockMvc + @ActiveProfiles("test")`.
- Frontend: `cd frontend` e `npm run build` (type check) + `npm test`.
- Painel usa classes `adm-*`; confirmação inline em duas etapas; campos com nome acessível.
- Página pública: apenas `PageRenderer`; novos blocos usam tokens semânticos do tema do dono.
- Commits com prefixo convencional, mensagem pt-BR.

---

### Task 1: Toggle liga/desliga por link — backend

**Files:**
- Create: `backend/src/main/resources/db/migration/V5__link_ativo.sql`
- Modify: `backend/src/main/java/bio/ramo/api/link/Link.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkRequests.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/LinkService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicPageService.java:56`
- Modify: `docs/api-painel.md`, `docs/api-contrato.md`
- Test: `backend/src/test/java/bio/ramo/api/link/LinkEnabledIntegrationTest.java`

**Interfaces:**
- Consumes: entidade `Link`, `LinkService.updateLink`, filtro público em `PublicPageService.getBySlug`.
- Produces: campo `enabled: boolean` em `LinkResponse` (painel) e omissão de links desativados na resposta pública; `UpdateLink.enabled: Boolean` aceito no `PATCH /my/links/{id}`.

- [ ] **Step 1: Escrever o teste de integração que falha**

```java
package bio.ramo.api.link;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LinkEnabledIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired PageRepository pages;
    @Autowired LinkGroupRepository groups;
    @Autowired LinkRepository links;

    @BeforeEach
    @Transactional
    void seed() {
        if (pages.existsBySlug("cafetoggle")) return;
        User user = users.save(new User("dono@cafetoggle.com", "x", "Café Toggle"));
        Page page = new Page(user.getId(), "cafetoggle", "Café Toggle");
        page.setPublished(true);
        pages.save(page);
        LinkGroup group = groups.save(new LinkGroup(page, null, false, 0));

        Link on = new Link(group, "Cardápio", "https://cafetoggle.com/cardapio", 0);
        links.save(on);

        Link off = new Link(group, "Promo desligada", "https://cafetoggle.com/promo", 1);
        off.setEnabled(false);
        links.save(off);
    }

    @Test
    void paginaPublicaOmiteLinkDesativado() throws Exception {
        mvc.perform(get("/api/v1/public/pages/cafetoggle"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].links.length()").value(1))
                .andExpect(jsonPath("$.groups[0].links[0].title").value("Cardápio"));
    }
}
```

- [ ] **Step 2: Rodar e confirmar que falha compilando** — `off.setEnabled(false)` não existe.

Run: `cd backend; .\mvnw.cmd test -Dtest=LinkEnabledIntegrationTest`
Expected: erro de compilação `cannot find symbol: method setEnabled(boolean)`.

- [ ] **Step 3: Criar a migration V5**

```sql
-- V5__link_ativo.sql
-- Toggle liga/desliga por link. Links existentes continuam visíveis.
ALTER TABLE link ADD COLUMN enabled BOOLEAN NOT NULL DEFAULT TRUE;
```

- [ ] **Step 4: Adicionar o campo na entidade `Link`**

Em `Link.java`, depois do campo `highlightOnlyWhenOpen` (linha ~41), adicionar:

```java
    @Column(nullable = false)
    private boolean enabled = true;
```

E os acessores junto aos demais (depois de `setHighlightOnlyWhenOpen`):

```java
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
```

- [ ] **Step 5: Expor no DTO de resposta e aceitar no update**

`LinkResponse.java` — adicionar `boolean enabled` como último componente do record:

```java
public record LinkResponse(
        String id,
        String groupId,
        String title,
        String url,
        String emoji,
        boolean highlighted,
        boolean highlightOnlyWhenOpen,
        String badge,
        Instant publishAt,
        Instant expireAt,
        int position,
        String healthStatus,
        Instant lastCheckedAt,
        String imageUrl,
        String appearance,
        boolean enabled
) {}
```

`LinkRequests.UpdateLink` — adicionar `Boolean enabled` como último componente (padrão dos demais opcionais):

```java
    public record UpdateLink(
            UUID groupId,
            @Size(max = 120, message = "é longo demais") String title,
            @SafeUrl String url,
            @Size(max = 16) String emoji,
            Boolean highlighted,
            Boolean highlightOnlyWhenOpen,
            @Size(max = 24) String badge,
            Instant publishAt,
            Instant expireAt,
            @SafeUrl @Size(max = 2048, message = "é longa demais") String imageUrl,
            @Pattern(regexp = "padrao|miniatura|post|destaque", message = "apresentação inválida") String appearance,
            Boolean enabled
    ) {}
```

(`CreateLink` NÃO ganha o campo — link novo nasce ligado. YAGNI.)

- [ ] **Step 6: Aplicar no service e no filtro público**

`LinkService.updateLink` — junto aos demais patches parciais (depois da linha `if (req.badge() != null) ...`):

```java
        if (req.enabled() != null) link.setEnabled(req.enabled());
```

`LinkService.toLinkResponse` — acrescentar `l.isEnabled()` como último argumento do construtor.

`PublicPageService.getBySlug` (linha 56) — o filtro de agenda vira agenda+toggle:

```java
            List<LinkDto> links = g.getLinks().stream()
                    .filter(Link::isEnabled)         // toggle do dono
                    .filter(l -> l.isVisibleAt(now)) // schedule filter
```

- [ ] **Step 7: Rodar o teste e confirmar que passa**

Run: `cd backend; .\mvnw.cmd test -Dtest=LinkEnabledIntegrationTest`
Expected: PASS (2 asserts). Rodar também `.\mvnw.cmd test -Dtest=PublicPageIntegrationTest` para regressão.

- [ ] **Step 8: Atualizar docs**

Em `docs/api-painel.md`, no `PATCH /my/links/{id}` e no shape de `LinkResponse`, documentar `enabled` (boolean, default `true`, "desligado = escondido da página pública, preservando histórico"). Em `docs/api-contrato.md`, anotar que links com `enabled=false` são omitidos da resposta pública (mesmo comportamento da agenda).

- [ ] **Step 9: Commit**

```bash
git add backend/src/main/resources/db/migration/V5__link_ativo.sql backend/src/main/java/bio/ramo/api/link backend/src/main/java/bio/ramo/api/page/PublicPageService.java backend/src/test/java/bio/ramo/api/link/LinkEnabledIntegrationTest.java docs/api-painel.md docs/api-contrato.md
git commit -m "feat: toggle liga/desliga por link (backend)"
```

---

### Task 2: Toggle liga/desliga — painel

**Files:**
- Modify: `frontend/src/types/admin.ts` (interface `LinkResponse`)
- Modify: `frontend/src/components/admin/sections/LinkEditorCard.tsx`
- Modify: `frontend/src/components/admin/sections/sections.css`
- Test: `frontend/src/components/admin/sections/LinkEditorCard.test.tsx` (criar se não existir)

**Interfaces:**
- Consumes: `LinkResponse.enabled` (Task 1), `onChangeLocal(patch)` + autosave já existentes no cartão.
- Produces: switch acessível "Ativo" no cartão do link; cartão desligado ganha classe `link-editor-card--off`.

- [ ] **Step 1: Tipos e autosave**

Em `frontend/src/types/admin.ts`, adicionar `enabled: boolean;` à interface `LinkResponse` (espelho do backend).
Em `LinkEditorCard.tsx`: incluir `enabled: link.enabled` no objeto `slice` (linha ~67) e `enabled: v.enabled` no payload de `api.updateLink` (linha ~81).

- [ ] **Step 2: Teste de componente que falha**

```tsx
// LinkEditorCard.test.tsx
import { render, screen } from '@testing-library/react';
import { LinkEditorCard } from './LinkEditorCard';

const baseLink = {
  id: 'l1', groupId: 'g1', title: 'Cardápio', url: 'https://x.com',
  emoji: null, highlighted: false, highlightOnlyWhenOpen: false, badge: null,
  publishAt: null, expireAt: null, position: 0, healthStatus: 'UNCHECKED',
  lastCheckedAt: null, imageUrl: null, appearance: null, enabled: true,
};

const noop = () => {};

test('cartão mostra o switch Ativo', () => {
  render(
    <LinkEditorCard link={baseLink} groupOptions={[{ id: 'g1', label: 'Grupo' }]}
      isFirst isLast onMoveUp={noop} onMoveDown={noop}
      onChangeLocal={noop} onSaved={noop} onMoveGroup={noop} onDelete={noop} />
  );
  expect(screen.getByRole('switch', { name: /ativo/i })).toBeChecked();
});
```

Run: `cd frontend; npm test -- LinkEditorCard`
Expected: FAIL — não existe elemento com role `switch`.

- [ ] **Step 3: Implementar o switch no cartão**

Em `LinkEditorCard.tsx`, dentro de `link-editor-card__actions`, ANTES do bloco de excluir:

```tsx
          <button
            type="button"
            role="switch"
            aria-checked={link.enabled}
            aria-label={`Ativo: "${link.title}"`}
            className={`adm-switch ${link.enabled ? 'adm-switch--on' : ''}`}
            onClick={() => onChangeLocal({ enabled: !link.enabled })}
          >
            <span className="adm-switch__thumb" />
          </button>
```

E no contêiner raiz, refletir o estado:

```tsx
    <div className={`link-editor-card ${link.enabled ? '' : 'link-editor-card--off'}`}>
```

- [ ] **Step 4: Estilo do switch (uma vez só, reutilizável)**

Em `sections.css` (se `adm-switch` ainda não existir em `admin.css`):

```css
/* Switch liga/desliga — segue tokens do painel, tema do SO. */
.adm-switch {
  width: 40px; height: 22px; border-radius: 11px; border: 1px solid var(--adm-border, #c9c9c9);
  background: var(--adm-surface-2, #e5e5e5); padding: 2px; cursor: pointer;
  display: inline-flex; align-items: center; transition: background .15s ease;
}
.adm-switch__thumb {
  width: 16px; height: 16px; border-radius: 50%;
  background: var(--adm-surface, #fff); box-shadow: 0 1px 2px rgba(0,0,0,.25);
  transition: transform .15s ease;
}
.adm-switch--on { background: var(--adm-accent, #2f6b45); border-color: var(--adm-accent, #2f6b45); }
.adm-switch--on .adm-switch__thumb { transform: translateX(18px); }
.adm-switch:focus-visible { outline: 2px solid var(--adm-accent, #2f6b45); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .adm-switch, .adm-switch__thumb { transition: none; }
}
.link-editor-card--off .link-editor-card__main { opacity: .55; }
```

(Antes de criar, conferir em `src/styles/admin.css` os nomes reais dos tokens `--adm-*` e usar os existentes; os fallbacks acima são só rede de segurança.)

- [ ] **Step 5: Rodar teste + type check**

Run: `cd frontend; npm test -- LinkEditorCard; npm run build`
Expected: PASS e build verde.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/types/admin.ts frontend/src/components/admin/sections/LinkEditorCard.tsx frontend/src/components/admin/sections/sections.css frontend/src/components/admin/sections/LinkEditorCard.test.tsx
git commit -m "feat: switch ativo/inativo no cartão de link do painel"
```

---

### Task 3: Cliques inline no cartão do link (frontend puro)

**Files:**
- Modify: `frontend/src/components/admin/sections/LinksSection.tsx`
- Modify: `frontend/src/components/admin/sections/LinkEditorCard.tsx`
- Test: `frontend/src/components/admin/sections/LinkEditorCard.test.tsx`

**Interfaces:**
- Consumes: `GET /my/analytics?from&to` já existente (`api.getAnalytics` em `adminClient` — conferir o nome exato da função no arquivo; retorna `{ views: {date,count}[], clicks: {date,linkId,count}[] }`).
- Produces: prop opcional `clicks7d?: number` em `LinkEditorCardProps`, exibida como "N cliques · 7 dias".

- [ ] **Step 1: Teste que falha**

Adicionar ao `LinkEditorCard.test.tsx`:

```tsx
test('mostra contagem de cliques quando fornecida', () => {
  render(
    <LinkEditorCard link={baseLink} clicks7d={132} groupOptions={[{ id: 'g1', label: 'Grupo' }]}
      isFirst isLast onMoveUp={noop} onMoveDown={noop}
      onChangeLocal={noop} onSaved={noop} onMoveGroup={noop} onDelete={noop} />
  );
  expect(screen.getByText('132 cliques · 7 dias')).toBeInTheDocument();
});
```

Run: `npm test -- LinkEditorCard` → FAIL (prop inexistente).

- [ ] **Step 2: Prop e exibição no cartão**

Em `LinkEditorCardProps`, adicionar `clicks7d?: number;`. No JSX, logo abaixo do input de URL:

```tsx
          {typeof clicks7d === 'number' ? (
            <p className="adm-help link-editor-card__clicks">
              {clicks7d === 1 ? '1 clique' : `${clicks7d} cliques`} · 7 dias
            </p>
          ) : null}
```

- [ ] **Step 3: Agregar no `LinksSection`**

No `LinksSection.tsx` (ler o arquivo primeiro para os nomes exatos): em um `useEffect` de montagem, buscar analytics dos últimos 7 dias e somar por link:

```tsx
const [clicksByLink, setClicksByLink] = useState<Record<string, number>>({});

useEffect(() => {
  let alive = true;
  const to = new Date().toISOString().slice(0, 10);
  const from = new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10);
  api.getAnalytics(from, to)
    .then((data) => {
      if (!alive) return;
      const sums: Record<string, number> = {};
      for (const c of data.clicks) sums[c.linkId] = (sums[c.linkId] ?? 0) + c.count;
      setClicksByLink(sums);
    })
    .catch(() => { /* métricas são acessório: falha silenciosa, sem quebrar o editor */ });
  return () => { alive = false; };
}, []);
```

E passar `clicks7d={clicksByLink[link.id]}` onde `LinkEditorCard` é renderizado. Se `adminClient` não exportar `getAnalytics(from,to)`, reutilizar a função que `MetricsPage` usa (mesma assinatura) — não criar endpoint novo.

- [ ] **Step 4: Testes + build** — `npm test; npm run build` → verdes.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/admin/sections
git commit -m "feat: cliques dos ultimos 7 dias visiveis no cartao do link"
```

---

### Task 4: Compartilhar link individual (frontend puro)

**Files:**
- Modify: `frontend/src/components/admin/sections/LinkEditorCard.tsx`
- Test: `frontend/src/components/admin/sections/LinkEditorCard.test.tsx`

**Interfaces:**
- Consumes: `navigator.clipboard.writeText`; `navigator.share` quando existir.
- Produces: botão "Compartilhar" no cartão que copia a URL de destino do link e confirma com o texto "Copiado!" por 2s.

- [ ] **Step 1: Teste que falha**

```tsx
test('botão compartilhar copia a URL do link', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  render(
    <LinkEditorCard link={baseLink} groupOptions={[{ id: 'g1', label: 'Grupo' }]}
      isFirst isLast onMoveUp={noop} onMoveDown={noop}
      onChangeLocal={noop} onSaved={noop} onMoveGroup={noop} onDelete={noop} />
  );
  screen.getByRole('button', { name: /compartilhar "cardápio"/i }).click();
  expect(writeText).toHaveBeenCalledWith('https://x.com');
});
```

Run: `npm test -- LinkEditorCard` → FAIL.

- [ ] **Step 2: Implementar**

No cartão, estado + botão ao lado do switch (em `link-editor-card__actions`):

```tsx
const [shared, setShared] = useState(false);

async function share() {
  if (navigator.share) {
    try { await navigator.share({ title: link.title, url: link.url }); return; }
    catch { /* usuário cancelou — cai para copiar */ }
  }
  await navigator.clipboard.writeText(link.url);
  setShared(true);
  window.setTimeout(() => setShared(false), 2000);
}
```

```tsx
          <button
            type="button"
            className="adm-btn adm-btn--icon adm-btn--sm"
            aria-label={`Compartilhar "${link.title}"`}
            onClick={share}
          >
            {shared ? '✓' : '↗'}
          </button>
```

- [ ] **Step 3: Testes + build verdes; commit**

```bash
git add frontend/src/components/admin/sections
git commit -m "feat: compartilhar link individual no painel"
```

---

### Task 5: Bloco de texto — backend

**Files:**
- Create: `backend/src/main/resources/db/migration/V6__bloco_texto.sql`
- Modify: `backend/src/main/java/bio/ramo/api/link/Link.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkRequests.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/LinkService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicPageService.java` + `dto/PublicPageResponse.java` (LinkDto)
- Modify: `backend/src/main/java/bio/ramo/api/guardian/LinkGuardianService.java` (pular blocos de texto)
- Modify: `docs/api-painel.md`, `docs/api-contrato.md`
- Test: `backend/src/test/java/bio/ramo/api/link/TextBlockIntegrationTest.java`

**Interfaces:**
- Consumes: modelo `link` existente (um bloco de texto É um item de grupo — mesma ordenação/agenda/toggle de graça).
- Produces: `kind: "link" | "texto"` + `body: string|null` em `LinkResponse` e `PublicPageResponse.LinkDto`; `POST /my/links` aceita `kind` e `body`, com `url` opcional quando `kind=texto`.

**Decisão de modelagem:** bloco de texto é uma linha na tabela `link` com `kind='texto'`, `url NULL` e `body` (até 500). Ganha de graça posição, grupo, agenda e toggle; o Guardião ignora (`url IS NULL`). Alternativa de entidade separada foi rejeitada: duplicaria ordenação/reorder/preview.

- [ ] **Step 1: Teste de integração que falha**

```java
package bio.ramo.api.link;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TextBlockIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired PageRepository pages;
    @Autowired LinkGroupRepository groups;
    @Autowired LinkRepository links;

    @BeforeEach
    @Transactional
    void seed() {
        if (pages.existsBySlug("cafetexto")) return;
        User user = users.save(new User("dono@cafetexto.com", "x", "Café Texto"));
        Page page = new Page(user.getId(), "cafetexto", "Café Texto");
        page.setPublished(true);
        pages.save(page);
        LinkGroup group = groups.save(new LinkGroup(page, null, false, 0));

        Link texto = Link.textBlock(group, "Aviso", "Fechados de 12 a 20 de julho. Boas férias!", 0);
        links.save(texto);
    }

    @Test
    void paginaPublicaEntregaBlocoDeTexto() throws Exception {
        mvc.perform(get("/api/v1/public/pages/cafetexto"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].links[0].kind").value("texto"))
                .andExpect(jsonPath("$.groups[0].links[0].body").value("Fechados de 12 a 20 de julho. Boas férias!"))
                .andExpect(jsonPath("$.groups[0].links[0].url").doesNotExist());
    }
}
```

Run: `.\mvnw.cmd test -Dtest=TextBlockIntegrationTest` → erro de compilação (`Link.textBlock` não existe).

- [ ] **Step 2: Migration V6**

```sql
-- V6__bloco_texto.sql
-- Bloco de texto: item de grupo sem URL. kind distingue; body carrega o texto.
ALTER TABLE link ALTER COLUMN url DROP NOT NULL;
ALTER TABLE link ADD COLUMN kind VARCHAR(10) NOT NULL DEFAULT 'link';
ALTER TABLE link ADD COLUMN body VARCHAR(500);
```

- [ ] **Step 3: Entidade**

Em `Link.java`: `@Column(nullable = false)` da `url` vira `@Column(length = 2048)` (nullable). Adicionar:

```java
    @Column(nullable = false, length = 10)
    private String kind = "link";

    @Column(length = 500)
    private String body;
```

Acessores `getKind/setKind/getBody/setBody` e a factory usada no teste:

```java
    /** Bloco de texto: item de grupo sem URL — o Guardião o ignora. */
    public static Link textBlock(LinkGroup group, String title, String body, int position) {
        Link l = new Link(group, title, null, position);
        l.kind = "texto";
        l.body = body;
        return l;
    }
```

- [ ] **Step 4: DTOs**

`CreateLink`: `url` perde `@NotBlank` (a obrigatoriedade passa a ser condicional no service) e ganham-se dois componentes no fim:

```java
    public record CreateLink(
            @NotNull(message = "é obrigatório") UUID groupId,
            @NotBlank(message = "é obrigatório") @Size(max = 120, message = "é longo demais") String title,
            @SafeUrl String url,
            @Size(max = 16) String emoji,
            Boolean highlighted,
            Boolean highlightOnlyWhenOpen,
            @Size(max = 24) String badge,
            Instant publishAt,
            Instant expireAt,
            @SafeUrl @Size(max = 2048, message = "é longa demais") String imageUrl,
            @Pattern(regexp = "padrao|miniatura|post|destaque", message = "apresentação inválida") String appearance,
            @Pattern(regexp = "link|texto", message = "tipo inválido") String kind,
            @Size(max = 500, message = "é longo demais") String body
    ) {}
```

`UpdateLink`: adicionar `@Size(max = 500, message = "é longo demais") String body` (kind não muda depois de criado — YAGNI).
`LinkResponse`: adicionar `String kind, String body` no fim. `PublicPageResponse.LinkDto`: adicionar `String kind, String body` no fim.

- [ ] **Step 5: Service**

`LinkService.createLink` — no início, ramificar por tipo:

```java
        String kind = (req.kind() == null || req.kind().isBlank()) ? "link" : req.kind();
        if (kind.equals("texto")) {
            if (req.body() == null || req.body().isBlank()) {
                throw ApiException.badRequest("O texto do bloco é obrigatório.");
            }
        } else {
            if (req.url() == null || req.url().isBlank()) {
                throw ApiException.badRequest("A URL é obrigatória.");
            }
            validateUrl(req.url());
        }
```

Criação: `new Link(group, req.title().trim(), kind.equals("texto") ? null : req.url().trim(), position)`, depois `link.setKind(kind); if (req.body() != null) link.setBody(req.body().trim());`.
`updateLink`: `if (req.body() != null && link.getKind().equals("texto")) link.setBody(blankToNull(req.body()));` e proteger o ramo de URL com `if (req.url() != null && link.getKind().equals("link"))`.
`toLinkResponse` e `PublicPageService.toLinkDto`: repassar `l.getKind(), l.getBody()`.

- [ ] **Step 6: Guardião ignora blocos de texto**

Em `LinkGuardianService` (ler o arquivo; onde os links são carregados para checagem), filtrar `link.getUrl() != null` antes de checar. Comentário: `// Blocos de texto não têm URL — nada a verificar.`

- [ ] **Step 7: Testes**

Run: `.\mvnw.cmd test -Dtest=TextBlockIntegrationTest` → PASS. Depois `.\mvnw.cmd verify` completo (regressões de LinkSanitizationIntegrationTest etc.).

- [ ] **Step 8: Docs + commit**

Documentar `kind`/`body` nos dois docs de API (criação, resposta do painel, resposta pública).

```bash
git add backend docs/api-painel.md docs/api-contrato.md
git commit -m "feat: bloco de texto como item de grupo (backend)"
```

---

### Task 6: Bloco de texto — painel + página pública

**Files:**
- Modify: `frontend/src/types/admin.ts`, `frontend/src/types/page.ts` (tipos públicos)
- Modify: `frontend/src/components/admin/sections/LinksSection.tsx` (botão "+ Texto")
- Modify: `frontend/src/components/admin/sections/LinkEditorCard.tsx` (modo texto: esconde URL/imagem, mostra textarea)
- Modify: `frontend/src/components/PageRenderer/PageRenderer.tsx` (render do bloco)
- Modify: `frontend/src/components/PageRenderer/PageRenderer.css` (ou o CSS do card de link usado pelo renderer)
- Modify: `frontend/src/utils/adminPreviewMapper.ts` (repassar kind/body)
- Test: `frontend/src/components/PageRenderer/PageRenderer.test.tsx` (criar se não existir)

**Interfaces:**
- Consumes: `kind`/`body` dos DTOs (Task 5); `api.createLink` do `adminClient`.
- Produces: bloco de texto renderizado na página pública com tokens do tema do dono (classe `page-text-block`).

- [ ] **Step 1: Teste do renderer que falha**

```tsx
test('renderiza bloco de texto com o corpo', () => {
  const page = makePublicPageFixture({
    groups: [{ id: 'g1', title: null, collapsible: false, layout: 'lista',
      links: [{ id: 'l1', title: 'Aviso', url: null, emoji: null, highlighted: false,
        highlightOnlyWhenOpen: false, badge: null, imageUrl: null, appearance: null,
        kind: 'texto', body: 'Fechados para reforma.' }] }],
  });
  render(<PageRenderer page={page} />);
  expect(screen.getByText('Fechados para reforma.')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /aviso/i })).not.toBeInTheDocument();
});
```

(Usar a fixture/props reais do `PageRenderer` — ler o arquivo e ajustar `makePublicPageFixture` ao shape verdadeiro; se já houver testes do renderer, seguir o padrão deles.)

- [ ] **Step 2: Renderer**

No ponto onde cada link vira um cartão clicável, ramificar antes:

```tsx
if (link.kind === 'texto') {
  return (
    <div key={link.id} className="page-text-block">
      {link.title ? <h3 className="page-text-block__title">{link.emoji ? `${link.emoji} ` : ''}{link.title}</h3> : null}
      <p className="page-text-block__body">{link.body}</p>
    </div>
  );
}
```

CSS com tokens semânticos do tema do dono (o bloco herda o estilo escolhido pelo dono, não a marca Ramo):

```css
.page-text-block {
  background: var(--color-card, transparent);
  color: var(--color-card-text, inherit);
  border-radius: var(--radius-link, 12px);
  padding: 14px 18px;
  text-align: center;
}
.page-text-block__title { margin: 0 0 4px; font-size: 1rem; }
.page-text-block__body { margin: 0; font-size: .95rem; white-space: pre-line; }
```

(Conferir os nomes reais dos tokens em `src/styles/themes.css` e usar os existentes.)

- [ ] **Step 3: Painel**

`LinksSection.tsx`: ao lado do botão de adicionar link de cada grupo, botão secundário "+ Texto" chamando `api.createLink({ groupId, title: 'Aviso', kind: 'texto', body: 'Escreva seu recado…' })` (criação imediata, como as demais).
`LinkEditorCard.tsx`: quando `link.kind === 'texto'`, esconder input de URL, imagem/apresentação e o share; mostrar no lugar:

```tsx
<textarea
  className="adm-input"
  aria-label={`Texto do bloco "${link.title}"`}
  maxLength={500}
  rows={3}
  value={link.body ?? ''}
  onChange={(e) => onChangeLocal({ body: e.target.value })}
/>
```

Incluir `body` no `slice`/payload do autosave e `kind`/`body` nos tipos TS.

- [ ] **Step 4: Preview** — `adminPreviewMapper.ts` repassa `kind` e `body` sem filtrar.

- [ ] **Step 5: Testes + build verdes; commit**

```bash
git add frontend
git commit -m "feat: bloco de texto no painel, preview e pagina publica"
```

---

### Task 7: SEO da página — backend

**Files:**
- Create: `backend/src/main/resources/db/migration/V7__pagina_seo.sql`
- Modify: `backend/src/main/java/bio/ramo/api/page/Page.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java`, `dto/MyPageResponse.java`, `dto/PublicPageResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PageService.java`, `PublicPageService.java`
- Modify: `docs/api-painel.md`, `docs/api-contrato.md`
- Test: `backend/src/test/java/bio/ramo/api/page/PageSeoIntegrationTest.java`

**Interfaces:**
- Produces: `seoTitle` (≤70) e `seoDescription` (≤160) em `PATCH /my/page`, `MyPageResponse` e `PublicPageResponse`.
- Nota: `// PLAN-GATE: Pro` no ponto do `PageService` que aplica os campos.

- [ ] **Step 1: Teste que falha** — seed cria página publicada com `page.setSeoTitle("Café Jardim — cardápio e horários")`, e o teste espera `jsonPath("$.seoTitle")` na resposta pública. FAIL: método inexistente.

```java
@Test
void respostaPublicaTrazSeo() throws Exception {
    mvc.perform(get("/api/v1/public/pages/cafeseo"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.seoTitle").value("Café Jardim — cardápio e horários"));
}
```

- [ ] **Step 2: Migration V7**

```sql
-- V7__pagina_seo.sql
ALTER TABLE page ADD COLUMN seo_title VARCHAR(70);
ALTER TABLE page ADD COLUMN seo_description VARCHAR(160);
```

- [ ] **Step 3: Entidade + DTOs + services**

`Page.java`: campos `seoTitle`/`seoDescription` (colunas `seo_title`/`seo_description`) + acessores. `UpdatePageRequest`: componentes `@Size(max=70) String seoTitle`, `@Size(max=160) String seoDescription` (patch parcial: null = não mexe, blank = limpa, seguindo o padrão dos demais campos do request — conferir e imitar). `PageService`: aplicar com `blankToNull`, comentário `// PLAN-GATE: Pro (SEO custom)`. `MyPageResponse` e `PublicPageResponse`: expor os dois campos.

- [ ] **Step 4: Testes verdes** — `.\mvnw.cmd test -Dtest=PageSeoIntegrationTest`, depois `-Dtest=PageThemePatchIntegrationTest` (regressão do PATCH).

- [ ] **Step 5: Docs + commit**

```bash
git add backend docs
git commit -m "feat: titulo e descricao de SEO por pagina (backend)"
```

---

### Task 8: SEO — painel + título do documento na página pública

**Files:**
- Modify: `frontend/src/components/admin/sections/ProfileSection.tsx` (2 campos novos com contador)
- Modify: `frontend/src/pages/PublicPage.tsx` (ou onde o `/:slug` busca a página — localizar via `App.tsx`)
- Modify: `frontend/src/types/*` (espelhar DTOs)
- Test: teste do componente de perfil (padrão dos testes existentes da pasta)

**Interfaces:**
- Consumes: `seoTitle`/`seoDescription` (Task 7).
- Produces: na página pública, `document.title = seoTitle ?? \`${displayName} — Ramo\`` e `<meta name="description">` atualizada via efeito.

- [ ] **Step 1:** Campos no `ProfileSection` com `useAutosave` (mesmo padrão dos campos existentes), labels "Título nos buscadores" e "Descrição nos buscadores", `maxLength` 70/160 e contador `adm-help` (`{value.length}/70`).
- [ ] **Step 2:** Na página pública, efeito:

```tsx
useEffect(() => {
  if (!page) return;
  document.title = page.seoTitle?.trim() || `${page.displayName} — Ramo`;
  let meta = document.querySelector('meta[name="description"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'description');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', page.seoDescription?.trim() || page.bio || '');
}, [page]);
```

- [ ] **Step 3:** Registrar em `docs/proximos-passos.md`: "Meta tags para crawlers sem JS (WhatsApp/OG) exigem render server-side — followup." 
- [ ] **Step 4:** Testes + build verdes; commit `feat: campos de SEO no painel e titulo dinamico na pagina publica`.

---

### Task 9: Checklist de onboarding no painel (frontend puro)

**Files:**
- Create: `frontend/src/components/admin/SetupChecklist/SetupChecklist.tsx`
- Create: `frontend/src/components/admin/SetupChecklist/SetupChecklist.css`
- Create: `frontend/src/components/admin/SetupChecklist/SetupChecklist.test.tsx`
- Modify: `frontend/src/pages/admin/EditorPage.tsx` (renderizar acima das seções)

**Interfaces:**
- Consumes: estado da página já carregado no editor (`MyPageResponse` + grupos/links).
- Produces: componente `<SetupChecklist page={page} groups={groups} />`, dispensável (persistência em `localStorage`, chave `ramo.checklist.dismissed`).

**Passos (derivados, sem persistência no backend — YAGNI):**
1. Foto do perfil (`avatarUrl` preenchido)
2. Bio escrita (`bio` não vazia)
3. Pelo menos 3 links (soma dos links dos grupos)
4. Uma rede social conectada (`socials.length > 0`)
5. Um toque de estilo (`theme.namedTheme != null` OU qualquer campo de tema diferente do default `mata`)
6. Página publicada (`published`)

- [ ] **Step 1: Teste que falha**

```tsx
test('conta passos concluídos e mostra progresso', () => {
  render(<SetupChecklist page={pageFixture({ avatarUrl: 'https://x/a.png', bio: 'Oi', published: false })}
    groups={[{ links: [{}, {}, {}] }]} socials={[]} />);
  expect(screen.getByText(/3 de 6/i)).toBeInTheDocument();
});

test('dispensar esconde e persiste', () => {
  localStorage.clear();
  render(<SetupChecklist page={pageFixture({})} groups={[]} socials={[]} />);
  screen.getByRole('button', { name: /dispensar/i }).click();
  expect(localStorage.getItem('ramo.checklist.dismissed')).toBe('1');
});
```

- [ ] **Step 2: Implementar** — card `adm-*` com barra de progresso (`<progress>` estilizado ou div com width %), lista de passos com ✓/○, cada passo pendente é um link-âncora para a seção correspondente do editor (`href="#secao-perfil"` etc. — conferir os ids/âncoras reais das seções no `EditorPage`). Botão "Dispensar" (aria-label completo). Some quando 6/6 ou dispensado.
- [ ] **Step 3:** Integrar no `EditorPage` acima das seções. Testes + build verdes.
- [ ] **Step 4: Commit** — `feat: checklist de configuracao no painel`.

---

### Task 10: Verificação de fase e atualização do roadmap

- [ ] **Step 1:** `cd backend; .\mvnw.cmd verify` → BUILD SUCCESS.
- [ ] **Step 2:** `cd frontend; npm run lint; npm test; npm run build` → verdes.
- [ ] **Step 3:** Verificação manual com a skill `verify` do repo: subir backend (`.\mvnw.cmd spring-boot:run`) + frontend (`npm run dev`), logar com `demo@cafejardim.com.br` / `cafejardim123` e exercitar: desligar um link (some da pública), criar bloco de texto (aparece na pública e no preview), ver contagem de cliques, compartilhar link, preencher SEO (título da aba muda), completar checklist.
- [ ] **Step 4:** Atualizar `docs/proximos-passos.md`: marcar os 6 itens como feitos; adicionar followup de OG server-side.
- [ ] **Step 5: Commit** — `docs: fase 1 da analise competitiva concluida`.

---

## Self-review (executado na escrita)

- **Cobertura:** os 6 itens "baratos" da análise têm tarefa (toggle: 1–2; cliques: 3; share: 4; texto: 5–6; SEO: 7–8; checklist: 9). ✓
- **Placeholders:** tarefas de frontend que tocam arquivos não lidos na íntegra (`LinksSection`, `PageRenderer`, `ProfileSection`, `EditorPage`) começam com "ler o arquivo e localizar o ponto X" e trazem o código novo completo; nomes de tokens CSS têm fallback e instrução de conferir os reais. Aceitável por design — sinalizado ao executor.
- **Consistência de tipos:** `enabled`/`kind`/`body`/`seoTitle`/`seoDescription` usados com os mesmos nomes em entidade, DTOs, tipos TS e testes. ✓
