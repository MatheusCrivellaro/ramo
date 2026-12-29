# Fase 3 — Alterações Médias: Plano de Tarefas

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** implementar os 3 itens aprovados no portão de reavaliação de 2026-07-13: embeds sob demanda (YouTube e Google Maps), lock de link (código, fricção intencional) e captura de contatos (LGPD). Itens "Arquivar link" e "Cartão de visita digital" ADIADOS.

**Architecture:** backend Spring Boot (migrations V12–V14: `embed_enabled` e lock no `link`, tabela `contact` + `contact_capture_enabled` na `page`; endpoint público de unlock e de envio de contato, ambos com rate limit; endpoints do painel para listar/excluir/exportar contatos) + frontend React (EmbedFrame e LockedLinkCard no renderer público com tokens do tema do dono; card novo na ExtrasSection; página nova `/painel/contatos`).

**Tech Stack:** Java 21 · Spring Boot 3.5 · Flyway · H2/PostgreSQL · React 19 · Vite · TypeScript · Vitest + Testing Library.

**Branch:** `feat/fase-3-alteracoes-medias` (JÁ CRIADA a partir do main `5693900`, que inclui a Fase 2 mergeada — PR #7).

## Decisões do portão de reavaliação (2026-07-13, registradas)

1. **Arquivar link:** ADIADO — o toggle liga/desliga da Fase 1 cobre o caso de uso; o editor não está poluído na prática.
2. **Embeds (YouTube/Maps):** aprovado, **sob demanda** — thumbnail neutra com botão; o iframe só é injetado após o toque do visitante (`youtube-nocookie.com`; Maps embed sem API key). Detecção automática pela URL + opt-in do dono (coluna única `embed_enabled`). Grátis (é grátis no Linktree).
3. **Lock de link:** aprovado como recomendado — é **fricção intencional, NÃO segurança** (comunicar "proteção leve" no painel); a URL protegida NUNCA vai na resposta pública; `POST .../unlock` devolve a URL; código como SHA-256 com salt (id da página). `// PLAN-GATE: Pro`.
4. **Captura de contatos:** aprovado — nome + dois campos opcionais (WhatsApp e e-mail), pelo menos um obrigatório. Premissas fixas: finalidade declarada, checkbox NÃO pré-marcado, timestamp do consentimento, exclusão a pedido, honeypot (sem CAPTCHA), IP não armazenado, rate limit. `// PLAN-GATE: Pro (até 2.000) / Negócios (ilimitado)`.
5. **Cartão de visita digital:** ADIADO por completo (nem o MVP) — o vCard da Fase 2 cobre o caso de uso.

Decisões de detalhe tomadas ao planejar (derivadas do código):

- **Embed** só se aplica a `kind='link'` e só renderiza no layout `lista`; numa grade a célula ignora o embed (célula normal). Nenhuma rede para YouTube/Google antes do toque — a thumbnail é um placeholder neutro com tokens do tema (nada de `i.ytimg.com`).
- **Lock** só se aplica a `kind='link'`. Link bloqueado tem prioridade sobre embed no renderer (a URL não vem no payload, então nem há o que detectar). Em grade, a célula bloqueada fica não-clicável com cadeado (sem form — o form só existe no layout lista).
- **Unlock**: código errado → 403 `"Código não confere."`; rate limit próprio de **5/min por IP** (aceite do plano de escopo: "5 erros seguidos → rate limit"). Comparação de hash em tempo constante (`MessageDigest.isEqual`).
- **Autoplay pós-gesto**: ao tocar no placeholder do YouTube, o iframe entra com `autoplay=1` (o gesto já aconteceu — senão o visitante clica duas vezes), EXCETO com `prefers-reduced-motion` (aceite: sem autoplay). Maps nunca tem autoplay.
- **Hash do lock**: SHA-256 de `pageId + ":" + código` (salt = id da página), hex minúsculo, coluna `varchar(64)`. Não é BCrypt de propósito: não é credencial de usuário.
- **Contatos**: dedupe por page+email / page+telefone no service (H2 não suporta índice único parcial); duplicado e honeypot respondem 202 idêntico (não enumerável). `consent_text` canônico é gerado NO SERVIDOR. Telefone normalizado para dígitos (10–13). CSV com separador `;` + BOM UTF-8 (Excel BR), data `dd/MM/yyyy HH:mm` no fuso da página.
- **Config da captura** = coluna boolean simples `contact_capture_enabled` na `page` (campo único não justifica embeddable).
- **Preview do painel**: link bloqueado abre direto no preview (o dono conhece o próprio código — mesmo espírito do mapper que não filtra agenda); captura de contatos mostra o estado de sucesso localmente, sem rede.
- **IPs de teste livres a partir de `10.77.0.10`** (`.1–.9` e `10.78.0.1` já usados). Reservas deste plano: `10.77.0.10` embed, `.11` lock, `.12` rate-limit do unlock, `.13` auth dos testes de contato, `.14` rate-limit de contatos, `.15` contatos-painel; `10.79.0.1–.7` = um IP por teste de envio de contato (o rate limit do envio é 5/min por IP — um IP único estouraria dentro da própria suíte).

## Global Constraints

- Todo texto de UI, erros de API e docs em **pt-BR**; erros RFC 9457 Problem Details (via `ApiException` / handler global).
- Commits com prefixo convencional em pt-BR; **commits sempre com pathspec** (`git add <arquivos>` explícitos, nunca `git add -A`).
- **NÃO fazer push durante as tarefas** — push + PR só no fechamento (Task 13), com aprovação do dono.
- Docs são fonte de verdade: toda mudança de endpoint atualiza `docs/api-contrato.md` (público) e/ou `docs/api-painel.md` (painel) NA MESMA TAREFA.
- Schema só via migration Flyway nova (a partir de **V12**), sintaxe PostgreSQL compatível com H2 `MODE=PostgreSQL`; **um ALTER por statement**; `day` é palavra reservada — nunca usar como coluna; `timestamp` (sem time zone), como nas migrations existentes.
- Segurança: sanitização de URL em dupla camada; 404 idênticos para recurso alheio/inexistente; nada de dados pessoais em analytics; IP nunca armazenado; não enfraquecer SSRF guard/rate limits.
- Backend: testes `@SpringBootTest + @AutoConfigureMockMvc + @ActiveProfiles("test")` com `@TestInstance(PER_CLASS)` + `@BeforeAll` + IP dedicado via `request.setRemoteAddr(...)` (padrão de `PauseModeIntegrationTest`). Rodar `.\mvnw.cmd verify` em `backend/`.
- Frontend: `npm test` (vitest; testes de componente com pragma `// @vitest-environment jsdom` por arquivo + `afterEach(cleanup)`; sem `globals`) e `npm run build` (type check) em `frontend/`.
- Um renderer só: página pública é SEMPRE `src/components/PageRenderer/`; preview passa por `adminPreviewMapper.ts`.
- Página pública: blocos novos consomem tokens semânticos do tema do dono (`--color-bg-elevated`, `--color-border`, `--radius-link`, `--card-text` com fallback `--color-text`, `--color-accent`, `--color-accent-contrast`) — padrão do `PixButton`/`page-text-block`. Painel: classes `adm-*`, confirmação inline em duas etapas, todo campo com nome acessível. `prefers-reduced-motion` respeitado (nenhuma animação nova neste plano).
- **`mockCafeJardim.ts` é INTOCÁVEL**. Todos os campos novos de tipos públicos são OPCIONAIS (`?:`) para os mocks continuarem compilando.
- Records Java: adicionar componentes SEMPRE no FIM do record e atualizar TODOS os sites de construção (listados em cada tarefa).
- Recursos pagos nascem livres com comentário `// PLAN-GATE: ...` no ponto de entrada.

## Mapa de arquivos (visão geral)

Backend (`backend/src/main/java/bio/ramo/api/`):
- Create: `link/LockCodes.java`, `contact/Contact.java`, `contact/ContactRepository.java`, `contact/ContactService.java`, `contact/PublicContactController.java`, `contact/MyContactController.java`, `contact/dto/ContactDtos.java`
- Create migrations: `db/migration/V12__embed_de_link.sql`, `V13__lock_de_link.sql`, `V14__captura_contatos.sql`
- Modify: `link/Link.java`, `link/LinkService.java`, `link/dto/LinkRequests.java`, `link/dto/LinkResponse.java`, `page/Page.java`, `page/PageService.java`, `page/PublicPageService.java`, `page/PublicController.java`, `page/dto/UpdatePageRequest.java`, `page/dto/MyPageResponse.java`, `page/dto/PublicPageResponse.java`, `security/RateLimitService.java`, `security/RateLimitFilter.java`, `config/DevDataSeeder.java`

Frontend (`frontend/src/`):
- Create: `utils/embed.ts`, `components/EmbedFrame/`, `components/LockedLinkCard/`, `components/ContactCapture/`, `pages/admin/ContactsPage.tsx` + `.css` + teste
- Modify: `types/page.ts`, `types/admin.ts`, `api/client.ts`, `api/adminClient.ts`, `components/LinkCard/LinkCard.tsx` + `.css`, `components/GradeLinks/GradeLinks.tsx` + `.css`, `components/LinkGroup/LinkGroup.tsx`, `components/LinksColumn/LinksColumn.tsx`, `components/PageRenderer/PageRenderer.tsx`, `pages/PublicPage.tsx`, `components/admin/sections/LinkEditorCard.tsx`, `components/admin/sections/ExtrasSection.tsx`, `components/admin/sections/sections.css`, `pages/admin/EditorPage.tsx`, `utils/adminPreviewMapper.ts`, `App.tsx`, `components/admin/AppShell/AppShell.tsx`

Docs: `docs/api-contrato.md`, `docs/api-painel.md`, `docs/proximos-passos.md`.

**Ordem de execução = ordem das tarefas (1→13).** Dependências: T2–T4 dependem de T1; T6–T7 de T5; T9 de T8; T10–T12 de T8/T9; T13 de todas.

---

### Task 1: Backend — embed de link (V12, opt-in `embed_enabled`)

**Files:**
- Create: `backend/src/main/resources/db/migration/V12__embed_de_link.sql`
- Modify: `backend/src/main/java/bio/ramo/api/link/Link.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkRequests.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/LinkService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicPageService.java`
- Modify: `docs/api-contrato.md`, `docs/api-painel.md`
- Test: `backend/src/test/java/bio/ramo/api/link/EmbedLinkIntegrationTest.java`

**Interfaces:**
- Consumes: entidade `Link`, `LinkService.createLink/updateLink`, DTOs existentes.
- Produces: `Link.isEmbedEnabled()/setEmbedEnabled(boolean)`; `LinkResponse` ganha `boolean embedEnabled` (último componente); `PublicPageResponse.LinkDto` ganha `boolean embedEnabled` (último componente — a T5 adiciona `locked`/`lockHint` DEPOIS dele); `CreateLink`/`UpdateLink` ganham `Boolean embedEnabled` (último componente). As T3/T4 consomem o campo `embedEnabled` nos JSONs público e do painel.

- [ ] **Step 1: Escrever o teste que falha**

`backend/src/test/java/bio/ramo/api/link/EmbedLinkIntegrationTest.java`:

```java
package bio.ramo.api.link;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

// Embed sob demanda: opt-in do dono por link (embed_enabled). IP dedicado 10.77.0.10.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class EmbedLinkIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;
    private String groupId;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.10"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "embedtester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"embedtester","displayName":"Embed"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"published\":true}"));
        var group = mvc.perform(post("/api/v1/my/groups").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andReturn();
        groupId = mapper.readTree(group.getResponse().getContentAsString()).get("id").asText();
    }

    private String createLink(String json) throws Exception {
        var res = mvc.perform(post("/api/v1/my/links").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isCreated())
                .andReturn();
        return mapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }

    @Test
    void createComEmbedEnabledEcoaNoPainelENaPublica() throws Exception {
        createLink("""
                {"groupId":"%s","title":"Clipe novo","url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ","embedEnabled":true}"""
                .formatted(groupId));
        mvc.perform(get("/api/v1/public/pages/embedtester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].links[?(@.title=='Clipe novo')].embedEnabled").value(true));
    }

    @Test
    void patchLigaEDesligaOEmbed() throws Exception {
        String id = createLink("""
                {"groupId":"%s","title":"Mapa","url":"https://www.google.com/maps?q=Curitiba"}"""
                .formatted(groupId));
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"embedEnabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.embedEnabled").value(true));
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"embedEnabled\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.embedEnabled").value(false));
    }

    @Test
    void embedNaoSeAplicaABlocoDeTexto() throws Exception {
        String id = createLink("""
                {"groupId":"%s","title":"Aviso","kind":"texto","body":"Só um aviso.","embedEnabled":true}"""
                .formatted(groupId));
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"embedEnabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.embedEnabled").value(false));
    }
}
```

- [ ] **Step 2: Rodar o teste para vê-lo falhar**

Run: `cd backend; .\mvnw.cmd test -Dtest=EmbedLinkIntegrationTest`
Expected: FAIL (compilação: `embedEnabled` não existe nos DTOs).

- [ ] **Step 3: Migration V12**

`backend/src/main/resources/db/migration/V12__embed_de_link.sql`:

```sql
-- Embed sob demanda (YouTube/Maps): opt-in do dono por link.
alter table link add column embed_enabled boolean not null default false;
```

- [ ] **Step 4: Entidade e DTOs**

Em `Link.java`, depois do campo `priceCents`, adicionar:

```java
    /** Embed sob demanda (YouTube/Maps): opt-in do dono. Só kind='link'. */
    @Column(name = "embed_enabled", nullable = false)
    private boolean embedEnabled = false;
```

E junto dos getters/setters (depois de `setPriceCents`):

```java
    public boolean isEmbedEnabled() { return embedEnabled; }
    public void setEmbedEnabled(boolean embedEnabled) { this.embedEnabled = embedEnabled; }
```

Em `LinkRequests.java`, adicionar `Boolean embedEnabled` como ÚLTIMO componente de `CreateLink` e de `UpdateLink` (depois de `priceCents`, sem anotação).

Em `LinkResponse.java`, adicionar `boolean embedEnabled` como ÚLTIMO componente (depois de `priceCents`).

Em `PublicPageResponse.java`, adicionar `boolean embedEnabled` como ÚLTIMO componente de `LinkDto` (depois de `priceCents`).

- [ ] **Step 5: Service e mapeamentos**

Em `LinkService.createLink`, depois de `if (req.appearance() != null) link.setAppearance(req.appearance());`:

```java
        if (kind.equals("link")) {
            link.setEmbedEnabled(Boolean.TRUE.equals(req.embedEnabled()));
        }
```

Em `LinkService.updateLink`, depois do bloco de `req.appearance()`:

```java
        if (req.embedEnabled() != null && link.getKind().equals("link")) {
            link.setEmbedEnabled(req.embedEnabled());
        }
```

Em `LinkService.toLinkResponse`, adicionar `l.isEmbedEnabled()` como último argumento.

Em `PublicPageService.toLinkDto`, adicionar `l.isEmbedEnabled()` como último argumento.

- [ ] **Step 6: Rodar o teste e o verify completo**

Run: `cd backend; .\mvnw.cmd test -Dtest=EmbedLinkIntegrationTest` → PASS
Run: `cd backend; .\mvnw.cmd verify` → BUILD SUCCESS (nenhum teste existente quebra — o componente novo é o último dos records e todos os sites de construção foram atualizados).

- [ ] **Step 7: Docs**

Em `docs/api-contrato.md`, no objeto de link do exemplo de `GET /api/v1/public/pages/{slug}` (e na descrição dos campos, se houver), adicionar:

```
"embedEnabled": false   // true = o dono optou por mostrar este link como player (YouTube) ou mapa (Maps) embutido; o frontend detecta o provedor pela URL e SÓ carrega o iframe após o toque do visitante (youtube-nocookie.com / google.com/maps?output=embed)
```

Em `docs/api-painel.md`, na seção `### LinkResponse`, adicionar o campo `embedEnabled: boolean`; nas seções `POST /my/links` e `PATCH /my/links/{id}`, documentar o campo opcional `embedEnabled` (só tem efeito quando `kind='link'`).

- [ ] **Step 8: Commit**

```bash
git add backend/src/main/resources/db/migration/V12__embed_de_link.sql backend/src/main/java/bio/ramo/api/link/Link.java backend/src/main/java/bio/ramo/api/link/dto/LinkRequests.java backend/src/main/java/bio/ramo/api/link/dto/LinkResponse.java backend/src/main/java/bio/ramo/api/link/LinkService.java backend/src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java backend/src/main/java/bio/ramo/api/page/PublicPageService.java backend/src/test/java/bio/ramo/api/link/EmbedLinkIntegrationTest.java docs/api-contrato.md docs/api-painel.md
git commit -m "feat: opt-in de embed por link no backend (V12)"
```

---

### Task 2: Frontend — detecção de embed + EmbedFrame (carrega só após o toque)

**Files:**
- Create: `frontend/src/utils/embed.ts`
- Create: `frontend/src/utils/embed.test.ts`
- Create: `frontend/src/components/EmbedFrame/EmbedFrame.tsx`
- Create: `frontend/src/components/EmbedFrame/EmbedFrame.css`
- Create: `frontend/src/components/EmbedFrame/EmbedFrame.test.tsx`

**Interfaces:**
- Consumes: nada (módulos novos).
- Produces: `detectEmbed(url: string | null | undefined): EmbedInfo | null` com `type EmbedInfo = { type: 'youtube' | 'mapa'; src: string }`; componente `EmbedFrame({ embed, title, onActivate })`. A T3 usa ambos no `LinkCard`.

- [ ] **Step 1: Escrever os testes que falham**

`frontend/src/utils/embed.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { detectEmbed } from './embed';

describe('detectEmbed', () => {
  it('detecta youtube.com/watch', () => {
    expect(detectEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({
      type: 'youtube',
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    });
  });

  it('detecta youtu.be, shorts e live', () => {
    expect(detectEmbed('https://youtu.be/dQw4w9WgXcQ')?.type).toBe('youtube');
    expect(detectEmbed('https://www.youtube.com/shorts/dQw4w9WgXcQ')?.type).toBe('youtube');
    expect(detectEmbed('https://www.youtube.com/live/dQw4w9WgXcQ')?.type).toBe('youtube');
  });

  it('rejeita id de vídeo fora do formato (11 chars)', () => {
    expect(detectEmbed('https://www.youtube.com/watch?v=abc')).toBeNull();
    expect(detectEmbed('https://www.youtube.com/watch')).toBeNull();
  });

  it('detecta google maps por ?q= e por /place/', () => {
    expect(detectEmbed('https://www.google.com/maps?q=Caf%C3%A9+Jardim+Curitiba')).toEqual({
      type: 'mapa',
      src: 'https://www.google.com/maps?q=Caf%C3%A9%20Jardim%20Curitiba&output=embed',
    });
    expect(detectEmbed('https://www.google.com/maps/place/Café+Jardim/@-25.4,-49.2,17z')?.type).toBe('mapa');
    expect(detectEmbed('https://maps.google.com/maps?q=Curitiba')?.type).toBe('mapa');
  });

  it('devolve null para o resto (inclui encurtador do Maps, sem query extraível)', () => {
    expect(detectEmbed('https://maps.app.goo.gl/xyz123')).toBeNull();
    expect(detectEmbed('https://exemplo.com.br')).toBeNull();
    expect(detectEmbed('não é url')).toBeNull();
    expect(detectEmbed(null)).toBeNull();
    expect(detectEmbed(undefined)).toBeNull();
  });
});
```

`frontend/src/components/EmbedFrame/EmbedFrame.test.tsx`:

```tsx
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EmbedFrame } from './EmbedFrame';

afterEach(cleanup);

const YT = { type: 'youtube' as const, src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ' };

describe('EmbedFrame', () => {
  it('não renderiza iframe antes do toque (nada de rede para o provedor)', () => {
    const { container } = render(<EmbedFrame embed={YT} title="Clipe novo" />);
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('button', { name: /carregar o vídeo/i })).toBeTruthy();
  });

  it('injeta o iframe após o clique (autoplay pós-gesto) e chama onActivate', () => {
    const onActivate = vi.fn();
    const { container } = render(<EmbedFrame embed={YT} title="Clipe novo" onActivate={onActivate} />);
    fireEvent.click(screen.getByRole('button', { name: /carregar o vídeo/i }));
    const iframe = container.querySelector('iframe');
    // o gesto já aconteceu — o vídeo toca inline sem segundo clique
    expect(iframe?.getAttribute('src')).toBe(`${YT.src}?autoplay=1`);
    expect(iframe?.getAttribute('title')).toBe('Clipe novo');
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it('com prefers-reduced-motion não põe autoplay', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
    const { container } = render(<EmbedFrame embed={YT} title="Clipe novo" />);
    fireEvent.click(screen.getByRole('button', { name: /carregar o vídeo/i }));
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(YT.src);
    vi.unstubAllGlobals();
  });

  it('mapa nunca tem autoplay', () => {
    const MAPA = { type: 'mapa' as const, src: 'https://www.google.com/maps?q=x&output=embed' };
    const { container } = render(<EmbedFrame embed={MAPA} title="Mapa" />);
    fireEvent.click(screen.getByRole('button', { name: /carregar o mapa/i }));
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(MAPA.src);
  });

  it('mapa usa rótulo próprio', () => {
    render(<EmbedFrame embed={{ type: 'mapa', src: 'https://www.google.com/maps?q=x&output=embed' }} title="Mapa" />);
    expect(screen.getByRole('button', { name: /carregar o mapa/i })).toBeTruthy();
  });
});
```

- [ ] **Step 2: Rodar para ver falhar**

Run: `cd frontend; npm test`
Expected: FAIL (módulos não existem).

- [ ] **Step 3: Implementar `utils/embed.ts`**

```ts
// Detecção de embed sob demanda (YouTube / Google Maps) a partir da URL do link.
// Privacidade por padrão: o iframe só é montado após o toque do visitante
// (EmbedFrame), e o YouTube entra via youtube-nocookie.com.

export interface EmbedInfo {
  type: 'youtube' | 'mapa';
  src: string;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export function detectEmbed(url: string | null | undefined): EmbedInfo | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www|m)\./, '');

  if (host === 'youtube.com') {
    let id: string | null = null;
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    const path = u.pathname.match(/^\/(shorts|live|embed)\/([^/]+)/);
    if (path) id = path[2];
    return id && YOUTUBE_ID.test(id)
      ? { type: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}` }
      : null;
  }
  if (host === 'youtu.be') {
    const id = u.pathname.slice(1);
    return YOUTUBE_ID.test(id)
      ? { type: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}` }
      : null;
  }

  if ((host === 'google.com' || host === 'maps.google.com') && u.pathname.startsWith('/maps')) {
    const q = u.searchParams.get('q') ?? u.searchParams.get('query');
    let query = q;
    if (!query) {
      const place = u.pathname.match(/\/maps\/place\/([^/]+)/);
      if (place) query = decodeURIComponent(place[1]).replace(/\+/g, ' ');
    }
    return query
      ? { type: 'mapa', src: `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed` }
      : null;
  }

  return null;
}
```

- [ ] **Step 4: Implementar `EmbedFrame`**

`frontend/src/components/EmbedFrame/EmbedFrame.tsx`:

```tsx
import { useState } from 'react';
import type { EmbedInfo } from '../../utils/embed';
import './EmbedFrame.css';

interface EmbedFrameProps {
  embed: EmbedInfo;
  title: string;
  /** Chamado no toque que carrega o conteúdo (conta como clique no analytics). */
  onActivate?: () => void;
}

/**
 * Contêiner de embed sob demanda: um placeholder neutro (tokens do tema do
 * dono, zero rede) que só injeta o iframe do YouTube/Maps após o toque —
 * nenhum tracker de terceiro carrega sem gesto do visitante (LGPD).
 */
export function EmbedFrame({ embed, title, onActivate }: EmbedFrameProps) {
  // null = placeholder; string = iframe montado com esta src.
  const [activeSrc, setActiveSrc] = useState<string | null>(null);

  if (activeSrc) {
    return (
      <div className="embed-frame embed-frame--active">
        <iframe
          className="embed-frame__iframe"
          src={activeSrc}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }

  const isVideo = embed.type === 'youtube';

  function activate() {
    // Autoplay pós-gesto: o toque no placeholder JÁ é o gesto — sem isso o
    // visitante clicaria duas vezes. Reduced motion desliga o autoplay.
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    setActiveSrc(isVideo && !reduced ? `${embed.src}?autoplay=1` : embed.src);
    onActivate?.();
  }

  return (
    <button
      type="button"
      className="embed-frame embed-frame--placeholder"
      onClick={activate}
    >
      <span className="embed-frame__icone" aria-hidden="true">
        {isVideo ? (
          <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
            <circle cx="22" cy="22" r="21" stroke="currentColor" strokeWidth="2" />
            <path d="M18 15.5v13l11-6.5-11-6.5Z" fill="currentColor" />
          </svg>
        ) : (
          <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
            <path d="M22 5c-6.6 0-12 5.2-12 11.7C10 25.5 22 39 22 39s12-13.5 12-22.3C34 10.2 28.6 5 22 5Z" stroke="currentColor" strokeWidth="2" />
            <circle cx="22" cy="17" r="4" fill="currentColor" />
          </svg>
        )}
      </span>
      <span className="embed-frame__label">
        {isVideo ? 'Toque para carregar o vídeo' : 'Toque para carregar o mapa'}
      </span>
      <span className="embed-frame__origem">
        {isVideo ? 'Conteúdo do YouTube' : 'Conteúdo do Google Maps'}
      </span>
    </button>
  );
}
```

`frontend/src/components/EmbedFrame/EmbedFrame.css`:

```css
.embed-frame {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: var(--radius-link);
  overflow: hidden;
}

.embed-frame--placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  color: var(--card-text, var(--color-text));
  cursor: pointer;
  font: inherit;
  transition: border-color 160ms ease;
}

.embed-frame--placeholder:hover,
.embed-frame--placeholder:focus-visible {
  border-color: var(--color-accent);
}

.embed-frame__icone {
  color: var(--color-accent);
  display: inline-flex;
}

.embed-frame__label {
  font-weight: 600;
}

.embed-frame__origem {
  font-size: 0.8rem;
  opacity: 0.7;
}

.embed-frame__iframe {
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
}
```

- [ ] **Step 5: Rodar os testes**

Run: `cd frontend; npm test` → PASS. Run: `npm run build` → OK. Run: `npm run lint` → OK.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/utils/embed.ts frontend/src/utils/embed.test.ts frontend/src/components/EmbedFrame/EmbedFrame.tsx frontend/src/components/EmbedFrame/EmbedFrame.css frontend/src/components/EmbedFrame/EmbedFrame.test.tsx
git commit -m "feat: detecção de embed (YouTube/Maps) e EmbedFrame sob demanda"
```

---

### Task 3: Página pública — LinkCard renderiza o embed (layout lista)

**Files:**
- Modify: `frontend/src/types/page.ts`
- Modify: `frontend/src/components/LinkCard/LinkCard.tsx`
- Modify: `frontend/src/components/LinkCard/LinkCard.css`
- Modify: `frontend/src/utils/adminPreviewMapper.ts`
- Test: `frontend/src/components/PageRenderer/PageRenderer.test.tsx` (casos novos)

**Interfaces:**
- Consumes: `detectEmbed` e `EmbedFrame` (T2); campo `embedEnabled` do payload público (T1).
- Produces: `LinkItem.embedEnabled?: boolean` (opcional — mocks intactos); cartão de embed na página pública. A T4 mapeia o campo no painel.

- [ ] **Step 1: Testes que falham (casos novos no PageRenderer.test.tsx)**

Adicionar ao arquivo existente `frontend/src/components/PageRenderer/PageRenderer.test.tsx` (seguir os helpers/fixtures já presentes no arquivo para montar um `PublicPageData` mínimo; criar um grupo layout `lista` com um link `embedEnabled: true` e URL do YouTube):

```tsx
  it('link com embedEnabled vira placeholder de embed — sem iframe antes do toque', () => {
    const data = baseData({
      groups: [{
        id: 'g1', title: null, collapsible: false, layout: 'lista',
        links: [{
          id: 'l1', title: 'Clipe novo', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          highlighted: false, highlightOnlyWhenOpen: false, kind: 'link', embedEnabled: true,
        }],
      }],
    });
    const { container } = render(<PageRenderer data={data} />);
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('button', { name: /carregar o vídeo/i })).toBeTruthy();
    // o título continua visível no cartão
    expect(screen.getByText('Clipe novo')).toBeTruthy();
  });

  it('embedEnabled com URL não reconhecida degrada para cartão normal', () => {
    const data = baseData({
      groups: [{
        id: 'g1', title: null, collapsible: false, layout: 'lista',
        links: [{
          id: 'l1', title: 'Meu site', url: 'https://exemplo.com.br',
          highlighted: false, highlightOnlyWhenOpen: false, kind: 'link', embedEnabled: true,
        }],
      }],
    });
    render(<PageRenderer data={data} />);
    const anchor = screen.getByRole('link', { name: /meu site/i });
    expect(anchor.getAttribute('href')).toBe('https://exemplo.com.br');
  });
```

> Se `PageRenderer.test.tsx` não tiver um helper `baseData`, seguir o padrão de construção de dados que o arquivo já usa (não criar um segundo arquivo de teste do renderer).

- [ ] **Step 2: Rodar para ver falhar**

Run: `cd frontend; npm test` → FAIL (embed não renderizado / tipo não existe).

- [ ] **Step 3: Tipo público**

Em `frontend/src/types/page.ts`, na interface `LinkItem`, depois de `priceCents`:

```ts
  /** Embed sob demanda: o dono optou por mostrar este link como player/mapa. Só kind==='link'. */
  embedEnabled?: boolean;
```

- [ ] **Step 4: LinkCard**

Em `frontend/src/components/LinkCard/LinkCard.tsx`:

Imports novos:

```tsx
import { detectEmbed } from '../../utils/embed';
import { EmbedFrame } from '../EmbedFrame/EmbedFrame';
```

Depois do bloco `if (link.kind === 'produto') { ... }` (antes do `if (apresentacao === 'post')`), adicionar:

```tsx
  // Embed sob demanda: cartão vira player/mapa que só carrega após o toque.
  // URL não reconhecida degrada para o cartão normal (o toggle fica sem efeito).
  if (link.embedEnabled) {
    const embed = detectEmbed(link.url);
    if (embed) {
      return (
        <div ref={ref} className="link-card-slot" style={style}>
          <div className="link-card-embed">
            <div className="link-card-embed__head">
              <h3 className="link-card-embed__title">
                {link.emoji ? `${link.emoji} ` : ''}
                {link.title}
              </h3>
              <a
                className="link-card-embed__abrir"
                href={link.url ?? ''}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onOpen(link)}
              >
                Abrir ↗
              </a>
            </div>
            <EmbedFrame embed={embed} title={link.title} onActivate={() => onOpen(link)} />
          </div>
        </div>
      );
    }
  }
```

Em `frontend/src/components/LinkCard/LinkCard.css`, adicionar ao final:

```css
/* ---- Embed sob demanda ---- */
.link-card-embed {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.link-card-embed__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
}

.link-card-embed__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text);
}

.link-card-embed__abrir {
  font-size: 0.85rem;
  color: var(--color-accent);
  text-decoration: none;
  white-space: nowrap;
}

.link-card-embed__abrir:hover,
.link-card-embed__abrir:focus-visible {
  text-decoration: underline;
}
```

- [ ] **Step 5: Preview do painel**

Em `frontend/src/utils/adminPreviewMapper.ts`, no map de links, depois de `priceCents: l.priceCents,`:

```ts
          embedEnabled: l.embedEnabled,
```

(O campo `embedEnabled` do tipo `LinkResponse` do painel é adicionado na T4 — se a T4 ainda não rodou, usar `(l as { embedEnabled?: boolean }).embedEnabled` NÃO é aceitável; nesse caso, mover esta linha para a T4. Preferência: executar T4 logo depois e fazer o mapper lá se o type-check reclamar aqui.)

- [ ] **Step 6: Rodar tudo**

Run: `cd frontend; npm test` → PASS. `npm run build` → OK. `npm run lint` → OK.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/types/page.ts frontend/src/components/LinkCard/LinkCard.tsx frontend/src/components/LinkCard/LinkCard.css frontend/src/components/PageRenderer/PageRenderer.test.tsx frontend/src/utils/adminPreviewMapper.ts
git commit -m "feat: player/mapa embutido sob demanda na pagina publica"
```

---

### Task 4: Painel — toggle "Mostrar como player/mapa" no editor de link

**Files:**
- Modify: `frontend/src/types/admin.ts`
- Modify: `frontend/src/components/admin/sections/LinkEditorCard.tsx`
- Test: `frontend/src/components/admin/sections/LinkEditorCard.test.tsx` (casos novos)

**Interfaces:**
- Consumes: campo `embedEnabled` da API do painel (T1); `detectEmbed` (T2).
- Produces: toggle de embed no editor com autosave; tipos `LinkResponse.embedEnabled: boolean`, `CreateLinkRequest.embedEnabled?: boolean`, `UpdateLinkRequest.embedEnabled?: boolean`.

- [ ] **Step 1: Testes que falham**

Adicionar em `frontend/src/components/admin/sections/LinkEditorCard.test.tsx` (seguir o padrão de props/fixtures do arquivo — há um helper que monta um `LinkResponse` completo; incluir `embedEnabled: false` no fixture base):

```tsx
  it('mostra o toggle de embed quando a URL é do YouTube', () => {
    const onChangeLocal = vi.fn();
    renderCard({ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', embedEnabled: false }, { onChangeLocal });
    const toggle = screen.getByRole('checkbox', { name: /mostrar como player/i });
    fireEvent.click(toggle);
    expect(onChangeLocal).toHaveBeenCalledWith({ embedEnabled: true });
  });

  it('não mostra o toggle de embed para URL comum', () => {
    renderCard({ url: 'https://exemplo.com.br' });
    expect(screen.queryByRole('checkbox', { name: /mostrar como (player|mapa)/i })).toBeNull();
  });
```

> `renderCard` = helper existente do arquivo (ou criar seguindo o padrão dos testes já presentes, com todas as props obrigatórias e overrides).

- [ ] **Step 2: Rodar para ver falhar**

Run: `cd frontend; npm test` → FAIL.

- [ ] **Step 3: Tipos do painel**

Em `frontend/src/types/admin.ts`:
- `LinkResponse`: depois de `priceCents`, adicionar `` `/** Embed sob demanda (player/mapa). Só kind==='link'. */ embedEnabled: boolean;` ``
- `CreateLinkRequest` e `UpdateLinkRequest`: adicionar `embedEnabled?: boolean;` ao final.

- [ ] **Step 4: LinkEditorCard**

Em `LinkEditorCard.tsx`:

Import novo: `import { detectEmbed } from '../../../utils/embed';`

No slice do autosave (objeto `slice`), adicionar `embedEnabled: link.embedEnabled,`.

No payload do autosave (ramo de link comum do `api.updateLink`), trocar:

```ts
          : { url: v.url, imageUrl: v.imageUrl.trim(), appearance: v.appearance }),
```

por:

```ts
          : { url: v.url, imageUrl: v.imageUrl.trim(), appearance: v.appearance, embedEnabled: v.embedEnabled }),
```

Logo depois do botão "Gerar link do WhatsApp" (dentro do ramo de link comum, fora do `waOpen`), adicionar:

```tsx
              {(() => {
                const embed = detectEmbed(link.url);
                if (!embed) return null;
                return (
                  <div className="adm-field">
                    <label className="adm-toggle">
                      <input
                        type="checkbox"
                        checked={link.embedEnabled}
                        onChange={(e) => onChangeLocal({ embedEnabled: e.target.checked })}
                      />
                      <span>{embed.type === 'youtube' ? 'Mostrar como player na página' : 'Mostrar como mapa na página'}</span>
                    </label>
                    <p className="adm-help">
                      O {embed.type === 'youtube' ? 'vídeo' : 'mapa'} só carrega depois do toque do visitante — a página continua leve.
                    </p>
                  </div>
                );
              })()}
```

- [ ] **Step 5: Rodar tudo**

Run: `cd frontend; npm test` → PASS. `npm run build` → OK. `npm run lint` → OK.
(Se a linha do `adminPreviewMapper` ficou pendente na T3, adicioná-la agora e incluir no commit.)

- [ ] **Step 6: Commit**

```bash
git add frontend/src/types/admin.ts frontend/src/components/admin/sections/LinkEditorCard.tsx frontend/src/components/admin/sections/LinkEditorCard.test.tsx
git commit -m "feat: opt-in de embed no editor de link do painel"
```

---
### Task 5: Backend — lock de link (V13): hash, PATCH, payload público sem URL e unlock com rate limit

**Files:**
- Create: `backend/src/main/resources/db/migration/V13__lock_de_link.sql`
- Create: `backend/src/main/java/bio/ramo/api/link/LockCodes.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/Link.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkRequests.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/LinkService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicPageService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicController.java`
- Modify: `backend/src/main/java/bio/ramo/api/security/RateLimitService.java`
- Modify: `backend/src/main/java/bio/ramo/api/security/RateLimitFilter.java`
- Modify: `docs/api-contrato.md`, `docs/api-painel.md`
- Test: `backend/src/test/java/bio/ramo/api/link/LockCodesTest.java`
- Test: `backend/src/test/java/bio/ramo/api/link/LinkLockIntegrationTest.java`

**Interfaces:**
- Consumes: `Link`/`LinkService`/DTOs (já com `embedEnabled` da T1); `ApiException.forbidden`; `RateLimitFilter`/`RateLimitService`.
- Produces: `LockCodes.hash(UUID pageId, String code) -> String` e `LockCodes.matches(UUID pageId, String code, String storedHash) -> boolean`; `UpdateLink` ganha `String lockCode` e `String lockHint` (últimos componentes); `LinkResponse` ganha `boolean locked, String lockHint`; `PublicPageResponse.LinkDto` ganha `boolean locked, String lockHint` (últimos componentes, DEPOIS de `embedEnabled`) e omite `url` quando `locked`; endpoint `POST /api/v1/public/pages/{slug}/links/{linkId}/unlock` (body `{"code":"..."}`) → 200 `{"url":"..."}` / 403; `RateLimitService.allowUnlock(String ip)` (10/min). As T6/T7 consomem `locked`/`lockHint`/unlock nos JSONs.

- [ ] **Step 1: Testes que falham**

`backend/src/test/java/bio/ramo/api/link/LockCodesTest.java`:

```java
package bio.ramo.api.link;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class LockCodesTest {

    private static final UUID PAGE = UUID.fromString("11111111-2222-3333-4444-555555555555");

    @Test
    void hashEDeterministaComSaltDaPagina() {
        assertThat(LockCodes.hash(PAGE, "cupom10")).isEqualTo(LockCodes.hash(PAGE, "cupom10"));
        assertThat(LockCodes.hash(PAGE, "cupom10")).matches("[0-9a-f]{64}");
        UUID outraPagina = UUID.fromString("99999999-2222-3333-4444-555555555555");
        assertThat(LockCodes.hash(outraPagina, "cupom10")).isNotEqualTo(LockCodes.hash(PAGE, "cupom10"));
    }

    @Test
    void matchesConfereEIgnoraEspacosDasPontas() {
        String stored = LockCodes.hash(PAGE, "cupom10");
        assertThat(LockCodes.matches(PAGE, "cupom10", stored)).isTrue();
        assertThat(LockCodes.matches(PAGE, "  cupom10  ", stored)).isTrue();
        assertThat(LockCodes.matches(PAGE, "errado", stored)).isFalse();
        assertThat(LockCodes.matches(PAGE, null, stored)).isFalse();
        assertThat(LockCodes.matches(PAGE, "cupom10", null)).isFalse();
    }
}
```

`backend/src/test/java/bio/ramo/api/link/LinkLockIntegrationTest.java`:

```java
package bio.ramo.api.link;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

// Lock de link: fricção intencional, não segurança. A URL protegida NUNCA sai
// no payload público; abrir exige POST /unlock com o código. IP 10.77.0.11
// (fluxo) e 10.77.0.12 (rate limit do unlock, bucket próprio por IP).
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class LinkLockIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;
    private String groupId;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor ip(String addr) {
        return request -> { request.setRemoteAddr(addr); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "locktester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"locktester","displayName":"Lock"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"published\":true}"));
        var group = mvc.perform(post("/api/v1/my/groups").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andReturn();
        groupId = mapper.readTree(group.getResponse().getContentAsString()).get("id").asText();
    }

    /** URL única por link (derivada do código): os testes rodam em ordem qualquer
     *  e uma URL compartilhada vazaria de um teste para a asserção de outro. */
    private String createLockedLink(String title, String code) throws Exception {
        var res = mvc.perform(post("/api/v1/my/links").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"%s","url":"https://exemplo.com.br/%s"}"""
                                .formatted(groupId, title, code)))
                .andExpect(status().isCreated())
                .andReturn();
        String id = mapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"lockCode":"%s","lockHint":"o código está no cupom"}""".formatted(code)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(true))
                .andExpect(jsonPath("$.lockHint").value("o código está no cupom"));
        return id;
    }

    @Test
    void urlProtegidaNaoSaiNoPayloadPublico() throws Exception {
        createLockedLink("Lista VIP", "vip2026");
        var res = mvc.perform(get("/api/v1/public/pages/locktester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].links[?(@.title=='Lista VIP')].locked").value(true))
                .andExpect(jsonPath("$.groups[0].links[?(@.title=='Lista VIP')].lockHint")
                        .value("o código está no cupom"))
                .andReturn();
        assertThat(res.getResponse().getContentAsString()).doesNotContain("exemplo.com.br/vip2026");
    }

    @Test
    void respostaDoPainelNuncaExpoeOHash() throws Exception {
        createLockedLink("Cupom", "cupom10");
        var res = mvc.perform(get("/api/v1/my/groups").header("Authorization", "Bearer " + token))
                .andReturn();
        assertThat(res.getResponse().getContentAsString()).doesNotContain("lockCodeHash");
        assertThat(res.getResponse().getContentAsString()).doesNotContain("lock_code_hash");
    }

    @Test
    void unlockComCodigoCertoDevolveAUrl() throws Exception {
        String id = createLockedLink("Alunos", "turma42");
        mvc.perform(post("/api/v1/public/pages/locktester/links/" + id + "/unlock")
                        .with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"turma42\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.url").value("https://exemplo.com.br/turma42"));
    }

    @Test
    void codigoErradoDa403SemVazarAUrl() throws Exception {
        String id = createLockedLink("Sócios", "socio99");
        var res = mvc.perform(post("/api/v1/public/pages/locktester/links/" + id + "/unlock")
                        .with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"chute\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Código não confere."))
                .andReturn();
        assertThat(res.getResponse().getContentAsString()).doesNotContain("exemplo.com.br/socio99");
    }

    @Test
    void unlockDeLinkSemLockDa404() throws Exception {
        var res = mvc.perform(post("/api/v1/my/links").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Aberto","url":"https://exemplo.com.br/aberto"}"""
                                .formatted(groupId)))
                .andReturn();
        String id = mapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
        mvc.perform(post("/api/v1/public/pages/locktester/links/" + id + "/unlock")
                        .with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"qualquer\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void lockCodeVazioRemoveOLock() throws Exception {
        String id = createLockedLink("Temporário", "abc123");
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"lockCode\":\"\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(false))
                .andExpect(jsonPath("$.lockHint").value(org.hamcrest.Matchers.nullValue()));
        var pub = mvc.perform(get("/api/v1/public/pages/locktester")).andReturn();
        assertThat(pub.getResponse().getContentAsString()).contains("exemplo.com.br/abc123");
    }

    @Test
    void codigoCurtoDemaisDa400() throws Exception {
        String id = createLockedLink("Curto", "curto9");
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"lockCode\":\"ab\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void unlockTemRateLimitProprioPorIp() throws Exception {
        String id = createLockedLink("Limitado", "lim2026");
        // 5/min por IP: as 5 primeiras passam pelo filtro (403 do código errado), a 6ª leva 429.
        for (int i = 0; i < 5; i++) {
            mvc.perform(post("/api/v1/public/pages/locktester/links/" + id + "/unlock")
                            .with(ip("10.77.0.12")).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"code\":\"errado\"}"))
                    .andExpect(status().isForbidden());
        }
        mvc.perform(post("/api/v1/public/pages/locktester/links/" + id + "/unlock")
                        .with(ip("10.77.0.12")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"errado\"}"))
                .andExpect(status().isTooManyRequests());
    }
}
```

- [ ] **Step 2: Rodar para ver falhar**

Run: `cd backend; .\mvnw.cmd test -Dtest=LockCodesTest,LinkLockIntegrationTest` → FAIL (compilação).

- [ ] **Step 3: Migration V13**

`backend/src/main/resources/db/migration/V13__lock_de_link.sql`:

```sql
-- Lock de link (fricção intencional, não segurança): código como SHA-256 com
-- salt = id da página; a URL protegida nunca sai na resposta pública.
alter table link add column lock_code_hash varchar(64);
alter table link add column lock_hint varchar(80);
```

- [ ] **Step 4: `LockCodes` + entidade**

`backend/src/main/java/bio/ramo/api/link/LockCodes.java`:

```java
package bio.ramo.api.link;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.UUID;

/**
 * Hash do código de lock de link. NÃO é credencial de usuário — o lock é
 * fricção intencional, não segurança — então SHA-256 com salt (id da página)
 * basta; BCrypt seria custo por requisição sem ganho real.
 */
public final class LockCodes {

    private LockCodes() {}

    public static String hash(UUID pageId, String code) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest((pageId + ":" + code.trim()).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponível", e);
        }
    }

    /** Comparação em tempo constante — não vaza prefixos do código por timing. */
    public static boolean matches(UUID pageId, String code, String storedHash) {
        if (code == null || storedHash == null) {
            return false;
        }
        return MessageDigest.isEqual(
                hash(pageId, code).getBytes(StandardCharsets.UTF_8),
                storedHash.getBytes(StandardCharsets.UTF_8));
    }
}
```

Em `Link.java`, depois de `embedEnabled`:

```java
    /** Lock de link (fricção, não segurança): SHA-256(pageId:código). Null = sem lock. */
    @Column(name = "lock_code_hash", length = 64)
    private String lockCodeHash;

    @Column(name = "lock_hint", length = 80)
    private String lockHint;
```

Getters/setters + helper (junto dos demais):

```java
    public String getLockCodeHash() { return lockCodeHash; }
    public void setLockCodeHash(String lockCodeHash) { this.lockCodeHash = lockCodeHash; }
    public String getLockHint() { return lockHint; }
    public void setLockHint(String lockHint) { this.lockHint = lockHint; }
    public boolean isLocked() { return lockCodeHash != null; }
```

- [ ] **Step 5: DTOs e service**

Em `LinkRequests.UpdateLink`, adicionar como ÚLTIMOS componentes (depois de `embedEnabled`):

```java
            @Size(max = 32, message = "é longo demais") String lockCode,
            @Size(max = 80, message = "é longa demais") String lockHint
```

(`CreateLink` NÃO ganha lock — o lock é definido depois, via PATCH; mantém o create simples.)

Em `LinkResponse`, adicionar como ÚLTIMOS componentes: `boolean locked, String lockHint`.

Em `LinkService.updateLink`, depois do bloco de `embedEnabled` (T1):

```java
        // PLAN-GATE: Pro (lock de link — fricção intencional, não segurança)
        if (req.lockCode() != null && link.getKind().equals("link")) {
            if (req.lockCode().isBlank()) {
                link.setLockCodeHash(null);
                link.setLockHint(null);
            } else {
                String code = req.lockCode().trim();
                if (code.length() < 3) {
                    throw ApiException.badRequest("O código deve ter entre 3 e 32 caracteres.");
                }
                link.setLockCodeHash(LockCodes.hash(pageId, code));
            }
        }
        if (req.lockHint() != null && link.getKind().equals("link") && link.isLocked()) {
            link.setLockHint(blankToNull(req.lockHint()));
        }
```

Em `LinkService.toLinkResponse`, adicionar ao final: `l.isLocked(), l.getLockHint()`.

- [ ] **Step 6: Payload público omite a URL + unlock**

Em `PublicPageResponse.LinkDto`, adicionar como ÚLTIMOS componentes (depois de `embedEnabled`): `boolean locked, String lockHint`.

Em `PublicPageService.toLinkDto`, trocar o corpo por:

```java
    private LinkDto toLinkDto(Link l) {
        boolean locked = l.isLocked();
        return new LinkDto(
                l.getId().toString(),
                l.getTitle(),
                locked ? null : l.getUrl(), // URL protegida NUNCA sai no payload público
                l.getEmoji(),
                l.isHighlighted(),
                l.isHighlightOnlyWhenOpen(),
                l.getBadge(),
                l.getImageUrl(),
                l.getAppearance(),
                l.getKind(),
                l.getBody(),
                l.getPriceCents(),
                l.isEmbedEnabled(),
                locked,
                l.getLockHint());
    }
```

Em `PublicController`, adicionar (imports: `jakarta.validation.Valid`, `jakarta.validation.constraints.NotBlank`, `jakarta.validation.constraints.Size`, `org.springframework.web.bind.annotation.RequestBody`, e `bio.ramo.api.link.LockCodes`):

```java
    public record UnlockRequest(
            @NotBlank(message = "é obrigatório") @Size(max = 32, message = "é longo demais") String code) {}

    public record UnlockResponse(String url) {}

    // PLAN-GATE: Pro (lock de link). Rate limit próprio: RateLimitService.allowUnlock.
    @PostMapping("/{slug}/links/{linkId}/unlock")
    public UnlockResponse unlock(@PathVariable String slug, @PathVariable UUID linkId,
                                 @Valid @RequestBody UnlockRequest req) {
        Page page = publicPageService.requirePublishedPage(slug);
        Link link = links.findByIdAndGroup_Page_Id(linkId, page.getId())
                .filter(l -> l.isEnabled() && l.isVisibleAt(Instant.now()) && l.isLocked())
                .orElseThrow(() -> ApiException.notFound("Link não encontrado."));
        if (!LockCodes.matches(page.getId(), req.code(), link.getLockCodeHash())) {
            throw ApiException.forbidden("Código não confere.");
        }
        return new UnlockResponse(link.getUrl());
    }
```

- [ ] **Step 7: Rate limit**

Em `RateLimitService`, adicionar o cache e o método (mesmo padrão dos existentes — inicializar `unlockBuckets = newCache(maxKeys, idleTtl)` NOS DOIS construtores... atenção: o construtor de teste é o único que inicializa; adicionar lá):

```java
    private final Cache<String, Bucket> unlockBuckets;
```

```java
    /** Unlock de link protegido: 5 tentativas por minuto por IP (aceite da fase). */
    public boolean allowUnlock(String ip) {
        return bucket(unlockBuckets, ip, () -> newBucket(5, Duration.ofMinutes(1))).tryConsume(1);
    }
```

Em `RateLimitFilter.doFilterInternal`, adicionar o ramo ANTES de `isAnalyticsWrite`:

```java
        } else if (isUnlock(method, path)) {
            allowed = rateLimits.allowUnlock(ip);
```

e o helper:

```java
    private boolean isUnlock(String method, String path) {
        return "POST".equalsIgnoreCase(method)
                && path.startsWith("/api/v1/public/pages/")
                && path.endsWith("/unlock");
    }
```

- [ ] **Step 8: Rodar tudo**

Run: `cd backend; .\mvnw.cmd test -Dtest=LockCodesTest,LinkLockIntegrationTest` → PASS
Run: `cd backend; .\mvnw.cmd verify` → BUILD SUCCESS

- [ ] **Step 9: Docs**

`docs/api-contrato.md`:
- No objeto de link do `GET .../pages/{slug}`: campos `locked: boolean` e `lockHint: string|null`; nota: **quando `locked=true`, `url` vem `null`** — a URL só é entregue pelo unlock.
- Nova seção depois de `POST .../clicks`:

```markdown
### `POST /api/v1/public/pages/{slug}/links/{linkId}/unlock` — abre um link protegido por código.

Corpo: `{ "code": "..." }` (obrigatório, máx. 32). 200 → `{ "url": "https://..." }`.
Código errado → 403 (`"Código não confere."`). Link inexistente/sem lock/desabilitado/fora da janela → 404 idêntico.
Rate limit próprio: 5 tentativas por minuto por IP → 429.
O lock é fricção intencional, não segurança: protege o acesso pela página, não o destino em si.
```

`docs/api-painel.md`:
- `### LinkResponse`: campos `locked: boolean` (nunca expõe o hash) e `lockHint: string|null`.
- `### PATCH /my/links/{id}`: campos `lockCode` (string: define o código — 3 a 32 chars; `""` remove o lock; só `kind='link'`) e `lockHint` (string ≤80, dica mostrada no cadeado; `""` limpa; só com lock ativo).

- [ ] **Step 10: Commit**

```bash
git add backend/src/main/resources/db/migration/V13__lock_de_link.sql backend/src/main/java/bio/ramo/api/link/LockCodes.java backend/src/main/java/bio/ramo/api/link/Link.java backend/src/main/java/bio/ramo/api/link/dto/LinkRequests.java backend/src/main/java/bio/ramo/api/link/dto/LinkResponse.java backend/src/main/java/bio/ramo/api/link/LinkService.java backend/src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java backend/src/main/java/bio/ramo/api/page/PublicPageService.java backend/src/main/java/bio/ramo/api/page/PublicController.java backend/src/main/java/bio/ramo/api/security/RateLimitService.java backend/src/main/java/bio/ramo/api/security/RateLimitFilter.java backend/src/test/java/bio/ramo/api/link/LockCodesTest.java backend/src/test/java/bio/ramo/api/link/LinkLockIntegrationTest.java docs/api-contrato.md docs/api-painel.md
git commit -m "feat: lock de link com codigo no backend (V13) — unlock server-side com rate limit"
```

---

### Task 6: Página pública — cartão bloqueado com form de código

**Files:**
- Modify: `frontend/src/types/page.ts`
- Modify: `frontend/src/api/client.ts`
- Create: `frontend/src/components/LockedLinkCard/LockedLinkCard.tsx`
- Create: `frontend/src/components/LockedLinkCard/LockedLinkCard.css`
- Create: `frontend/src/components/LockedLinkCard/LockedLinkCard.test.tsx`
- Modify: `frontend/src/components/LinkCard/LinkCard.tsx`
- Modify: `frontend/src/components/GradeLinks/GradeLinks.tsx` + `.css`
- Modify: `frontend/src/components/LinkGroup/LinkGroup.tsx`
- Modify: `frontend/src/components/LinksColumn/LinksColumn.tsx`
- Modify: `frontend/src/components/PageRenderer/PageRenderer.tsx`
- Modify: `frontend/src/pages/PublicPage.tsx`

**Interfaces:**
- Consumes: campos `locked`/`lockHint` do payload público e `POST .../unlock` (T5).
- Produces: `LinkItem.locked?: boolean; lockHint?: string | null`; `unlockLink(slug, linkId, code): Promise<string | null>` em `client.ts` (null = código errado; lança em 429/erro); prop `onUnlockLink?: (link: LinkItem, code: string) => Promise<string | null>` no `PageRenderer` (plumbing igual ao `orderPhone`). A T7 usa o mesmo cartão no preview.

- [ ] **Step 1: Testes que falham**

`frontend/src/components/LockedLinkCard/LockedLinkCard.test.tsx`:

```tsx
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LockedLinkCard } from './LockedLinkCard';
import type { LinkItem } from '../../types/page';

afterEach(cleanup);

const LINK: LinkItem = {
  id: 'l1',
  title: 'Lista VIP',
  url: null,
  highlighted: false,
  highlightOnlyWhenOpen: false,
  kind: 'link',
  locked: true,
  lockHint: 'o código está no cupom',
};

describe('LockedLinkCard', () => {
  it('mostra cadeado, dica e nenhuma URL', () => {
    render(<LockedLinkCard link={LINK} />);
    expect(screen.getByText('Lista VIP')).toBeTruthy();
    expect(screen.getByText(/o código está no cupom/i)).toBeTruthy();
    expect(document.querySelector('a')).toBeNull();
  });

  it('código errado mostra mensagem gentil', async () => {
    const onUnlock = vi.fn().mockResolvedValue(null);
    render(<LockedLinkCard link={LINK} onUnlock={onUnlock} />);
    fireEvent.change(screen.getByLabelText(/código de acesso/i), { target: { value: 'chute' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir/i }));
    await waitFor(() => expect(screen.getByText('Código não confere.')).toBeTruthy());
    expect(onUnlock).toHaveBeenCalledWith(LINK, 'chute');
  });

  it('código certo abre a URL em nova aba', async () => {
    const onUnlock = vi.fn().mockResolvedValue('https://exemplo.com.br/vip');
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<LockedLinkCard link={LINK} onUnlock={onUnlock} />);
    fireEvent.change(screen.getByLabelText(/código de acesso/i), { target: { value: 'vip2026' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir/i }));
    await waitFor(() => expect(open).toHaveBeenCalledWith('https://exemplo.com.br/vip', '_blank', 'noopener'));
    open.mockRestore();
  });

  it('sem onUnlock (preview do painel) abre a própria URL direto', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<LockedLinkCard link={{ ...LINK, url: 'https://exemplo.com.br/vip' }} />);
    fireEvent.change(screen.getByLabelText(/código de acesso/i), { target: { value: 'qualquer' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir/i }));
    expect(open).toHaveBeenCalledWith('https://exemplo.com.br/vip', '_blank', 'noopener');
    open.mockRestore();
  });

  it('erro de rede/429 mostra aviso de espera', async () => {
    const onUnlock = vi.fn().mockRejectedValue(new Error('429'));
    render(<LockedLinkCard link={LINK} onUnlock={onUnlock} />);
    fireEvent.change(screen.getByLabelText(/código de acesso/i), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir/i }));
    await waitFor(() => expect(screen.getByText(/aguarde um instante/i)).toBeTruthy());
  });
});
```

- [ ] **Step 2: Rodar para ver falhar**

Run: `cd frontend; npm test` → FAIL.

- [ ] **Step 3: Tipos + client**

Em `frontend/src/types/page.ts`, na interface `LinkItem`, depois de `embedEnabled`:

```ts
  /** Link protegido por código: a URL NÃO vem no payload — abre via POST /unlock. */
  locked?: boolean;
  /** Dica opcional mostrada no cadeado ("o código está no cupom"). */
  lockHint?: string | null;
```

Em `frontend/src/api/client.ts`, ao final:

```ts
/**
 * Tenta abrir um link protegido. Devolve a URL no sucesso, null quando o
 * código não confere (403); lança nos demais erros (429, rede) para o
 * chamador mostrar "aguarde um instante".
 */
export async function unlockLink(slug: string, linkId: string, code: string): Promise<string | null> {
  const res = await fetch(
    `${API_URL}/api/v1/public/pages/${encodeURIComponent(slug)}/links/${encodeURIComponent(linkId)}/unlock`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ code }),
    },
  );
  if (res.status === 403) return null;
  if (!res.ok) throw new Error(`Falha ao desbloquear: ${res.status}`);
  return ((await res.json()) as { url: string }).url;
}
```

- [ ] **Step 4: `LockedLinkCard`**

`frontend/src/components/LockedLinkCard/LockedLinkCard.tsx`:

```tsx
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { LinkItem } from '../../types/page';
import './LockedLinkCard.css';

interface LockedLinkCardProps {
  link: LinkItem;
  /** Desbloqueio real (página pública). Ausente no preview do painel — aí o
   * cartão abre a própria URL direto (o dono conhece o próprio código). */
  onUnlock?: (link: LinkItem, code: string) => Promise<string | null>;
}

/** Cartão de link protegido por código — fricção intencional, não segurança. */
export function LockedLinkCard({ link, onUnlock }: LockedLinkCardProps) {
  const [code, setCode] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const inputId = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || pending) return;
    if (!onUnlock) {
      // Preview do painel: o mapper mantém a URL — abre direto.
      if (link.url) window.open(link.url, '_blank', 'noopener');
      return;
    }
    setPending(true);
    setErro(null);
    try {
      const url = await onUnlock(link, code.trim());
      if (url) {
        window.open(url, '_blank', 'noopener');
        setCode('');
      } else {
        setErro('Código não confere.');
      }
    } catch {
      setErro('Muitas tentativas. Aguarde um instante e tente de novo.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="locked-link">
      <div className="locked-link__head">
        <span className="locked-link__cadeado" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </span>
        <h3 className="locked-link__title">
          {link.emoji ? `${link.emoji} ` : ''}
          {link.title}
        </h3>
      </div>
      {link.lockHint ? <p className="locked-link__hint">{link.lockHint}</p> : null}
      <form className="locked-link__form" onSubmit={submit}>
        <label className="locked-link__label" htmlFor={inputId}>
          Código de acesso
        </label>
        <div className="locked-link__row">
          <input
            id={inputId}
            className="locked-link__input"
            value={code}
            maxLength={32}
            autoComplete="off"
            onChange={(e) => {
              setCode(e.target.value);
              setErro(null);
            }}
          />
          <button type="submit" className="locked-link__btn" disabled={pending}>
            {pending ? 'Abrindo…' : 'Abrir'}
          </button>
        </div>
        {erro ? (
          <p className="locked-link__erro" role="alert">
            {erro}
          </p>
        ) : null}
      </form>
    </div>
  );
}
```

`frontend/src/components/LockedLinkCard/LockedLinkCard.css`:

```css
.locked-link {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-link);
  padding: var(--space-3) var(--space-4);
  color: var(--card-text, var(--color-text));
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.locked-link__head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.locked-link__cadeado {
  color: var(--color-accent);
  display: inline-flex;
}

.locked-link__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}

.locked-link__hint {
  margin: 0;
  font-size: 0.85rem;
  opacity: 0.75;
}

.locked-link__label {
  font-size: 0.8rem;
  opacity: 0.75;
}

.locked-link__row {
  display: flex;
  gap: var(--space-2);
}

.locked-link__input {
  flex: 1;
  min-width: 0;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: calc(var(--radius-link) * 0.6);
  background: transparent;
  color: inherit;
  font: inherit;
}

.locked-link__input:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 1px;
}

.locked-link__btn {
  padding: 0.5rem 1rem;
  border: 0;
  border-radius: calc(var(--radius-link) * 0.6);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.locked-link__btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.locked-link__erro {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-accent);
}
```

- [ ] **Step 5: Plumbing (renderer → coluna → grupo → cartão)**

`LinkCard.tsx` — import + branch NO TOPO dos ramos (antes do `if (link.kind === 'texto')`), e prop nova:

```tsx
import { LockedLinkCard } from '../LockedLinkCard/LockedLinkCard';
```

Na interface `LinkCardProps`:

```tsx
  /** Desbloqueio de link protegido (ausente no preview — abre direto). */
  onUnlock?: (link: LinkItem, code: string) => Promise<string | null>;
```

(receber `onUnlock` na desestruturação) e:

```tsx
  // Link protegido tem prioridade sobre qualquer apresentação/embed:
  // sem URL no payload, não há o que detectar nem navegar.
  if (link.kind === 'link' && link.locked) {
    return (
      <div ref={ref} className="link-card-slot" style={style}>
        <LockedLinkCard link={link} onUnlock={onUnlock} />
      </div>
    );
  }
```

`GradeLinks.tsx` — célula bloqueada não-clicável (sem form; grades são células compactas). No `Celula`, antes do ramo de produto:

```tsx
  if (link.kind === 'link' && link.locked) {
    return (
      <div className="grade-links__celula grade-links__celula--sem-imagem grade-links__celula--locked">
        <span className="grade-links__cadeado" aria-hidden="true">🔒</span>
        <span className="grade-links__titulo">{link.title}</span>
      </div>
    );
  }
```

`GradeLinks.css` (final):

```css
.grade-links__celula--locked {
  cursor: default;
  opacity: 0.85;
}

.grade-links__cadeado {
  font-size: 1.2rem;
}
```

`LinkGroup.tsx` — prop `onUnlock?: (link: LinkItem, code: string) => Promise<string | null>;` na interface (com o mesmo doc-comment do LinkCard), receber na desestruturação e repassar para `<LinkCard ... onUnlock={onUnlock} />` (a grade não recebe — célula bloqueada é estática).

`LinksColumn.tsx` — mesma prop na interface, desestruturação e repasse para `<LinkGroup ... onUnlock={onUnlock} />`.

`PageRenderer.tsx` — prop nova na interface:

```tsx
  /** Desbloqueio de link protegido (tracking + POST /unlock). Omitido no preview do painel. */
  onUnlockLink?: (link: LinkItem, code: string) => Promise<string | null>;
```

e repasse: `<LinksColumn ... onUnlock={onUnlockLink} />`.

`PublicPage.tsx` — import `unlockLink` de `../api/client` e, junto de `handleOpenLink`:

```tsx
  async function handleUnlockLink(link: LinkItem, code: string) {
    const url = await unlockLink(data.slug, link.id, code);
    if (url) trackClick(data.slug, link.id);
    return url;
  }
```

e `<PageRenderer data={data} isMock={isMock} onOpenLink={handleOpenLink} onUnlockLink={handleUnlockLink} />`.

- [ ] **Step 6: Rodar tudo**

Run: `cd frontend; npm test` → PASS. `npm run build` → OK. `npm run lint` → OK.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/types/page.ts frontend/src/api/client.ts frontend/src/components/LockedLinkCard frontend/src/components/LinkCard/LinkCard.tsx frontend/src/components/GradeLinks/GradeLinks.tsx frontend/src/components/GradeLinks/GradeLinks.css frontend/src/components/LinkGroup/LinkGroup.tsx frontend/src/components/LinksColumn/LinksColumn.tsx frontend/src/components/PageRenderer/PageRenderer.tsx frontend/src/pages/PublicPage.tsx
git commit -m "feat: cartao de link protegido com form de codigo na pagina publica"
```

---

### Task 7: Painel — "Proteção leve" no editor de link + preview

**Files:**
- Modify: `frontend/src/types/admin.ts`
- Modify: `frontend/src/components/admin/sections/LinkEditorCard.tsx`
- Modify: `frontend/src/utils/adminPreviewMapper.ts`
- Test: `frontend/src/components/admin/sections/LinkEditorCard.test.tsx` (casos novos)

**Interfaces:**
- Consumes: `locked`/`lockHint`/`lockCode` da API do painel (T5); `LockedLinkCard` já renderizado pelo preview via `LinkCard` (T6).
- Produces: seção "Proteção leve" em "Mais opções" do editor de link (ações imediatas via `api.updateLink`, NÃO autosave — o código é write-only); `LinkResponse.locked: boolean; lockHint: string | null` e `UpdateLinkRequest.lockCode?: string; lockHint?: string` nos tipos; preview mostra o cartão bloqueado (mantendo a URL — abre direto).

- [ ] **Step 1: Testes que falham**

Adicionar em `LinkEditorCard.test.tsx` (incluir `locked: false, lockHint: null` no fixture base de `LinkResponse`):

```tsx
  it('define o código de proteção com ação imediata', async () => {
    const updateLink = vi.spyOn(api, 'updateLink').mockResolvedValue({} as never);
    const onSaved = vi.fn();
    renderCard({ url: 'https://exemplo.com.br/vip' }, { onSaved });
    fireEvent.click(screen.getByRole('button', { name: /mais opções/i }));
    fireEvent.click(screen.getByRole('button', { name: /proteger com código/i }));
    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: 'vip2026' } });
    fireEvent.change(screen.getByLabelText(/dica/i), { target: { value: 'está no cupom' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar código/i }));
    await waitFor(() =>
      expect(updateLink).toHaveBeenCalledWith(expect.any(String), { lockCode: 'vip2026', lockHint: 'está no cupom' }),
    );
    updateLink.mockRestore();
  });

  it('remove o lock com confirmação em duas etapas', async () => {
    const updateLink = vi.spyOn(api, 'updateLink').mockResolvedValue({} as never);
    renderCard({ url: 'https://exemplo.com.br/vip', locked: true, lockHint: 'está no cupom' });
    fireEvent.click(screen.getByRole('button', { name: /mais opções/i }));
    fireEvent.click(screen.getByRole('button', { name: /remover código/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirmar/i }));
    await waitFor(() => expect(updateLink).toHaveBeenCalledWith(expect.any(String), { lockCode: '' }));
    updateLink.mockRestore();
  });
```

- [ ] **Step 2: Rodar para ver falhar**

Run: `cd frontend; npm test` → FAIL.

- [ ] **Step 3: Tipos**

Em `types/admin.ts`:
- `LinkResponse`: depois de `embedEnabled`, adicionar:

```ts
  /** Link protegido por código (o hash NUNCA vem na API). */
  locked: boolean;
  lockHint: string | null;
```

- `UpdateLinkRequest`: ao final:

```ts
  /** Define o código do lock (3–32); '' remove o lock. Write-only — só kind==='link'. */
  lockCode?: string;
  /** Dica mostrada no cadeado (≤80). Só com lock ativo. */
  lockHint?: string;
```

- [ ] **Step 4: LinkEditorCard — seção "Proteção leve"**

Estados novos no componente:

```tsx
  const [lockFormOpen, setLockFormOpen] = useState(false);
  const [lockCodeInput, setLockCodeInput] = useState('');
  const [lockHintInput, setLockHintInput] = useState(link.lockHint ?? '');
  const [lockErro, setLockErro] = useState<string | null>(null);
  const [lockSaving, setLockSaving] = useState(false);
  const [confirmingUnlockRemove, setConfirmingUnlockRemove] = useState(false);
  const lockCodeId = useId();
  const lockHintId = useId();
```

Handlers:

```tsx
  async function saveLock() {
    const code = lockCodeInput.trim();
    if (code.length < 3 || code.length > 32) {
      setLockErro('O código deve ter entre 3 e 32 caracteres.');
      return;
    }
    setLockSaving(true);
    setLockErro(null);
    try {
      const updated = await api.updateLink(link.id, { lockCode: code, lockHint: lockHintInput.trim() });
      onSaved(updated);
      setLockFormOpen(false);
      setLockCodeInput('');
    } catch {
      setLockErro('Não deu para salvar o código. Tente de novo.');
    } finally {
      setLockSaving(false);
    }
  }

  async function removeLock() {
    setLockSaving(true);
    try {
      const updated = await api.updateLink(link.id, { lockCode: '' });
      onSaved(updated);
      setConfirmingUnlockRemove(false);
    } catch {
      setLockErro('Não deu para remover o código. Tente de novo.');
    } finally {
      setLockSaving(false);
    }
  }
```

No JSX, dentro de `advancedOpen`, depois do campo "Mover para o grupo", adicionar (só para link comum — envolver em `{!isTexto && !isProduto ? ( ... ) : null}`):

```tsx
                <div className="adm-field">
                  {/* PLAN-GATE: Pro (lock de link) */}
                  <span className="adm-label">Proteção leve (código)</span>
                  <p className="adm-help">
                    Fricção, não segurança: quem tiver a URL do destino ainda consegue abrir.
                    Bom para cupom, conteúdo de alunos e lista VIP.
                  </p>
                  {link.locked && !lockFormOpen ? (
                    <div className="link-editor-card__lock-status">
                      <span>🔒 Protegido por código{link.lockHint ? ` — dica: "${link.lockHint}"` : ''}</span>
                      <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm"
                        onClick={() => { setLockFormOpen(true); setLockHintInput(link.lockHint ?? ''); }}>
                        Trocar código
                      </button>
                      {confirmingUnlockRemove ? (
                        <span className="link-editor-card__delete-confirm">
                          <span>Remover?</span>
                          <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" disabled={lockSaving} onClick={removeLock}>
                            Confirmar
                          </button>
                          <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setConfirmingUnlockRemove(false)}>
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setConfirmingUnlockRemove(true)}>
                          Remover código
                        </button>
                      )}
                    </div>
                  ) : lockFormOpen ? (
                    <div className="link-editor-card__lock-form">
                      <div className="adm-field">
                        <label className="adm-label" htmlFor={lockCodeId}>Código (3–32 caracteres)</label>
                        <input id={lockCodeId} className="adm-input adm-input--mono" maxLength={32}
                          autoComplete="off" value={lockCodeInput}
                          onChange={(e) => { setLockCodeInput(e.target.value); setLockErro(null); }} />
                      </div>
                      <div className="adm-field">
                        <label className="adm-label" htmlFor={lockHintId}>Dica (opcional)</label>
                        <input id={lockHintId} className="adm-input" maxLength={80}
                          placeholder="ex.: o código está no cupom" value={lockHintInput}
                          onChange={(e) => setLockHintInput(e.target.value)} />
                      </div>
                      {lockErro ? <p className="adm-error-text">{lockErro}</p> : null}
                      <div className="wa-builder__actions">
                        <button type="button" className="adm-btn adm-btn--primary adm-btn--sm" disabled={lockSaving} onClick={saveLock}>
                          Salvar código
                        </button>
                        <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm"
                          onClick={() => { setLockFormOpen(false); setLockErro(null); }}>
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setLockFormOpen(true)}>
                      Proteger com código
                    </button>
                  )}
                </div>
```

Se o arquivo `sections.css` precisar, adicionar:

```css
.link-editor-card__lock-status,
.link-editor-card__lock-form {
  display: flex;
  flex-direction: column;
  gap: var(--adm-space-2, 8px);
  align-items: flex-start;
}
```

- [ ] **Step 5: Preview**

Em `adminPreviewMapper.ts`, no map de links, depois de `embedEnabled: l.embedEnabled,`:

```ts
          // Preview mantém a URL de propósito: o dono conhece o próprio código
          // e o cartão bloqueado abre direto quando não há onUnlock.
          locked: l.locked,
          lockHint: l.lockHint,
```

- [ ] **Step 6: Rodar tudo**

Run: `cd frontend; npm test` → PASS. `npm run build` → OK. `npm run lint` → OK.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/types/admin.ts frontend/src/components/admin/sections/LinkEditorCard.tsx frontend/src/components/admin/sections/LinkEditorCard.test.tsx frontend/src/components/admin/sections/sections.css frontend/src/utils/adminPreviewMapper.ts
git commit -m "feat: protecao leve por codigo no editor de link do painel"
```

---
### Task 8: Backend — captura de contatos (V14): tabela, config da página e POST público

**Files:**
- Create: `backend/src/main/resources/db/migration/V14__captura_contatos.sql`
- Create: `backend/src/main/java/bio/ramo/api/contact/Contact.java`
- Create: `backend/src/main/java/bio/ramo/api/contact/ContactRepository.java`
- Create: `backend/src/main/java/bio/ramo/api/contact/ContactService.java`
- Create: `backend/src/main/java/bio/ramo/api/contact/PublicContactController.java`
- Create: `backend/src/main/java/bio/ramo/api/contact/dto/ContactDtos.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/Page.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/MyPageResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PageService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicPageService.java`
- Modify: `backend/src/main/java/bio/ramo/api/security/RateLimitService.java`
- Modify: `backend/src/main/java/bio/ramo/api/security/RateLimitFilter.java`
- Modify: `backend/src/main/java/bio/ramo/api/config/DevDataSeeder.java`
- Modify: `docs/api-contrato.md`, `docs/api-painel.md`
- Test: `backend/src/test/java/bio/ramo/api/contact/ContactCaptureIntegrationTest.java`

**Interfaces:**
- Consumes: `PublicPageService.requirePublishedPage`; `ApiException`; padrão de embeddable/PATCH do `PageService`.
- Produces: tabela `contact` + `Page.isContactCaptureEnabled()`; `POST /api/v1/public/pages/{slug}/contacts` (202); `UpdatePageRequest.ContactCaptureInput(Boolean enabled)`; `MyPageResponse.ContactCaptureDto(boolean enabled)` e `PublicPageResponse.ContactCaptureDto(boolean enabled)` (últimos componentes dos records-mãe); `RateLimitService.allowContactSubmit(String ip)` (5/min); `ContactService.submit/list/delete/exportCsv` e `ContactService.consentText(Page)`. A T9 usa `list/delete/exportCsv`; as T10–T12 usam os JSONs.

- [ ] **Step 1: Teste que falha**

`backend/src/test/java/bio/ramo/api/contact/ContactCaptureIntegrationTest.java`:

```java
package bio.ramo.api.contact;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

// Captura de contatos (LGPD): consentimento explícito com timestamp, honeypot,
// IP nunca armazenado, 202 idêntico para duplicado/honeypot (não enumerável).
// Auth no IP 10.77.0.13; cada teste envia contato de um IP PRÓPRIO (10.79.0.x)
// porque o rate limit do envio é 5/min por IP — um IP só estouraria na suíte.
// Rate limit testado isolado no 10.77.0.14.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class ContactCaptureIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor ip(String addr) {
        return request -> { request.setRemoteAddr(addr); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "contatotester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(ip("10.77.0.13")).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"contatotester","displayName":"Estúdio Contato"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(ip("10.77.0.13")).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"published\":true,\"contactCapture\":{\"enabled\":true}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contactCapture.enabled").value(true));
    }

    private org.springframework.test.web.servlet.ResultActions submit(String json, String addr) throws Exception {
        return mvc.perform(post("/api/v1/public/pages/contatotester/contacts")
                .with(ip(addr)).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void fluxoFeliz202ComConsentimentoRegistrado() throws Exception {
        submit("""
                {"name":"Ana","phone":"(11) 99999-0001","consent":true,"website":""}""", "10.79.0.1")
                .andExpect(status().isAccepted());
        var list = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        String body = list.getResponse().getContentAsString();
        assertThat(body).contains("Ana");
        assertThat(body).contains("11999990001"); // telefone normalizado (só dígitos)
        assertThat(body).contains("Autorizo Estúdio Contato");
        assertThat(body).contains("createdAt");
    }

    @Test
    void semConsentimentoDa400() throws Exception {
        submit("""
                {"name":"Beto","email":"beto@exemplo.com","consent":false,"website":""}""", "10.79.0.2")
                .andExpect(status().isBadRequest());
        submit("""
                {"name":"Beto","email":"beto@exemplo.com","website":""}""", "10.79.0.2")
                .andExpect(status().isBadRequest());
    }

    @Test
    void semNenhumContatoDa400() throws Exception {
        submit("""
                {"name":"Caio","consent":true,"website":""}""", "10.79.0.3")
                .andExpect(status().isBadRequest());
    }

    @Test
    void honeypotPreenchidoResponde202SemGravar() throws Exception {
        submit("""
                {"name":"Bot","email":"bot@spam.com","consent":true,"website":"https://spam.com"}""", "10.79.0.4")
                .andExpect(status().isAccepted());
        var list = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + token)).andReturn();
        assertThat(list.getResponse().getContentAsString()).doesNotContain("bot@spam.com");
    }

    @Test
    void duplicadoResponde202SemDuplicar() throws Exception {
        submit("""
                {"name":"Dani","email":"dani@exemplo.com","consent":true,"website":""}""", "10.79.0.5")
                .andExpect(status().isAccepted());
        submit("""
                {"name":"Dani de novo","email":"DANI@exemplo.com","consent":true,"website":""}""", "10.79.0.5")
                .andExpect(status().isAccepted());
        var list = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + token)).andReturn();
        String body = list.getResponse().getContentAsString();
        assertThat(body.split("dani@exemplo.com", -1)).hasSize(2); // aparece 1 vez
    }

    @Test
    void capturaDesligadaDa404IdenticoAoSlugInexistente() throws Exception {
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"contactCapture\":{\"enabled\":false}}"));
        submit("""
                {"name":"Eva","email":"eva@exemplo.com","consent":true,"website":""}""", "10.79.0.6")
                .andExpect(status().isNotFound());
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"contactCapture\":{\"enabled\":true}}"));
    }

    @Test
    void payloadPublicoExpoeSoOEnabled() throws Exception {
        mvc.perform(get("/api/v1/public/pages/contatotester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contactCapture.enabled").value(true));
    }

    @Test
    void telefoneForaDoPadraoDa400() throws Exception {
        submit("""
                {"name":"Gil","phone":"123","consent":true,"website":""}""", "10.79.0.7")
                .andExpect(status().isBadRequest());
    }

    @Test
    void envioTemRateLimitProprioPorIp() throws Exception {
        for (int i = 0; i < 5; i++) {
            submit("""
                    {"name":"Flood %d","email":"flood%d@exemplo.com","consent":true,"website":""}"""
                    .formatted(i, i), "10.77.0.14")
                    .andExpect(status().isAccepted());
        }
        submit("""
                {"name":"Flood 6","email":"flood6@exemplo.com","consent":true,"website":""}""", "10.77.0.14")
                .andExpect(status().isTooManyRequests());
    }
}
```

- [ ] **Step 2: Rodar para ver falhar**

Run: `cd backend; .\mvnw.cmd test -Dtest=ContactCaptureIntegrationTest` → FAIL (compilação).

- [ ] **Step 3: Migration V14**

`backend/src/main/resources/db/migration/V14__captura_contatos.sql`:

```sql
-- Captura de contatos (LGPD): consentimento explícito com timestamp,
-- IP nunca armazenado. Dedupe por page+email/telefone fica no service
-- (H2 não suporta índice único parcial).
alter table page add column contact_capture_enabled boolean not null default false;

create table contact (
    id            uuid          primary key,
    page_id       uuid          not null references page (id) on delete cascade,
    name          varchar(80)   not null,
    email         varchar(254),
    phone         varchar(20),
    consent_text  varchar(200)  not null,
    created_at    timestamp     not null
);

create index idx_contact_page_created on contact (page_id, created_at);
```

- [ ] **Step 4: Entidade, repositório e DTOs**

`backend/src/main/java/bio/ramo/api/contact/Contact.java`:

```java
package bio.ramo.api.contact;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Contato deixado por um visitante (LGPD: consentimento + timestamp; IP nunca armazenado). */
@Entity
@Table(name = "contact")
public class Contact {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "page_id", nullable = false, updatable = false)
    private UUID pageId;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(length = 254)
    private String email;

    @Column(length = 20)
    private String phone;

    /** Texto exato de consentimento mostrado ao visitante, gerado no servidor. */
    @Column(name = "consent_text", nullable = false, length = 200)
    private String consentText;

    /** Momento do consentimento. */
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Contact() {}

    public Contact(UUID pageId, String name, String email, String phone, String consentText) {
        this.id = UUID.randomUUID();
        this.pageId = pageId;
        this.name = name;
        this.email = email;
        this.phone = phone;
        this.consentText = consentText;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getPageId() { return pageId; }
    public String getName() { return name; }
    public String getEmail() { return email; }
    public String getPhone() { return phone; }
    public String getConsentText() { return consentText; }
    public Instant getCreatedAt() { return createdAt; }
}
```

`backend/src/main/java/bio/ramo/api/contact/ContactRepository.java`:

```java
package bio.ramo.api.contact;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContactRepository extends JpaRepository<Contact, UUID> {
    List<Contact> findByPageIdOrderByCreatedAtDesc(UUID pageId);
    Optional<Contact> findByIdAndPageId(UUID id, UUID pageId);
    boolean existsByPageIdAndEmailIgnoreCase(UUID pageId, String email);
    boolean existsByPageIdAndPhone(UUID pageId, String phone);
}
```

`backend/src/main/java/bio/ramo/api/contact/dto/ContactDtos.java`:

```java
package bio.ramo.api.contact.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class ContactDtos {

    private ContactDtos() {}

    public record PublicContactRequest(
            @NotBlank(message = "é obrigatório") @Size(max = 80, message = "é longo demais") String name,
            @Email(message = "deve ser um e-mail válido") @Size(max = 254, message = "é longo demais") String email,
            @Size(max = 20, message = "é longo demais") String phone,
            Boolean consent,
            /** Honeypot: campo invisível para humanos; preenchido => bot (202 sem gravar). */
            @Size(max = 200) String website
    ) {}

    public record ContactResponse(
            String id,
            String name,
            String email,
            String phone,
            String consentText,
            Instant createdAt
    ) {}
}
```

- [ ] **Step 5: Service**

`backend/src/main/java/bio/ramo/api/contact/ContactService.java`:

```java
package bio.ramo.api.contact;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.contact.dto.ContactDtos.ContactResponse;
import bio.ramo.api.contact.dto.ContactDtos.PublicContactRequest;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ContactService {

    private final ContactRepository contacts;
    private final PageRepository pages;

    public ContactService(ContactRepository contacts, PageRepository pages) {
        this.contacts = contacts;
        this.pages = pages;
    }

    /** Texto canônico de consentimento — o mesmo mostrado no bloco público. */
    public static String consentText(Page page) {
        return "Autorizo " + page.getDisplayName()
                + " a guardar meu nome e contato para me enviar novidades."
                + " Posso pedir a exclusão quando quiser.";
    }

    // PLAN-GATE: Pro (até 2.000 contatos) / Negócios (ilimitado)
    @Transactional
    public void submit(Page page, PublicContactRequest req) {
        if (req.website() != null && !req.website().isBlank()) {
            return; // honeypot: bots preenchem; 202 idêntico, nada gravado
        }
        if (!Boolean.TRUE.equals(req.consent())) {
            throw ApiException.badRequest("É preciso autorizar o uso do contato para receber novidades.");
        }
        String email = normalizeEmail(req.email());
        String phone = normalizePhone(req.phone());
        if (email == null && phone == null) {
            throw ApiException.badRequest("Informe um WhatsApp ou um e-mail para receber as novidades.");
        }
        boolean jaExiste = (email != null && contacts.existsByPageIdAndEmailIgnoreCase(page.getId(), email))
                || (phone != null && contacts.existsByPageIdAndPhone(page.getId(), phone));
        if (jaExiste) {
            return; // já inscrito: 202 idêntico — a lista não é enumerável de fora
        }
        contacts.save(new Contact(page.getId(), req.name().trim(), email, phone, consentText(page)));
    }

    @Transactional(readOnly = true)
    public List<ContactResponse> list(UUID userId) {
        Page page = requireOwnPage(userId);
        return contacts.findByPageIdOrderByCreatedAtDesc(page.getId()).stream()
                .map(c -> new ContactResponse(c.getId().toString(), c.getName(), c.getEmail(),
                        c.getPhone(), c.getConsentText(), c.getCreatedAt()))
                .toList();
    }

    /** Exclusão a pedido (LGPD): o dono apaga o contato de vez. */
    @Transactional
    public void delete(UUID userId, UUID contactId) {
        Page page = requireOwnPage(userId);
        Contact contact = contacts.findByIdAndPageId(contactId, page.getId())
                .orElseThrow(() -> ApiException.notFound("Contato não encontrado."));
        contacts.delete(contact);
    }

    /** CSV para Excel BR: BOM UTF-8 + separador ';' + data no fuso da página. */
    @Transactional(readOnly = true)
    public byte[] exportCsv(UUID userId) {
        Page page = requireOwnPage(userId);
        ZoneId zone;
        try {
            zone = ZoneId.of(page.getOpenNow().getTimezone());
        } catch (Exception e) {
            zone = ZoneId.of("America/Sao_Paulo");
        }
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
        StringBuilder sb = new StringBuilder("\uFEFF"); // BOM UTF-8: Excel BR abre acentos corretamente
        sb.append("nome;email;telefone;consentimento;data\n");
        for (Contact c : contacts.findByPageIdOrderByCreatedAtDesc(page.getId())) {
            sb.append(csv(c.getName())).append(';')
              .append(csv(c.getEmail())).append(';')
              .append(csv(c.getPhone())).append(';')
              .append(csv(c.getConsentText())).append(';')
              .append(fmt.format(c.getCreatedAt().atZone(zone)))
              .append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private Page requireOwnPage(UUID userId) {
        return pages.findByUserId(userId)
                .orElseThrow(() -> ApiException.notFound("Página não encontrada."));
    }

    private static String normalizeEmail(String raw) {
        return (raw == null || raw.isBlank()) ? null : raw.trim().toLowerCase(Locale.ROOT);
    }

    private static String normalizePhone(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String digits = raw.replaceAll("\\D", "");
        if (digits.length() < 10 || digits.length() > 13) {
            throw ApiException.badRequest("Telefone inválido. Use DDD + número, como (11) 99999-0000.");
        }
        return digits;
    }

    private static String csv(String v) {
        if (v == null) return "";
        if (v.contains(";") || v.contains("\"") || v.contains("\n")) {
            return '"' + v.replace("\"", "\"\"") + '"';
        }
        return v;
    }
}
```

- [ ] **Step 6: Controller público + config da página**

`backend/src/main/java/bio/ramo/api/contact/PublicContactController.java`:

```java
package bio.ramo.api.contact;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.contact.dto.ContactDtos.PublicContactRequest;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PublicPageService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/pages")
public class PublicContactController {

    private final PublicPageService publicPageService;
    private final ContactService contactService;

    public PublicContactController(PublicPageService publicPageService, ContactService contactService) {
        this.publicPageService = publicPageService;
        this.contactService = contactService;
    }

    // Rate limit próprio: RateLimitService.allowContactSubmit (5/min por IP).
    @PostMapping("/{slug}/contacts")
    public ResponseEntity<Void> submit(@PathVariable String slug,
                                       @Valid @RequestBody PublicContactRequest req) {
        Page page = publicPageService.requirePublishedPage(slug);
        if (!page.isContactCaptureEnabled()) {
            // Indistinguível de slug inexistente: não revela se a página capta contatos.
            throw ApiException.notFound("Página não encontrada.");
        }
        contactService.submit(page, req);
        return ResponseEntity.accepted().build();
    }
}
```

Em `Page.java`, depois do embeddable `google`:

```java
    /** Bloco "Receber novidades" (captura de contatos). */
    @Column(name = "contact_capture_enabled", nullable = false)
    private boolean contactCaptureEnabled = false;
```

e junto dos getters/setters:

```java
    public boolean isContactCaptureEnabled() { return contactCaptureEnabled; }
    public void setContactCaptureEnabled(boolean v) { this.contactCaptureEnabled = v; }
```

Em `UpdatePageRequest`, adicionar `@Valid ContactCaptureInput contactCapture` como ÚLTIMO componente do record-mãe, e o record aninhado (junto de `GoogleInput`):

```java
    public record ContactCaptureInput(
            Boolean enabled) {}
```

Em `MyPageResponse`, adicionar `ContactCaptureDto contactCapture` como ÚLTIMO componente, e:

```java
    public record ContactCaptureDto(boolean enabled) {}
```

Em `PublicPageResponse`, adicionar `ContactCaptureDto contactCapture` como ÚLTIMO componente, e:

```java
    public record ContactCaptureDto(boolean enabled) {}
```

Em `PageService`:
- em `updateMyPage`, depois de `applyGoogle(page, req.google());`:

```java
        applyContactCapture(page, req.contactCapture());
```

- método novo (junto de `applyGoogle`):

```java
    // PLAN-GATE: Pro (até 2.000 contatos) / Negócios (ilimitado)
    private void applyContactCapture(Page page, UpdatePageRequest.ContactCaptureInput c) {
        if (c == null) return;
        if (c.enabled() != null) page.setContactCaptureEnabled(c.enabled());
    }
```

- em `toResponse`, adicionar como último argumento do construtor:

```java
                new MyPageResponse.ContactCaptureDto(page.isContactCaptureEnabled())
```

Em `PublicPageService.getBySlug`, adicionar como último argumento do construtor de `PublicPageResponse`:

```java
                new PublicPageResponse.ContactCaptureDto(page.isContactCaptureEnabled())
```

- [ ] **Step 7: Rate limit**

Em `RateLimitService` (mesmo padrão da T5): cache `contactBuckets` + método:

```java
    /** Envio de contato (bloco "Receber novidades"): 5 por minuto por IP. */
    public boolean allowContactSubmit(String ip) {
        return bucket(contactBuckets, ip, () -> newBucket(5, Duration.ofMinutes(1))).tryConsume(1);
    }
```

Em `RateLimitFilter`, ramo novo (junto do `isUnlock` da T5) + helper:

```java
        } else if (isContactSubmit(method, path)) {
            allowed = rateLimits.allowContactSubmit(ip);
```

```java
    private boolean isContactSubmit(String method, String path) {
        return "POST".equalsIgnoreCase(method)
                && path.startsWith("/api/v1/public/pages/")
                && path.endsWith("/contacts");
    }
```

- [ ] **Step 8: Seeder (QA manual da demo)**

Em `DevDataSeeder`: injetar `ContactRepository contacts` no construtor (import `bio.ramo.api.contact.Contact` e `bio.ramo.api.contact.ContactRepository`; import estático não — usar o service não: gerar o texto com `bio.ramo.api.contact.ContactService.consentText(page)`), e depois de `pages.save(page);` habilitar e semear:

```java
        page.setContactCaptureEnabled(true);
```

(mover a linha para ANTES de `pages.save(page)`) e, depois do save:

```java
        contacts.save(new Contact(page.getId(), "Ana Cliente", "ana@exemplo.com", null,
                bio.ramo.api.contact.ContactService.consentText(page)));
        contacts.save(new Contact(page.getId(), "Bruno Vizinho", null, "11988887777",
                bio.ramo.api.contact.ContactService.consentText(page)));
```

- [ ] **Step 9: Controller do painel + rodar tudo**

O teste desta task consulta `GET /my/contacts`, então o `MyContactController` completo nasce AQUI (a T9 é só a bateria de testes do painel).

`backend/src/main/java/bio/ramo/api/contact/MyContactController.java`:

```java
package bio.ramo.api.contact;

import bio.ramo.api.contact.dto.ContactDtos.ContactResponse;
import bio.ramo.api.security.CurrentUser;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/my/contacts")
public class MyContactController {

    private final ContactService contactService;

    public MyContactController(ContactService contactService) {
        this.contactService = contactService;
    }

    @GetMapping
    public List<ContactResponse> list() {
        return contactService.list(CurrentUser.id());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        contactService.delete(CurrentUser.id(), id);
    }

    /** CSV UTF-8 com BOM e ';' — abre no Excel BR com acentos corretos. */
    @GetMapping("/export")
    public ResponseEntity<byte[]> export() {
        byte[] csv = contactService.exportCsv(CurrentUser.id());
        return ResponseEntity.ok()
                .contentType(MediaType.valueOf("text/csv; charset=utf-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"contatos.csv\"")
                .body(csv);
    }
}
```

Run: `cd backend; .\mvnw.cmd test -Dtest=ContactCaptureIntegrationTest` → PASS
Run: `cd backend; .\mvnw.cmd verify` → BUILD SUCCESS

- [ ] **Step 10: Docs**

`docs/api-contrato.md`:
- No payload de `GET .../pages/{slug}`: bloco `"contactCapture": { "enabled": false }`.
- Nova seção depois do unlock:

```markdown
### `POST /api/v1/public/pages/{slug}/contacts` — bloco "Receber novidades" (LGPD).

Corpo: `{ "name": "...", "email": "...?", "phone": "...?", "consent": true, "website": "" }`.
`name` obrigatório (≤80); pelo menos UM entre `email`/`phone`; `consent` DEVE ser `true`
(o texto de consentimento canônico é gravado no servidor com o timestamp); `website` é
honeypot — humano não vê o campo; preenchido → 202 sem gravar. Duplicado (mesmo e-mail
ou telefone na página) → 202 idêntico. Telefone é normalizado para dígitos (10–13).
Captura desligada ou página inexistente → 404 idêntico. Rate limit: 5/min por IP → 429.
O IP do visitante NUNCA é armazenado (coerência com o analytics cookieless).
```

`docs/api-painel.md`:
- `PATCH /my/page`: bloco `contactCapture { enabled }`.
- `MyPageResponse`: campo `contactCapture: { enabled: boolean }`.
- Novas seções (depois de `GET /my/links/health`):

```markdown
### GET /my/contacts — JWT → 200 → `List<ContactResponse>`

`ContactResponse`: `{ id, name, email|null, phone|null (só dígitos), consentText, createdAt }`, mais recentes primeiro.

### DELETE /my/contacts/{id} — JWT → 204 (exclusão a pedido, LGPD)

404 idêntico para contato alheio/inexistente.

### GET /my/contacts/export — JWT → 200 → CSV

`text/csv; charset=utf-8`, BOM UTF-8, separador `;`, colunas `nome;email;telefone;consentimento;data`
(data `dd/MM/yyyy HH:mm` no fuso da página). `Content-Disposition: attachment; filename="contatos.csv"`.
```

- [ ] **Step 11: Commit**

```bash
git add backend/src/main/resources/db/migration/V14__captura_contatos.sql backend/src/main/java/bio/ramo/api/contact backend/src/main/java/bio/ramo/api/page/Page.java backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java backend/src/main/java/bio/ramo/api/page/dto/MyPageResponse.java backend/src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java backend/src/main/java/bio/ramo/api/page/PageService.java backend/src/main/java/bio/ramo/api/page/PublicPageService.java backend/src/main/java/bio/ramo/api/security/RateLimitService.java backend/src/main/java/bio/ramo/api/security/RateLimitFilter.java backend/src/main/java/bio/ramo/api/config/DevDataSeeder.java backend/src/test/java/bio/ramo/api/contact/ContactCaptureIntegrationTest.java docs/api-contrato.md docs/api-painel.md
git commit -m "feat: captura de contatos LGPD no backend (V14) — POST publico, painel e CSV"
```

---

### Task 9: Backend — testes do painel de contatos (isolamento, CSV, exclusão)

**Files:**
- Test: `backend/src/test/java/bio/ramo/api/contact/MyContactsIntegrationTest.java`

**Interfaces:**
- Consumes: endpoints `/my/contacts` (T8).
- Produces: cobertura de isolamento entre donos, CSV com BOM/`;`/acentos e exclusão em duas contas. (O controller já nasceu na T8 — esta task é só a bateria de testes do painel, que merece portão próprio de revisão.)

- [ ] **Step 1: Escrever os testes (falham se houver furo de isolamento)**

`backend/src/test/java/bio/ramo/api/contact/MyContactsIntegrationTest.java`:

```java
package bio.ramo.api.contact;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

// Painel de contatos: isolamento entre donos + CSV Excel BR. IP 10.77.0.15.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class MyContactsIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String tokenA;
    private String tokenB;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.15"); return request; };
    }

    private String registerAndLogin(String email, String slug, String name) throws Exception {
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"%s","displayName":"%s"}"""
                        .formatted(email, slug, name)));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        return mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @BeforeAll
    void setup() throws Exception {
        tokenA = registerAndLogin("donoa@exemplo.com", "donoa", "Açaí da Ana");
        tokenB = registerAndLogin("donob@exemplo.com", "donob", "Barbearia do Beto");
        for (String token : new String[]{tokenA, tokenB}) {
            mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"published\":true,\"contactCapture\":{\"enabled\":true}}"));
        }
        mvc.perform(post("/api/v1/public/pages/donoa/contacts").with(clientIp())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"Cliente da Ana — açaí & cia","email":"cliente@exemplo.com","consent":true,"website":""}"""));
    }

    @Test
    void donoSoVeOsProprosContatos() throws Exception {
        var deA = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk()).andReturn();
        assertThat(deA.getResponse().getContentAsString()).contains("cliente@exemplo.com");
        var deB = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk()).andReturn();
        assertThat(deB.getResponse().getContentAsString()).doesNotContain("cliente@exemplo.com");
    }

    @Test
    void excluirContatoAlheioDa404() throws Exception {
        var deA = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + tokenA)).andReturn();
        String id = mapper.readTree(deA.getResponse().getContentAsString()).get(0).get("id").asText();
        mvc.perform(delete("/api/v1/my/contacts/" + id).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());
        // o dono certo exclui de verdade
        mvc.perform(delete("/api/v1/my/contacts/" + id).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNoContent());
        var depois = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + tokenA)).andReturn();
        assertThat(depois.getResponse().getContentAsString()).doesNotContain("cliente@exemplo.com");
    }

    @Test
    void csvTemBomSeparadorPontoEVirgulaEAcentos() throws Exception {
        mvc.perform(post("/api/v1/public/pages/donob/contacts").with(clientIp())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"João; o Fiel","phone":"(41) 98888-0000","consent":true,"website":""}"""));
        var res = mvc.perform(get("/api/v1/my/contacts/export").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andReturn();
        byte[] body = res.getResponse().getContentAsByteArray();
        // BOM UTF-8
        assertThat(body[0] & 0xFF).isEqualTo(0xEF);
        assertThat(body[1] & 0xFF).isEqualTo(0xBB);
        assertThat(body[2] & 0xFF).isEqualTo(0xBF);
        String csv = new String(body, java.nio.charset.StandardCharsets.UTF_8);
        assertThat(csv).contains("nome;email;telefone;consentimento;data");
        assertThat(csv).contains("\"João; o Fiel\""); // ; no valor => aspas
        assertThat(csv).contains("41988880000");
        assertThat(res.getResponse().getHeader("Content-Disposition")).contains("contatos.csv");
    }
}
```

- [ ] **Step 2: Rodar**

Run: `cd backend; .\mvnw.cmd test -Dtest=MyContactsIntegrationTest` → PASS (se falhar, é bug real da T8 — corrigir lá).
Run: `cd backend; .\mvnw.cmd verify` → BUILD SUCCESS

- [ ] **Step 3: Commit**

```bash
git add backend/src/test/java/bio/ramo/api/contact/MyContactsIntegrationTest.java
git commit -m "test: isolamento e CSV do painel de contatos"
```

---

### Task 10: Página pública — bloco "Receba novidades" (ContactCapture)

**Files:**
- Modify: `frontend/src/types/page.ts`
- Modify: `frontend/src/api/client.ts`
- Create: `frontend/src/components/ContactCapture/ContactCapture.tsx`
- Create: `frontend/src/components/ContactCapture/ContactCapture.css`
- Create: `frontend/src/components/ContactCapture/ContactCapture.test.tsx`
- Modify: `frontend/src/components/PageRenderer/PageRenderer.tsx`
- Modify: `frontend/src/pages/PublicPage.tsx`
- Modify: `frontend/src/utils/adminPreviewMapper.ts`

**Interfaces:**
- Consumes: `contactCapture.enabled` do payload público e `POST .../contacts` (T8).
- Produces: `PublicPageData.contactCapture?: { enabled: boolean }`; `submitContact(slug, payload)` em `client.ts` com `interface ContactSubmission`; prop `onSubmitContact?: (payload: ContactSubmission) => Promise<void>` no `PageRenderer` (ausente no preview → sucesso local sem rede). A T11 liga o toggle; a T12 lista os contatos.

- [ ] **Step 1: Testes que falham**

`frontend/src/components/ContactCapture/ContactCapture.test.tsx`:

```tsx
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ContactCapture } from './ContactCapture';

afterEach(cleanup);

function fill(nome: string, whats?: string, email?: string) {
  fireEvent.change(screen.getByLabelText(/nome/i), { target: { value: nome } });
  if (whats) fireEvent.change(screen.getByLabelText(/whatsapp/i), { target: { value: whats } });
  if (email) fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: email } });
}

describe('ContactCapture', () => {
  it('checkbox de consentimento começa DESMARCADO e sem ele não envia', async () => {
    const onSubmit = vi.fn();
    render(<ContactCapture displayName="Café Jardim" onSubmit={onSubmit} />);
    const consent = screen.getByRole('checkbox', { name: /autorizo café jardim/i });
    expect((consent as HTMLInputElement).checked).toBe(false);
    fill('Ana', '(11) 99999-0001');
    fireEvent.click(screen.getByRole('button', { name: /quero receber/i }));
    await waitFor(() => expect(screen.getByText(/é preciso autorizar/i)).toBeTruthy());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('exige pelo menos um contato (WhatsApp ou e-mail)', async () => {
    const onSubmit = vi.fn();
    render(<ContactCapture displayName="Café Jardim" onSubmit={onSubmit} />);
    fill('Ana');
    fireEvent.click(screen.getByRole('checkbox', { name: /autorizo/i }));
    fireEvent.click(screen.getByRole('button', { name: /quero receber/i }));
    await waitFor(() => expect(screen.getByText(/informe um whatsapp ou um e-mail/i)).toBeTruthy());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('envia com honeypot vazio e mostra o estado de sucesso', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<ContactCapture displayName="Café Jardim" onSubmit={onSubmit} />);
    fill('Ana', '(11) 99999-0001');
    fireEvent.click(screen.getByRole('checkbox', { name: /autorizo/i }));
    fireEvent.click(screen.getByRole('button', { name: /quero receber/i }));
    await waitFor(() => expect(screen.getByText(/pronto/i)).toBeTruthy());
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Ana',
      phone: '(11) 99999-0001',
      email: undefined,
      consent: true,
      website: '',
    });
  });

  it('honeypot fica fora da árvore de acessibilidade', () => {
    const { container } = render(<ContactCapture displayName="Café Jardim" onSubmit={vi.fn()} />);
    const hp = container.querySelector('.contact-capture__hp');
    expect(hp?.getAttribute('aria-hidden')).toBe('true');
  });

  it('sem onSubmit (preview do painel) mostra sucesso local sem rede', async () => {
    render(<ContactCapture displayName="Café Jardim" />);
    fill('Ana', '(11) 99999-0001');
    fireEvent.click(screen.getByRole('checkbox', { name: /autorizo/i }));
    fireEvent.click(screen.getByRole('button', { name: /quero receber/i }));
    await waitFor(() => expect(screen.getByText(/pronto/i)).toBeTruthy());
  });

  it('erro da API aparece como mensagem gentil', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('Telefone inválido. Use DDD + número, como (11) 99999-0000.'));
    render(<ContactCapture displayName="Café Jardim" onSubmit={onSubmit} />);
    fill('Ana', '123');
    fireEvent.click(screen.getByRole('checkbox', { name: /autorizo/i }));
    fireEvent.click(screen.getByRole('button', { name: /quero receber/i }));
    await waitFor(() => expect(screen.getByText(/telefone inválido/i)).toBeTruthy());
  });
});
```

- [ ] **Step 2: Rodar para ver falhar**

Run: `cd frontend; npm test` → FAIL.

- [ ] **Step 3: Tipos + client**

Em `frontend/src/types/page.ts`, antes de `PublicPageData`:

```ts
export interface ContactCapturePublic {
  enabled: boolean;
}
```

e em `PublicPageData`, depois de `google`:

```ts
  contactCapture?: ContactCapturePublic;
```

Em `frontend/src/api/client.ts`, ao final:

```ts
export interface ContactSubmission {
  name: string;
  email?: string;
  phone?: string;
  consent: boolean;
  /** Honeypot — sempre '' para humanos. */
  website: string;
}

/** Envia um contato para o bloco "Receber novidades". Lança Error com o detail da API. */
export async function submitContact(slug: string, payload: ContactSubmission): Promise<void> {
  const res = await fetch(`${API_URL}/api/v1/public/pages/${encodeURIComponent(slug)}/contacts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail: string | undefined;
    try {
      detail = ((await res.json()) as { detail?: string }).detail;
    } catch {
      /* corpo não-JSON */
    }
    throw new Error(detail ?? 'Não deu para enviar agora. Tente de novo em instantes.');
  }
}
```

- [ ] **Step 4: Componente**

`frontend/src/components/ContactCapture/ContactCapture.tsx`:

```tsx
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { ContactSubmission } from '../../api/client';
import './ContactCapture.css';

interface ContactCaptureProps {
  displayName: string;
  /** Envio real (página pública). Ausente no preview do painel → sucesso local, sem rede. */
  onSubmit?: (payload: ContactSubmission) => Promise<void>;
}

/**
 * Bloco "Receba novidades" (LGPD): finalidade declarada, consentimento
 * explícito NÃO pré-marcado (o texto exato + timestamp ficam registrados no
 * servidor), honeypot em vez de CAPTCHA e nenhum IP armazenado.
 */
export function ContactCapture({ displayName, onSubmit }: ContactCaptureProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(''); // honeypot
  const [erro, setErro] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const nameId = useId();
  const phoneId = useId();
  const emailId = useId();
  const consentId = useId();

  const consentText = `Autorizo ${displayName} a guardar meu nome e contato para me enviar novidades. Posso pedir a exclusão quando quiser.`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setErro(null);
    if (!name.trim()) {
      setErro('Conta pra gente o seu nome.');
      return;
    }
    if (!phone.trim() && !email.trim()) {
      setErro('Informe um WhatsApp ou um e-mail para receber as novidades.');
      return;
    }
    if (!consent) {
      setErro('É preciso autorizar o uso do contato para se inscrever.');
      return;
    }
    const payload: ContactSubmission = {
      name: name.trim(),
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      consent: true,
      website,
    };
    if (!onSubmit) {
      setDone(true); // preview do painel: sem rede
      return;
    }
    setPending(true);
    try {
      await onSubmit(payload);
      setDone(true);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não deu para enviar agora. Tente de novo em instantes.');
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <section className="contact-capture" aria-label="Receba novidades">
        <p className="contact-capture__sucesso">Pronto! Você vai receber as novidades. 🌿</p>
        <p className="contact-capture__lgpd">
          Seus dados ficam só com {displayName} — peça a exclusão quando quiser.
        </p>
      </section>
    );
  }

  return (
    <section className="contact-capture" aria-label="Receba novidades">
      <h2 className="contact-capture__title">Receba novidades</h2>
      <p className="contact-capture__finalidade">
        Deixe seu contato para receber novidades de {displayName}.
      </p>
      <form className="contact-capture__form" onSubmit={submit} noValidate>
        <div className="contact-capture__field">
          <label htmlFor={nameId}>Nome</label>
          <input id={nameId} value={name} maxLength={80} autoComplete="name"
            onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="contact-capture__field">
          <label htmlFor={phoneId}>WhatsApp</label>
          <input id={phoneId} type="tel" value={phone} maxLength={20} autoComplete="tel"
            placeholder="(11) 99999-0000" onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="contact-capture__field">
          <label htmlFor={emailId}>E-mail</label>
          <input id={emailId} type="email" value={email} maxLength={254} autoComplete="email"
            placeholder="voce@exemplo.com" onChange={(e) => setEmail(e.target.value)} />
        </div>
        <p className="contact-capture__ou">Basta um dos dois — WhatsApp ou e-mail.</p>
        <div className="contact-capture__hp" aria-hidden="true">
          <label htmlFor="cc-website" tabIndex={-1}>Não preencha este campo</label>
          <input id="cc-website" name="website" tabIndex={-1} autoComplete="off"
            value={website} onChange={(e) => setWebsite(e.target.value)} />
        </div>
        <label className="contact-capture__consent" htmlFor={consentId}>
          <input id={consentId} type="checkbox" checked={consent}
            onChange={(e) => setConsent(e.target.checked)} />
          <span>{consentText}</span>
        </label>
        {erro ? (
          <p className="contact-capture__erro" role="alert">{erro}</p>
        ) : null}
        <button type="submit" className="contact-capture__btn" disabled={pending}>
          {pending ? 'Enviando…' : 'Quero receber'}
        </button>
      </form>
    </section>
  );
}
```

`frontend/src/components/ContactCapture/ContactCapture.css`:

```css
.contact-capture {
  width: 100%;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-link);
  padding: var(--space-4);
  color: var(--card-text, var(--color-text));
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.contact-capture__title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
}

.contact-capture__finalidade,
.contact-capture__ou,
.contact-capture__lgpd {
  margin: 0;
  font-size: 0.85rem;
  opacity: 0.8;
}

.contact-capture__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.contact-capture__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.contact-capture__field label {
  font-size: 0.8rem;
  opacity: 0.75;
}

.contact-capture__field input {
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: calc(var(--radius-link) * 0.6);
  background: transparent;
  color: inherit;
  font: inherit;
}

.contact-capture__field input:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 1px;
}

/* Honeypot: invisível para humanos, presente para bots. */
.contact-capture__hp {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}

.contact-capture__consent {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  font-size: 0.85rem;
  cursor: pointer;
}

.contact-capture__consent input {
  margin-top: 2px;
  accent-color: var(--color-accent);
}

.contact-capture__erro {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-accent);
}

.contact-capture__sucesso {
  margin: 0;
  font-weight: 600;
}

.contact-capture__btn {
  align-self: flex-start;
  padding: 0.6rem 1.25rem;
  border: 0;
  border-radius: calc(var(--radius-link) * 0.6);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.contact-capture__btn:disabled {
  opacity: 0.6;
  cursor: default;
}
```

- [ ] **Step 5: Renderer + página + preview**

`PageRenderer.tsx` — imports:

```tsx
import { ContactCapture } from '../ContactCapture/ContactCapture';
import type { ContactSubmission } from '../../api/client';
```

Prop nova na interface:

```tsx
  /** Envio do bloco "Receba novidades". Omitido no preview do painel (sucesso local). */
  onSubmitContact?: (payload: ContactSubmission) => Promise<void>;
```

No JSX, DEPOIS do `</div>` de `ramo-column__utilities` e ANTES de `<SocialIcons ...>`:

```tsx
        {data.contactCapture?.enabled ? (
          <ContactCapture displayName={data.displayName} onSubmit={onSubmitContact} />
        ) : null}
```

`PublicPage.tsx` — import `submitContact` e tipo:

```tsx
import { fetchPublicPage, submitContact, trackClick, trackView, unlockLink } from '../api/client';
import type { ContactSubmission } from '../api/client';
```

handler + prop:

```tsx
  function handleSubmitContact(payload: ContactSubmission) {
    return submitContact(data.slug, payload);
  }
```

`<PageRenderer ... onSubmitContact={handleSubmitContact} />`.

`adminPreviewMapper.ts` — no objeto de retorno, depois de `google: ...`:

```ts
    contactCapture: { enabled: page.contactCapture.enabled },
```

(o tipo `MyPageResponse.contactCapture` chega na T11 — se o type-check reclamar, executar T11 em seguida e mover esta linha para lá; preferência: T11 logo depois.)

- [ ] **Step 6: Rodar tudo**

Run: `cd frontend; npm test` → PASS. `npm run build` → OK. `npm run lint` → OK.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/types/page.ts frontend/src/api/client.ts frontend/src/components/ContactCapture frontend/src/components/PageRenderer/PageRenderer.tsx frontend/src/pages/PublicPage.tsx frontend/src/utils/adminPreviewMapper.ts
git commit -m "feat: bloco 'Receba novidades' com consentimento LGPD na pagina publica"
```

---

### Task 11: Painel — card "Captura de contatos" na ExtrasSection

**Files:**
- Modify: `frontend/src/types/admin.ts`
- Modify: `frontend/src/components/admin/sections/ExtrasSection.tsx`
- Modify: `frontend/src/pages/admin/EditorPage.tsx`
- Test: `frontend/src/components/admin/sections/ExtrasSection.test.tsx` (casos novos)

**Interfaces:**
- Consumes: `contactCapture` do `MyPageResponse`/PATCH (T8).
- Produces: `MyPageResponse.contactCapture: { enabled: boolean }` e `UpdatePageRequest.contactCapture?: { enabled?: boolean }` nos tipos; `ContactCaptureSlice { enabled: boolean }` exportado da ExtrasSection; autosave novo no EditorPage.

- [ ] **Step 1: Testes que falham**

Adicionar em `ExtrasSection.test.tsx` (seguir o padrão de props do arquivo — adicionar as props novas obrigatórias ao helper de render com defaults):

```tsx
  it('toggle da captura de contatos dispara onContactCaptureChange', () => {
    const onContactCaptureChange = vi.fn();
    renderExtras({ onContactCaptureChange });
    fireEvent.click(screen.getByRole('checkbox', { name: /mostrar bloco "receba novidades"/i }));
    expect(onContactCaptureChange).toHaveBeenCalledWith({ enabled: true });
  });
```

- [ ] **Step 2: Rodar para ver falhar**

Run: `cd frontend; npm test` → FAIL.

- [ ] **Step 3: Tipos**

Em `types/admin.ts`:
- Interface nova (junto de `MyGoogle`):

```ts
export interface MyContactCapture {
  enabled: boolean;
}
```

- `MyPageResponse`: depois de `google`, adicionar `contactCapture: MyContactCapture;`
- `UpdatePageRequest`: depois de `google`, adicionar `contactCapture?: { enabled?: boolean };`

- [ ] **Step 4: ExtrasSection**

Exportar o slice e as props:

```ts
export interface ContactCaptureSlice {
  enabled: boolean;
}
```

Em `ExtrasSectionProps`:

```ts
  contactCapture: ContactCaptureSlice;
  onContactCaptureChange: (patch: Partial<ContactCaptureSlice>) => void;
  contactCaptureStatus: SaveStatus;
  onRetryContactCapture: () => void;
```

Card novo no JSX, depois do card do Google e antes do de redes sociais:

```tsx
      <div className="adm-card adm-panel">
        <div className="section-header">
          <div>
            <h2 className="adm-section-title">Captura de contatos</h2>
            <p className="adm-section-help">
              O visitante deixa nome e WhatsApp ou e-mail, com consentimento registrado (LGPD).
              Veja, exporte ou exclua na aba Contatos.
            </p>
          </div>
          <SaveIndicator status={props.contactCaptureStatus} onRetry={props.onRetryContactCapture} />
        </div>
        {/* PLAN-GATE: Pro (até 2.000 contatos) / Negócios (ilimitado) */}
        <label className="adm-toggle">
          <input
            type="checkbox"
            checked={props.contactCapture.enabled}
            onChange={(e) => props.onContactCaptureChange({ enabled: e.target.checked })}
          />
          <span>Mostrar bloco "Receba novidades" na página</span>
        </label>
      </div>
```

- [ ] **Step 5: EditorPage**

Import do tipo: adicionar `ContactCaptureSlice` ao import de tipos da ExtrasSection.

Slice + autosave (depois do bloco do Google):

```tsx
  // ---- Extras: captura de contatos ----
  const contactCaptureSlice: ContactCaptureSlice = page
    ? { enabled: page.contactCapture.enabled }
    : { enabled: false };

  const contactCaptureSave = useAutosave(
    contactCaptureSlice,
    async (v) => {
      const updated = await api.patchMyPage({ contactCapture: { enabled: v.enabled } });
      setPage((p) => (p ? { ...p, contactCapture: updated.contactCapture } : updated));
    },
    { enabled: ready },
  );

  function updateContactCapture(patch: Partial<ContactCaptureSlice>) {
    if (!page) return;
    setPage({ ...page, contactCapture: { ...page.contactCapture, ...patch } });
  }
```

Adicionar `contactCaptureSave.status` em `combineStatus(...)`, o retry em `retryAll()`, e as props no `<ExtrasSection ...>`:

```tsx
                contactCapture={contactCaptureSlice}
                onContactCaptureChange={updateContactCapture}
                contactCaptureStatus={contactCaptureSave.status}
                onRetryContactCapture={contactCaptureSave.retry}
```

(Se a linha do `adminPreviewMapper` ficou pendente na T10, o type-check passa a valer agora — garantir que compila.)

- [ ] **Step 6: Rodar tudo**

Run: `cd frontend; npm test` → PASS. `npm run build` → OK. `npm run lint` → OK.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/types/admin.ts frontend/src/components/admin/sections/ExtrasSection.tsx frontend/src/components/admin/sections/ExtrasSection.test.tsx frontend/src/pages/admin/EditorPage.tsx
git commit -m "feat: toggle de captura de contatos nos Extras do painel"
```

---

### Task 12: Painel — página /painel/contatos (lista, busca, exclusão, CSV)

**Files:**
- Modify: `frontend/src/types/admin.ts`
- Modify: `frontend/src/api/adminClient.ts`
- Create: `frontend/src/pages/admin/ContactsPage.tsx`
- Create: `frontend/src/pages/admin/ContactsPage.css`
- Create: `frontend/src/pages/admin/ContactsPage.test.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/admin/AppShell/AppShell.tsx`

**Interfaces:**
- Consumes: `GET/DELETE /my/contacts`, `GET /my/contacts/export` (T8).
- Produces: rota `/painel/contatos` + item "Contatos" na navegação; `ContactResponse` no `types/admin.ts`; `getContacts()`, `deleteContact(id)`, `fetchContactsCsv(): Promise<Blob>` no `adminClient`.

- [ ] **Step 1: Testes que falham**

`frontend/src/pages/admin/ContactsPage.test.tsx`:

```tsx
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as api from '../../api/adminClient';
import { ContactsPage } from './ContactsPage';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const CONTATOS = [
  { id: 'c1', name: 'Ana', email: 'ana@exemplo.com', phone: null, consentText: 'Autorizo…', createdAt: '2026-07-13T12:00:00Z' },
  { id: 'c2', name: 'Bruno', email: null, phone: '11988887777', consentText: 'Autorizo…', createdAt: '2026-07-12T12:00:00Z' },
];

describe('ContactsPage', () => {
  it('lista os contatos e filtra pela busca', async () => {
    vi.spyOn(api, 'getContacts').mockResolvedValue(CONTATOS);
    render(<ContactsPage />);
    await waitFor(() => expect(screen.getByText('Ana')).toBeTruthy());
    expect(screen.getByText('Bruno')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/buscar/i), { target: { value: 'ana' } });
    expect(screen.queryByText('Bruno')).toBeNull();
    expect(screen.getByText('Ana')).toBeTruthy();
  });

  it('exclui com confirmação em duas etapas', async () => {
    vi.spyOn(api, 'getContacts').mockResolvedValue(CONTATOS);
    const del = vi.spyOn(api, 'deleteContact').mockResolvedValue(undefined);
    render(<ContactsPage />);
    await waitFor(() => expect(screen.getByText('Ana')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /excluir "ana"/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirmar/i }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('c1'));
    expect(screen.queryByText('Ana')).toBeNull();
  });

  it('estado vazio orienta a ativar a captura', async () => {
    vi.spyOn(api, 'getContacts').mockResolvedValue([]);
    render(<ContactsPage />);
    await waitFor(() => expect(screen.getByText(/nenhum contato ainda/i)).toBeTruthy());
  });
});
```

- [ ] **Step 2: Rodar para ver falhar**

Run: `cd frontend; npm test` → FAIL.

- [ ] **Step 3: Tipos + adminClient**

Em `types/admin.ts` (seção "Analytics e saúde" ou nova seção "Contatos"):

```ts
// ---- Contatos (captura LGPD) ----

export interface ContactResponse {
  id: string;
  name: string;
  email: string | null;
  /** Só dígitos (normalizado no backend). */
  phone: string | null;
  consentText: string;
  createdAt: string;
}
```

Em `adminClient.ts`, ao final (antes dos helpers de URL):

```ts
// ---- Contatos ----

export function getContacts(): Promise<ContactResponse[]> {
  return request('/my/contacts');
}

export function deleteContact(id: string): Promise<void> {
  return request(`/my/contacts/${id}`, { method: 'DELETE' });
}

/** Baixa o CSV de contatos (blob) — com o mesmo retry único de refresh do request(). */
export async function fetchContactsCsv(): Promise<Blob> {
  async function doFetch(): Promise<Response> {
    return fetch(`${BASE}/my/contacts/export`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${currentToken ?? ''}` },
    });
  }
  let res = await doFetch();
  if (res.status === 401) {
    const newToken = await refreshToken();
    if (newToken) res = await doFetch();
  }
  if (!res.ok) {
    throw new ApiError(res.status, await parseProblem(res), `Erro inesperado (${res.status}).`);
  }
  return res.blob();
}
```

(adicionar `ContactResponse` ao import de tipos do arquivo).

- [ ] **Step 4: ContactsPage**

`frontend/src/pages/admin/ContactsPage.tsx`:

```tsx
import { useEffect, useId, useState } from 'react';
import * as api from '../../api/adminClient';
import type { ContactResponse } from '../../types/admin';
import './ContactsPage.css';

function formatContato(c: ContactResponse): string {
  const parts = [];
  if (c.phone) parts.push(c.phone.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3'));
  if (c.email) parts.push(c.email);
  return parts.join(' · ');
}

function formatData(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** /painel/contatos — contatos captados pelo bloco "Receba novidades" (LGPD). */
export function ContactsPage() {
  const [contacts, setContacts] = useState<ContactResponse[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const buscaId = useId();

  useEffect(() => {
    let cancelled = false;
    api.getContacts()
      .then((list) => { if (!cancelled) setContacts(list); })
      .catch(() => { if (!cancelled) setErro('Não deu para carregar os contatos.'); });
    return () => { cancelled = true; };
  }, []);

  async function excluir(id: string) {
    try {
      await api.deleteContact(id);
      setContacts((list) => (list ? list.filter((c) => c.id !== id) : list));
      setConfirming(null);
    } catch {
      setErro('Não deu para excluir. Tente de novo.');
    }
  }

  async function exportar() {
    setExportando(true);
    try {
      const blob = await api.fetchContactsCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'contatos.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setErro('Não deu para exportar. Tente de novo.');
    } finally {
      setExportando(false);
    }
  }

  const filtrados = (contacts ?? []).filter((c) => {
    const q = busca.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q)
      || (c.email ?? '').toLowerCase().includes(q)
      || (c.phone ?? '').includes(q.replace(/\D/g, '') || q);
  });

  if (erro && !contacts) {
    return <div className="adm-empty"><p>{erro}</p></div>;
  }
  if (!contacts) {
    return <p className="adm-help">Carregando contatos…</p>;
  }

  return (
    <div className="contacts-page">
      <div className="adm-page-header">
        <h1 className="adm-screen-title">Contatos</h1>
        {contacts.length > 0 ? (
          <button type="button" className="adm-btn adm-btn--secondary" onClick={exportar} disabled={exportando}>
            {exportando ? 'Exportando…' : 'Exportar CSV'}
          </button>
        ) : null}
      </div>
      <p className="adm-help">
        Contatos deixados no bloco "Receba novidades", com o texto e a data do consentimento (LGPD).
        Exclua a pedido do visitante — a exclusão é definitiva.
      </p>

      {contacts.length === 0 ? (
        <div className="adm-empty">
          <p>Nenhum contato ainda. Ative a captura em Editor → Extras → Captura de contatos.</p>
        </div>
      ) : (
        <>
          <div className="adm-field contacts-page__busca">
            <label className="adm-label" htmlFor={buscaId}>Buscar</label>
            <input id={buscaId} className="adm-input" placeholder="nome, e-mail ou telefone"
              value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          {erro ? <p className="adm-error-text">{erro}</p> : null}
          <ul className="contacts-page__list">
            {filtrados.map((c) => (
              <li key={c.id} className="contacts-page__item adm-card">
                <div className="contacts-page__info">
                  <strong>{c.name}</strong>
                  <span className="contacts-page__contato">{formatContato(c)}</span>
                  <span className="contacts-page__meta">
                    Consentiu em {formatData(c.createdAt)} — "{c.consentText}"
                  </span>
                </div>
                {confirming === c.id ? (
                  <span className="contacts-page__confirm">
                    <span>Excluir de vez?</span>
                    <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => excluir(c.id)}>
                      Confirmar
                    </button>
                    <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setConfirming(null)}>
                      Cancelar
                    </button>
                  </span>
                ) : (
                  <button type="button" className="adm-btn adm-btn--icon adm-btn--sm"
                    aria-label={`Excluir "${c.name}"`} onClick={() => setConfirming(c.id)}>
                    🗑
                  </button>
                )}
              </li>
            ))}
            {filtrados.length === 0 ? (
              <li className="adm-help">Nada encontrado para "{busca}".</li>
            ) : null}
          </ul>
        </>
      )}
    </div>
  );
}
```

`frontend/src/pages/admin/ContactsPage.css`:

```css
.contacts-page {
  display: flex;
  flex-direction: column;
  gap: var(--adm-space-3, 12px);
  max-width: 720px;
}

.contacts-page__busca {
  max-width: 320px;
}

.contacts-page__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--adm-space-2, 8px);
}

.contacts-page__item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--adm-space-3, 12px);
}

.contacts-page__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.contacts-page__contato {
  font-size: 0.9rem;
}

.contacts-page__meta {
  font-size: 0.8rem;
  opacity: 0.7;
}

.contacts-page__confirm {
  display: inline-flex;
  align-items: center;
  gap: var(--adm-space-2, 8px);
  white-space: nowrap;
}
```

> Se `--adm-space-*` não existirem em `admin.css`, usar os valores fixos (8px/12px) — conferir os tokens reais do arquivo antes.

- [ ] **Step 5: Rota + navegação**

`App.tsx` — import `ContactsPage` e rota nova dentro de `/painel`:

```tsx
import { ContactsPage } from './pages/admin/ContactsPage';
```

```tsx
          <Route path="contatos" element={<ContactsPage />} />
```

`AppShell.tsx` — item novo em `NAV_ITEMS` (depois de Métricas):

```tsx
  { to: '/painel/contatos', label: 'Contatos', icon: ContactsIcon, end: false },
```

e o ícone (junto dos demais):

```tsx
function ContactsIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <path d="M16 8h5M16 12h5" />
    </svg>
  );
}
```

- [ ] **Step 6: Rodar tudo**

Run: `cd frontend; npm test` → PASS. `npm run build` → OK. `npm run lint` → OK.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/types/admin.ts frontend/src/api/adminClient.ts frontend/src/pages/admin/ContactsPage.tsx frontend/src/pages/admin/ContactsPage.css frontend/src/pages/admin/ContactsPage.test.tsx frontend/src/App.tsx frontend/src/components/admin/AppShell/AppShell.tsx
git commit -m "feat: pagina de contatos no painel com busca, exclusao e exportacao CSV"
```

---

### Task 13: Fechamento da fase — verificação completa, docs e QA manual

**Files:**
- Modify: `docs/proximos-passos.md`
- Modify: `.superpowers/sdd/progress.md` (ledger)

- [ ] **Step 1: Suites completas**

Run: `cd backend; .\mvnw.cmd verify` → BUILD SUCCESS (todos os testes).
Run: `cd frontend; npm test` → PASS; `npm run build` → OK; `npm run lint` → OK.

- [ ] **Step 2: QA manual de ponta a ponta (conta demo)**

Subir `cd backend; .\mvnw.cmd spring-boot:run` e `cd frontend; npm run dev`. Com `demo@cafejardim.com.br` / `cafejardim123`:

1. **Embed**: criar link do YouTube no painel → toggle "Mostrar como player" → em `/cafejardim`, conferir na aba Network que NADA é carregado de youtube/google antes do toque; tocar → vídeo toca inline. Repetir com URL do Maps (pin certo).
2. **Lock**: proteger um link com código → no DevTools, conferir que a URL NÃO aparece no JSON público; código errado → "Código não confere."; código certo → abre em nova aba; 6 tentativas seguidas → 429 com Problem Details pt-BR.
3. **Contatos**: bloco "Receba novidades" visível (o seed já ativa); enviar com consentimento → sucesso; conferir em /painel/contatos (com os 2 contatos do seed + o novo); exportar CSV → abrir no Excel/LibreOffice e conferir acentos; excluir um contato (duas etapas).
4. **Preview do painel**: cartão bloqueado abre direto; captura mostra sucesso local; embed funciona.
5. **`prefers-reduced-motion`**: nenhuma animação nova; embed não faz autoplay.

Registrar os resultados no summary. Pendências físicas que não bloqueiam (ex.: testar num celular real) → anotar no ledger.

- [ ] **Step 3: Nota de privacidade dos embeds no site**

Em `frontend/src/pages/marketing/HelpPage.tsx`, adicionar uma entrada de FAQ (seguindo o formato das entradas existentes):

- Pergunta: "Vídeos e mapas embutidos carregam algo do YouTube/Google?"
- Resposta: "Só depois do toque do visitante. A página não carrega nada de terceiros sozinha — o player usa youtube-nocookie.com e o mapa só entra quando alguém toca nele. É o mesmo cuidado do nosso analytics sem cookies."

Rodar `npm test`, `npm run build` e commitar junto do Step 5 (`git add frontend/src/pages/marketing/HelpPage.tsx ...`).

- [ ] **Step 4: Docs de roadmap**

Em `docs/proximos-passos.md`: marcar a Fase 3 como concluída (embeds, lock, captura), registrar os adiados (arquivar link; cartão digital/Wallet — reavaliar interesse antes de qualquer custo) e o gate futuro de billing nos `// PLAN-GATE` novos.

- [ ] **Step 5: Ledger**

Adicionar seção "Ledger — Fase 3 alterações médias" em `.superpowers/sdd/progress.md` com o resultado por tarefa (mesmo formato da Fase 2).

- [ ] **Step 6: Commit + decisão de integração**

```bash
git add frontend/src/pages/marketing/HelpPage.tsx docs/proximos-passos.md .superpowers/sdd/progress.md
git commit -m "docs: fase 3 da analise competitiva concluida (arquivar e cartao digital adiados)"
```

Depois, com o dono: push da branch + PR para `main` (skill `superpowers:finishing-a-development-branch`). **Não fazer push sem aprovação.**
