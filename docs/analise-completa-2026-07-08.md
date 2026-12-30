# Ramo — Análise completa (backend, frontend, produto)

**Data:** 2026-07-08
**Escopo:** todo o monorepo — `backend/` (Spring Boot), `frontend/` (React) e o produto.
**Método:** 7 auditorias paralelas, read-only, orquestradas (superpowers · dispatching-parallel-agents), em domínios independentes: bugs de backend, segurança (delta), arquitetura/testes/ops, bugs/performance de frontend, acessibilidade/UX, design visual, e produto/diferenciais. Cada achado está ancorado em `arquivo:linha`.
**Nota:** nada foi implementado; nenhum arquivo de código foi alterado. Este documento é o entregável.

---

## Sumário executivo

**Postura geral: base de alta qualidade, madura para o estágio.** Os auditores convergiram nisto: segurança sólida (0 High/Critical em aberto desde a auditoria de 06/07 — BCrypt 12, refresh opaco com rotação/detecção de reuso, dupla sanitização de URL, SSRF guard, CSP restritiva, ownership uniforme), autosave cuidadoso (resiste a StrictMode), motor de temas com correção automática de contraste, e disciplina de teste real onde existe. A validação do **código novo** de personalização foi confirmada segura (sem XSS armazenado, sem mass-assignment, sem ReDoS, sem SSRF server-side novo).

O que a varredura encontrou divide-se em três blocos:

1. **Poucos bugs reais que valem corrigir antes de crescer a base** — sobretudo perda silenciosa de dados no autosave (FE-1), colisão de ordem de links (B-03), analytics no fuso errado (B-02/A-07), e "fecha à meia-noite" rejeitado (B-05, atinge bares/restaurantes, o público central).
2. **Hardening e elevação** — 1 novo risco de segurança médio (F-025), N+1 + falta de cache na rota mais quente (A-04/A-05), lacunas de acessibilidade que afetam o compartilhamento e o teclado (AX-01/02/04/05), e dívida de design system (paleta fraturada, tipografia anêmica, o Caule subutilizado).
3. **Diferenciação de produto** — o Ramo já tem uma tese forte (foco em estabelecimentos + PIX/WhatsApp/Aberto agora); há oportunidades de alto ROI e baixo custo para torná-lo "mais completo e com mais diferenciais".

### Contagem por área

| Área | Achados | Destaques |
|---|---|---|
| Backend — bugs | 7 (B-01..B-07) | B-03 colisão de posição, B-02 fuso analytics, B-01 race dedup |
| Backend — segurança (delta) | 2 novos (F-025/F-026) + verificação de 14 residuais | F-025 bypass de rate limit; F-006 confirmado corrigido |
| Backend — arquitetura/testes/ops | 17 (A-01..A-17) + 10 gaps de teste | A-08 prod-readiness, A-04 N+1, A-01 duplicação de tema |
| Frontend — bugs/performance | 9 (FE-1..FE-9) | FE-1 perda de dados, FE-2 Caule, FE-3/FE-4 drift do preview |
| Frontend — acessibilidade/UX | 17 (AX-01..AX-17) | AX-01 SEO/compartilhamento, AX-02 preview focável |
| Frontend — design visual | 18 (D-01..D-18) + 6 oportunidades | D-01 identidade, D-03 Caule, D-02 paleta |
| Produto/diferenciais | 16 (P-01..P-16) + 8 priorizados | PIX com valor, WhatsApp, cardápio, kit de balcão |

**Legenda:** Prioridade = Alta/Média/Baixa · Esforço = P (pequeno) / M (médio) / G (grande). Códigos de segurança seguem a numeração da auditoria de 06/07 (`docs/auditoria-seguranca.md`).

> **Achados convergentes (mesma raiz, vistos por ângulos diferentes):**
> - **Fuso horário:** B-02 (bug) = A-07 (arquitetura) — analytics no fuso da JVM.
> - **Modelo de tema costurado à mão em muitos pontos:** A-01 (mapeamento duplicado) + FE-3 (preview descarta campos) + FE-4 (tipos admin estreitos) + B-04 (campos não limpáveis).
> - **X-Forwarded-For:** F-025 concretiza F-005 + F-021.
> - **Compartilhamento/SEO da página pública:** AX-01 (sem OG/title) = P-15 (schema.org LocalBusiness).

---

# Parte I — Backend

## 1. Bugs e correção funcional

### [B-01] Race de dedup de analytics vira HTTP 500 (o `catch` é inócuo)
Média · P · `analytics/AnalyticsService.java:34-38,48-52`
Como `ViewEvent`/`ClickEvent` têm `@Id` atribuído no construtor sem `@Version`/`Persistable`, `save()` faz `merge()` e o INSERT é adiado para o commit — **fora** do `try/catch(DataIntegrityViolationException)`. Duas requisições concorrentes do mesmo visitante/dia (2 abas, StrictMode, beacon+fetch) → a 2ª estoura no commit → cai no handler genérico → **500 + log ERROR**. A intenção "ignore duplicata" é anulada.
**Correção:** `saveAndFlush(...)` (ou `em.flush()`) dentro do `try`; idealmente `Persistable<UUID>` com `isNew()=true` (vira `persist`, sem o SELECT do merge).

### [B-02] Analytics agrupa o "dia" no fuso da JVM, não no da página
Média · M · `analytics/AnalyticsService.java:29,43`, `MyAnalyticsController.java:31-32`, `VisitorHashService.java:26-31` · **= A-07**
`LocalDate.now()` usa o fuso default (UTC em contêiner de prod), ignorando `OpenNowConfig.timezone` (`America/Sao_Paulo`). Uma visita 21:00 BRT cai no **dia seguinte** no gráfico; e como o `day` entra no `visitor_hash`, um visitante que cruza a meia-noite UTC gera **dois hashes** → **contado 2×**, furando a dedup.
**Correção:** bucketizar no fuso de negócio — passar `page.getOpenNow().getTimezone()` (fallback `America/Sao_Paulo`) para `recordView/recordClick` e usar `LocalDate.now(zona)` no `event_day` e no hash; alinhar o default de `from/to`. (Aceitável: fixar `America/Sao_Paulo` para todo o analytics.)

### [B-03] Colisão de ordem de links: `reorder` é global à página, `create`/move é por-grupo
Média · M · `link/LinkService.java:141-151` (reorder 0..N-1 na página inteira) vs `:71,:97` (`countByGroup_Id`)
Os dois espaços de posição são incompatíveis. Após um reorder, os links de um grupo ganham posições globais (ex.: 2,3); criar um novo link usa `count=2` → **colide** e cai no **meio** do grupo. Determinístico, disparado por fluxo comum de edição.
**Correção:** unificar o espaço — ou `reorder` numera **por grupo** (0..k-1 dentro de cada `group_id`), ou `create`/move usam `max(position)+1` do grupo em vez de `count`. A 1ª mantém a semântica que o render assume.

### [B-04] Campos escalares do tema não podem ser limpos (null ignorado, `""` barrado)
Média · M · `page/PageService.java:94-109`, `dto/UpdatePageRequest.java:32-41` · liga-se a A-01/FE-4
Para `cardColor`, `textColor`, `accentColor2`, `stemStyle`, `buttonStyle`, etc., `null` = "não mexer" e `""` é rejeitado pelo `@Pattern` → não há como voltar ao **calculado/default**. Contraste: `background`/`cover`/`namedTheme`/`avatarUrl` já têm limpeza. Pior no "aplicar tema curado": se o curado não define `cardColor`, o valor custom antigo persiste → tema visualmente errado.
**Correção:** `JsonNullable<String>` (tri-estado) nesses escalares, como já feito para `background`/`cover` (o `JsonNullableValueExtractor` já está registrado e mantém o `@Pattern` no valor presente).

### [B-05] "Fecha à meia-noite" (00:00) é rejeitado no cadastro de horários
Baixa · P · `page/PageService.java:71-74` (`!closes.isAfter(opens)`), consumido em `OpenNowService.java:42`
`closesAt=00:00` (menor `LocalTime`) nunca é "after" → **toda janela que fecha à meia-noite é rejeitada**. Bares/restaurantes abertos até 00:00 (público central) não conseguem cadastrar `18:00–00:00`; o contorno `18:00–23:59` mostra "Fechado" no último minuto.
**Correção:** tratar `closesAt == 00:00` como fim-do-dia (24:00) na validação e no check de janela aberta do `OpenNowService`.

### [B-06] `background`/`cover`: campos obrigatórios por `type` não são exigidos
Baixa · P · `page/PageService.java:130-135,146-147,157-163`
`cores`/`imagemUrl` só validam **se presentes**; sem checagem cruzada por `type`. `degrade-custom` sem `cores`, `imagem` sem `imagemUrl`, `cover:{type:degrade}` sem `cores` passam e persistem incompletos (contra a §7 do doc de personalização).
**Correção:** exigir o campo conforme o `type`, com mensagem pt-BR.

### [B-07] Guardião marca 403 como BROKEN → falso-positivo em sites com anti-bot
Baixa · P · `guardian/LinkGuardianService.java:88,106`
HEAD 403 → tenta GET; GET 403 → `BROKEN`. Instagram, Cloudflare, WAFs respondem 403 a clientes automatizados. Links legítimos e populares (redes, delivery) aparecem "quebrados" ao dono → mina a confiança no Guardião.
**Correção:** tratar 401/403 como "vivo mas protegido" (não `BROKEN`); opcional User-Agent de navegador.

## 2. Segurança (delta desde 06/07)

O código novo de personalização foi **confirmado seguro**: sem XSS armazenado (todo campo do dono foi mapeado ao seu sink — texto escapado por React; cores por regex `^#[0-9a-fA-F]{6}$`; URLs por dupla barreira `@SafeUrl`+`Urls.isSafeHttpUrl`; único sink de string `theme.ts:158,184` neutralizado por `urlSegura`), sem mass-assignment/BOPLA (record fechado, tri-estado `JsonNullable` correto), sem ReDoS, sem SSRF server-side novo, sem desserialização insegura. `ProblemDetailWriter` é uma **correção** (UTF-8 nas mensagens pt-BR de 401/403/429), não regressão.

### [F-025] Parse do `X-Forwarded-For` pega o hop mais à esquerda (controlado pelo cliente) → bypass de rate limit + DoS de memória
**Medium** · Confirmado · `common/ClientIp.java:21-23`, `security/RateLimitService.java:18-20,40-42`, `RateLimitFilter.java:42-44,64-66` · concretiza F-005+F-021
A remediação de F-001 recomenda ligar `APP_TRUST_FORWARDED_HEADERS=true` em prod. Mas `ClientIp.resolve` devolve `substring(0, primeira-vírgula)` = o hop **mais à esquerda**, que é o que o cliente enviou. Proxies reversos padrão (nginx `proxy_add_x_forwarded_for`, ELB) **acrescentam** o IP real à direita — logo, mesmo atrás de proxy correto, o atacante controla o valor usado. Enviando `X-Forwarded-For: <aleatório>` a cada request: (a) **rate limit contornado** (brute force de login, inflar analytics, scraping) e (b) os **3 `ConcurrentHashMap` sem eviction** crescem sem limite → OOM.
**Correção:** percorrer o XFF **da direita para a esquerda** descartando `app.trusted-proxies` conhecidos (o pseudocódigo do F-001 original que não foi adotado); limitar os mapas (Caffeine `maximumSize`+`expireAfterAccess`); documentar que só é seguro ligar o flag atrás de proxy que **sobrescreve** o XFF.

### [F-026] `imagemUrl` de background/cover/link sem `@Size` + colunas JSON ilimitadas
**Low** · Confirmado · `dto/UpdatePageRequest.java:54,62`, `Theme.java:63-69`, `dto/LinkRequests.java:26,40`
`background.imagemUrl`/`cover.imagemUrl` têm `@SafeUrl` mas não `@Size`, e caem em colunas `json` sem limite. Sem limite de corpo (F-024 aberto), um dono pode PATCH uma URL de ~1.5 MB que passa a validação e é **re-servida a todo visitante** em `GET /public/pages/{slug}` → amplificação de banda. `link.imageUrl` sem `@Size` estoura `varchar(2048)` → 500 (em vez de 400 limpo).
**Correção:** `@Size(max=2048)` nos três; limite explícito de corpo (F-024).

### Estado dos findings residuais da auditoria

| Finding | Estado | Nota |
|---|---|---|
| F-006 GET público sem rate limit | ✅ **Corrigido** | `allowPublicRead` 120/min |
| F-004 DNS rebinding (SSRF TOCTOU) | 🔴 Aberto | sem IP pinning; mitigado por F-003 (redirect NEVER, intacto) |
| F-005 rate limit sem eviction | 🔴 Aberto e **ampliado** | agora 3 mapas; mitigado só enquanto flag=false (ver F-025) |
| F-007 JWT sem issuer/audience validator | 🔴 Aberto | `SecurityConfig.java:61-65` sem `setJwtValidator` |
| F-008 `/my/**` sem rate limit por usuário | 🔴 Aberto | superfície agora maior (PATCH de tema pesado) |
| F-013 analytics sem FK | 🔴 Aberto | V2 não adicionou FKs |
| F-015 PIX/phone/email sem validação de formato | 🔴 Aberto | `vcard.email` sem `@Email` |
| F-019 Referrer-Policy/Permissions-Policy | 🔴 Aberto | — |
| F-021 parse frágil do XFF | 🔴 Aberto e **concretizado** | ver F-025 |
| F-024 sem limite de corpo | 🔴 Aberto e mais relevante | agravado por F-026 |
| F-009/010/011/012/014/016/017/018/020/022 | 🔴 Abertos | código novo não tocou (VCard `\r`, housekeeping de refresh, LGPD…) |

## 3. Arquitetura, qualidade, testes e prontidão de produção

**Pontos fortes confirmados:** controllers finos e uniformes, `@Transactional`/`readOnly` corretos, DTOs como records, `@Valid` universal, teste de paridade SQL (H2 em `MODE=PostgreSQL`).

### [A-08] CORS e `public-base-url` não falham-rápido em prod (default de dev vaza)
**Alta** · P · `application.properties:21-22`, `application-prod.properties`, `AppProperties.java:20,60`
`APP_PUBLIC_BASE_URL` e `APP_CORS_ALLOWED_ORIGINS` têm default `http://localhost:5173` no arquivo base e o perfil prod **não** sobrescreve. Se esquecidos em prod, a app **sobe silenciosamente** com CORS liberando localhost e **QR/vCard apontando para localhost** (QR quebrado em produção) — ao contrário do que o README promete para os demais segredos.
**Correção:** remover os defaults no perfil prod; validador de boot exigindo `publicBaseUrl` `https://` e origins não-localhost em prod.

### [A-04] N+1 no `GET /public/pages/{slug}` (a rota mais quente)
Média · M · `page/PublicPageService.java:53-66`
~1+1+G+1+1 SELECTs por página (G = nº de grupos), na rota de maior volume (visitantes anônimos). `MultipleBagFetchException` impede fetch-join dos dois bags juntos, mas **não** impede resolver o N+1 dos links.
**Correção:** `@Query` com `left join fetch g.links` (um bag por vez) ou `@EntityGraph`; `socials`/`hours` com `@BatchSize`. *(Nota: o agente de bugs observou que já existe `@EntityGraph(links)` em um caminho — confirmar qual query o público usa e se o N+1 persiste na iteração por grupo.)*

### [A-05] Sem `Cache-Control`/`ETag` no `GET /public/pages/{slug}`
Média · P · `page/PublicController.java:47-50` (vs qr/vcard que já têm cache)
A resposta mais requisitada é 100% dinâmica e não cacheável por CDN/navegador.
**Correção:** `Cache-Control: public, max-age=30, stale-while-revalidate=60` + ETag de `updatedAt`; ou aceitar a janela curta (o "aberto agora" muda com o tempo; o front já calcula client-side na preview).

### [A-01] Mapeamento de Tema duplicado (19 campos, à mão, em 2 DTOs + 2 mapeadores)
Média · M · `page/PageService.java:230-251`, `page/PublicPageService.java:68-98` · raiz de FE-3/FE-4/B-04
Adicionar um campo de tema exige tocar entidade, input, `applyTheme`, os **dois** records `ThemeDto` e os **dois** mapeadores — a V2 fez exatamente isso. Risco de o caminho público e o do painel divergirem em silêncio.
**Correção:** um `ThemeMapper.toView(Theme)` único (ou `record ThemeView` compartilhado).

### [A-06] Guardião varre todos os links serial, ilimitado, sem filtro de "obsoleto"
Média (Alta em escala) · M · `guardian/LinkGuardianService.java:50-60`, `link/LinkRepository.java:20-21`
Carrega todos os links de páginas publicadas e checa um a um (HEAD 4s + fallback GET 4s) num thread. ~500 links = dezenas de min; milhares estouram a janela de 6h. Sem `last_checked_at`, sem cap, sem concorrência.
**Correção:** filtrar por `last_checked_at < now-X` + paginar; paralelismo limitado (`sendAsync`+`Semaphore`); cap por execução.

### Demais achados de arquitetura (resumo)

| Cód | Prioridade·Esforço | Item | Local |
|---|---|---|---|
| A-02 | Baixa·P | Ownership duplicado em 3 serviços | PageService:80-83, LinkService:168-181, MyAnalyticsController:36-38 |
| A-03 | Média·P | Sem handler p/ `DataIntegrityViolationException` → corrida em register vira 500 | AuthService:58-64, GlobalExceptionHandler |
| A-07 | Média·P | Fuso da JVM no analytics (**= B-02**) | AnalyticsService:29,43 |
| A-09 | Média·P | Sem tuning HikariCP/timeouts JDBC nem `hibernate.jdbc.time_zone=UTC`/`timestamptz` | application-prod.properties:1-6 |
| A-10 | Média·P | Sem `server.shutdown=graceful` (5xx a cada deploy) | application.properties |
| A-11 | Média·M | Observabilidade: sem métricas/prometheus, sem correlation-id no erro 500 | application.properties:12, GlobalExceptionHandler:69 |
| A-12 | Média·M | Escala horizontal: `@Scheduled` roda em toda instância + rate-limit per-instância (limite vira N×) | LinkGuardianService:49, RateLimitService:18-20 |
| A-13 | Baixa·P | `refresh_token` cresce sem limpeza (deleteExpired existe, sem chamador) — F-010 | RefreshTokenRepository:22-24 |
| A-14 | Baixa·P | Sem limites de payload/headers/async-timeout — F-024 | application.properties |
| A-15 | Média·P | Analytics sem FK e sem `created_at` (órfãos, dashboard fantasma) — F-013 | V1__init.sql:111-128 |
| A-16 | Baixa·P | `json`→`jsonb`; sem unique em `(group_id, position)` | V2:18-19, V1:53,72,89 |
| A-17 | Média·M | Isolamento de testes frágil (H2 + rate-limit singleton compartilhados; já forçou 3 workarounds) | RateLimitService:18-20 |

### Gaps de teste priorizados (nenhuma cobertura hoje)

1. **BOLA/isolamento multi-tenant** (o mais importante): usuário A tenta `PATCH/DELETE /my/links|groups/{id}` e `GET/PATCH /my/page` de recursos do B → deve dar **404**. Trava o invariante de posse.
2. **SsrfGuard** unit: bloqueia `127.0.0.1`, `169.254.169.254`, `10.x/192.168.x`, `[::1]`, multicast, esquema não-http; aceita público. (regressão F-003/F-004)
3. **LinkGuardianService** (HTTP stub): 200→OK, 404→BROKEN, 3xx→OK **sem** seguir Location (prova `Redirect.NEVER`), timeout→BROKEN.
4. **Dedup de analytics**: mesmo IP+UA+dia = 1 view; dia diferente conta; hash rotaciona por dia; IP nunca persistido.
5. **Analytics read/janela**: default 30d; `from>to`→400; agregação inclusiva.
6. **Reorder**: reordena por `orderedIds`; id fora da página→400; posições 0..n-1.
7. **Agenda/schedule**: `updateHours` rejeita `closesAt<=opensAt`; `create/updateLink` rejeitam `expireAt<=publishAt` (incl. update combinando publishAt novo + expireAt antigo).
8. **VCardService**: BEGIN/END, FN/N/TEL/EMAIL/URL, escape; 404 quando `vcard.enabled=false`.
9. **Conflitos de register**: slug em uso → 409 específico; email em uso → 409 genérico (anti-enumeração).
10. **QrService/format + MeController**: `format=png`→image/png; inválido→400; `PATCH /me` só `displayName`.

---

# Parte II — Frontend

## 4. Bugs, correção e performance

**Verificações limpas (sem achado):** zero `as any`/`@ts-ignore`; refresh de token deduplicado e retry-401-uma-vez corretos; silent refresh no boot com flag `cancelled`; autosave baseline-por-conteúdo resiste ao StrictMode; hooks pareiam add/remove de listeners sem vazamento; `CenaMontagem` usa scroll passivo + rAF com cleanup.

### [FE-1] Autosave sobrescreve edições não salvas de outras seções (perda de dados)
**Alta** · M · `pages/admin/EditorPage.tsx:68,86,104,120,138,158,176` (`setPage(updated)` cru)
Cada seção tem seu `useAutosave`, mas todo save recebe o `MyPageResponse` **inteiro** e faz `setPage(updated)` (substituição total). O PATCH só enviou os campos daquela seção; o servidor devolve os demais com o valor **antigo (ainda não persistido)**. Com duas seções editadas dentro do debounce (~600ms) — togglar "Publicar" e logo um preset de Aparência, ou digitar a bio e togglar o Caule — o 1º save **reverte** a edição pendente da outra seção; pior, o `useAutosave` da outra detecta o valor revertido como "nova mudança" e **persiste a reversão**. Perda silenciosa. (Links não sofrem — o merge é por-link.)
**Correção:** mesclar só o que a seção salvou (`setPage(p => ({...p, theme: updated.theme}))`), ou unificar num único autosave de página, ou tratar o rascunho local como fonte de verdade e não reaplicar o eco do servidor durante a edição.

### [FE-2] Animação de crescimento do Caule morre no carregamento inicial (regressão)
Média · P · `components/Stem/Stem.tsx:71`, `components/LinksColumn/LinksColumn.tsx:25,88-99`
O efeito que inicializa o traço (`stroke-dashoffset`) passou a depender de `growKey`, que começa 0 e só o toggle incrementa. No mount, `layout` começa vazio → `Stem` retorna `null`; após `measure()` o `<path>` surge, mas `growKey`/`style`/`reducedMotion` não mudaram → o efeito não re-roda → o Caule aparece **já desenhado**, sem animar. A versão anterior dependia de `[d]` (mudava de `''` → path). A assinatura visual só anima ao dobrar aba/trocar estilo.
**Correção:** incrementar `growKey` uma vez quando `ys` deixa de ser vazio no 1º `measure`; ou no `Stem` rodar o efeito na primeira anexação do `pathRef`.

### [FE-3] Preview do painel descarta `imageUrl`/`appearance` de link e `layout` de grupo
Média · P · `utils/adminPreviewMapper.ts:15-34`, `types/admin.ts:139-145,159-173` · liga-se a A-01
O backend já retorna esses campos, o `PageRenderer` já os renderiza e `types/page.ts` já os declara — mas o mapeador do preview (o **único** alimentador, "Never fork it") os **omite** e os tipos admin não os conhecem. Assim que o editor expuser esses controles, o preview vai **divergir silenciosamente** da página publicada — a armadilha que a arquitetura tenta evitar.
**Correção:** adicionar os campos a `GroupResponse`/`LinkResponse` (admin.ts) e propagá-los em `mapToPublicPreview`.

### [FE-4] Tipos admin do tema mais estreitos que o contrato (passthrough não tipado)
Média · M · `types/admin.ts:62-69,106-113`, `EditorPage.tsx:79,84`
O tema expandido (`stemStyle`, `background`, `buttonStyle`, `cover`, …) sobrevive ao round-trip **por acaso**, via spread de campos que o TS não conhece. Os tipos "mentem"; qualquer refactor que selecione campos do tema explicitamente apagaria o tema expandido **sem erro de compilação** (mesmo padrão que causou FE-3).
**Correção:** reusar `PageTheme`/`Partial<PageTheme>` de `types/page.ts` em `MyPageResponse.theme` e `ThemeInput`.

### [FE-5] `setGroups`/`setPage` com closure não-funcional → corrida entre autosaves
Média · M · `components/admin/sections/LinksSection.tsx:108-122,142,221-227`
`setGroups(groups.map(...))` usa o `groups` do closure, não `setGroups(prev => ...)`. Com dois links salvando concorrentemente, `onSaved` pode aplicar o resultado sobre um `groups` defasado.
**Correção:** forma funcional em todos os `setState` derivados do estado anterior.

### Demais achados de frontend (resumo)

| Cód | Prioridade·Esforço | Item | Local |
|---|---|---|---|
| FE-6 | Baixa·P | `LinksColumn` reassina ResizeObserver+listener a cada mudança de âncora (existe `measureRef`) | LinksColumn.tsx:49-64,75-86 |
| FE-7 | Baixa·P | Corrida entre "solte o traço" (960ms fixo) e re-medições durante o crescimento | Stem.tsx:50-63 |
| FE-8 | Baixa·P | Preview de "aberto agora" não reavalia com o tempo (só em edição) | adminPreviewMapper.ts:13 |
| FE-9 | Baixa·P | Callback de ref inline em `registerNode` faz delete+set a cada render | LinkGroup.tsx:36,69 |

## 5. Acessibilidade e UX

**Pontos fortes confirmados:** FAQ em `<details>` nativo, tabela de planos exemplar (`th scope`, `.sr-only`), `Skeleton`/`SaveIndicator` com `role="status"`, foco visível preservado nos toggles custom, correção automática de contraste na página pública.

### [AX-01] Página pública sem `<title>` próprio, OG/Twitter, descrição ou dados estruturados
**Alta** · M · `pages/PublicPage.tsx` (nenhum `usePageTitle`), `index.html:7-12` · **= P-15**
A rota `/:slug` — o artefato central de um "link na bio" — nunca troca o título do documento e não injeta `og:title/description/image`, `twitter:card` nem JSON-LD. Sendo SPA client-render (sem SSR/prerender), o compartilhamento em WhatsApp/Instagram/Facebook recebe só o **shell genérico** — sem nome, foto ou descrição. Atinge descoberta, CTR e percepção de qualidade no caso de uso principal.
**Correção:** `usePageTitle(displayName + ' — Ramo')`; `<meta>` OG/Twitter por página; idealmente prerender/SSR (ou meta-injeção no HTML servido) para scrapers sem JS; `og:image` reaproveitando avatar/QR. Ver P-15 (schema.org LocalBusiness usa o horário do "Aberto agora" para rich results do Google).

### [AX-02] Preview ao vivo injeta a página pública inteira (focável) na árvore de a11y e na tabulação
**Alta** · M · `components/admin/PreviewFrame/PreviewFrame.tsx:26-30`, `EditorPage.tsx:306-308`
O `PageRenderer` completo (com `<h1>`, `<header>`, `<nav>`, `<a href>`, footer) é renderizado no editor sem `aria-hidden`/`inert`. Resultado: **dois `<h1>`**, landmarks duplicados, e dezenas de links-fantasma que viram paradas de tabulação (abrem novas abas). O `aria-label` num `<div>` sem `role` é ignorado por leitores de tela.
**Correção:** marcar o container com `aria-hidden="true"` e `inert` (React 19 suporta).

### [AX-04] Erros de validação por campo não são associados ao input
Média · M · `RegisterPage.tsx:104,123,139,156`, `AppearanceSection.tsx:96-99`
Inputs recebem `aria-invalid` mas não apontam para a mensagem via `aria-describedby`, e as mensagens não são live regions. Quem usa leitor de tela sabe que o campo é inválido mas **não ouve o motivo** (nem o aviso de contraste do acento).
**Correção:** `id` em cada erro/hint + `aria-describedby` no input; `aria-invalid` por campo específico (hoje o Login marca ambos com um erro genérico).

### [AX-05 / AX-06] Foco perdido na confirmação de exclusão e na reordenação por setas
Média · P/M · `LinkEditorCard.tsx:229-253,86-104`, `LinksSection.tsx:75-95,232-250`
Ao clicar 🗑, o botão (que tinha foco) é desmontado → foco cai no `<body>`, sem anúncio; cancelar não devolve o foco. Reordenar ao topo/fundo desabilita o botão focado → foco perdido; o `reload()` reconstrói o estado. Os dois padrões-assinatura do painel (destrutivo e reordenar) falham em gestão de foco.
**Correção:** mover o foco para "Confirmar/Cancelar" (e devolver ao gatilho); após reordenar, focar o botão correspondente na nova posição.

### Demais achados de a11y/UX (resumo)

| Cód | Prioridade·Esforço | Item (critério WCAG) | Local |
|---|---|---|---|
| AX-03 | Média·P | Página pública/404 sem landmark `<main>` (1.3.1) | PageRenderer.tsx:53 |
| AX-07 | Média·M | Grupos `role="radio"` sem roving tabindex/setas (4.1.2) | AppearanceSection.tsx:61-135 |
| AX-08 | Baixa·P | `role="tab"` sem `tabpanel`/`aria-controls`/setas (4.1.2) | EditorPage.tsx:231-250 |
| AX-09 | Média·M | Menus/popovers sem prender/mover foco, sem Esc consistente, sem `inert` no fundo (2.4.3/2.1.2) | ShareMenu, AppShell:84-90, MarketingHeader:43-59 |
| AX-10 | Média·P-M | Alvos de toque <44px (meta do projeto): ícones sociais 36px, setas/lixeira ~28-33px | SocialIcons.css:12-13, admin.css:245-256 |
| AX-11 | Média·M | `DailyBarChart role="img"` esconde os dados diários do leitor de tela (1.1.1) | DailyBarChart.tsx:23-27 |
| AX-12 | Baixa·P | Nomes acessíveis idênticos nas linhas de redes sociais (4.1.2) | ExtrasSection.tsx:304-331 |
| AX-13 | Baixa·P | "Carregando…"/erros assíncronos sem `role=status`/`alert` (4.1.3) | EditorPage:209, MetricsPage:90,105 |
| AX-14 | Baixa·P | Sem skip link "pular para o conteúdo" (2.4.1) | MarketingLayout, AppShell |
| AX-15 | Média·M | Contrastes a **medir**: texto "muted" 62%, ícones sociais, badges (1.4.3/1.4.11) | tokens.css:22, SocialIcons.css:15 |
| AX-16 | Baixa·P | Reduced-motion não zera `animation-delay` da entrada escalonada dos cartões (2.3.3) | LinkCard.css:6-8 |
| AX-17 | Baixa·P | Faltam `type=tel/url` e `autocomplete` em alguns campos (1.3.5) | ExtrasSection:267,317, LinkEditorCard:131 |

## 6. Design visual e design system

**Nota do auditor:** trabalho acima da média para um projeto sem framework de UI — há intencionalidade real (Caule, Ipê Cartaz, motor de temas). As críticas miram elevar de "bom e cuidadoso" para "memorável e sistemático".

### [D-01] A ousadia visual está no marketing; o produto real fica na identidade tímida
**Alta** · G · `marketing.css` (Ipê Cartaz) vs `tokens.css`/`PublicPage.css`/`LinkCard.css` (`--ramo-*`)
A identidade forte e não-templada (cartazes chapados, sombra dura `4px 4px 0`, letreiro, galho florido) vive nas telas vistas **uma vez** (marketing/auth). A página pública — construída pelo criador e vista **repetidamente** — e o painel ficam na identidade genérica próxima de qualquer Linktree. O "uau" está front-loaded na aquisição e drena onde a marca precisaria fixar.
**Recomendação:** tratar a migração fase-2 como prioridade de **marca**. Levar à página pública o botão-carimbo, o nome serif-itálico-rosa e o galho florido; criar um **"preset Cartaz"** curado de fábrica.

### [D-02] Paleta fraturada: dois rosas de marca e um verde "quase igual"
**Alta** · M · `tokens.css:11-16` vs `mkt-tokens.css:7-13`
A cor mais importante tem dois valores: `--ramo-ipe #d8517e` vs `--mkt-ipe #e23e74` (materialmente diferentes). O criador se cadastra vendo um rosa e cai no produto vendo outro — a marca "muda de cor" no momento de maior investimento. `--ramo-mata #1f3327` vs `--mkt-mata #1e3226` (mesma cor em 2 tokens) garante divergência silenciosa.
**Recomendação:** paleta-raiz única (`--brand-ipe/mata/papel/flor`) e derivar `--mkt-*`/`--ramo-*` dela por `var()`.

### [D-03] O Caule é o maior diferencial, mas está quieto demais para ser assinatura
**Alta** · M · `Stem.css:17-22`, `utils/stemVariants.ts`, `LinksColumn.tsx:107`
(1) Cor sempre samambaia, nunca acento → some em temas escuros/vívidos. (2) 1.7px num gutter de 32px (~7% da coluna para um fio quase invisível). (3) **Os nós não tocam os cards** (~19px de vão) — a promessa "conectando cada card como um nó" é geométrica mas visualmente o nó flutua.
**Recomendação:** tick conector nó→card (2-4px); deixar o Caule herdar acento/engrossar quando o contraste cai (o motor já calcula); reduzir o gutter se ficar hairline.

### [D-05] Escala tipográfica anêmica/não-usada; a página pública tem tipo fixo (não fluido)
**Alta** · M · `tokens.css:35-39`, `ProfileHeader.css:35`
Escala rala (salto 1.0→2.0 sem meio); `--text-display-lg` nunca usado; **37** `font-size` hardcoded em 12 arquivos. O nome do perfil — o texto mais importante — é **fixo em 2rem** (sem `clamp`) enquanto todo o marketing usa tipo fluido.
**Recomendação:** escala modular real (`--text-xs…3xl`, ratio ~1.2-1.25); nome do perfil `clamp(1.75rem, 6vw, 2.75rem)`.

### Demais achados de design (resumo)

| Cód | Prioridade·Esforço | Item | Local |
|---|---|---|---|
| D-04 | Média·M | Tema Vivo imperceptível (véus 6-14%, 4 baldes secos) e não demonstrado no marketing | themes.css:94-108, useLivingTheme.ts:5-10 |
| D-06 | Média·M | 17 famílias de fonte carregadas eager em toda rota | index.html:16-19 |
| D-07 | Média·P | Sem token de sombra; sombra-carimbo com offsets ad-hoc (4/5/6px) | tokens.css, marketing.css:55,795,860 |
| D-08 | Média·P | Componentes furam tokens com marca hardcoded (`--ramo-mata`/`--ramo-flor`) | LinkCard.css:72, OpenNowBadge.css:18-19 |
| D-09 | Baixa·M | Presets base pouco variados (3 de 4 claros, "quatro variações de bege") | themes.css:8-54 |
| D-10 | Média·P | `DailyBarChart` rótulos 7px; número sem `--font-mono` | DailyBarChart.css:19,13 |
| D-11 | Baixa·P | Pulso infinito de 1.2% no destaque (custo de repaint, payoff nulo) | LinkCard.css:77-91 |
| D-12 | Baixa·P | Easing "bounce" copiado literal em 3+ lugares (falta token) | RamoGalho.css:47, CartazCenas.css:52 |
| D-13 | Média·M | Botão-vidro assume fundo claro; some sobre fundos claros | buttons.css:33-49 |
| D-14 | Baixa·P | Bordas do "cartão-lambe" 1.5px vs 2px sem regra | marketing.css:79,652,793 |
| D-15 | Baixa·P | Painel coeso (positivo) mas esquecível — cabe 1 gesto de marca | admin.css, AppShell.css:41-62 |
| D-16 | Baixa·P | `--color-highlight` ambíguo (status fixo vs temável) | tokens.css:26, themes.css |
| D-17 | Baixa·P | `--radius-sheet` órfão; cartões de mídia com raio mágico (20/16px) | tokens.css:45, link-media.css:96 |
| D-18 | Baixa·P | Avatar/nome da página pública em tamanho único fixo (88px/2rem) | ProfileHeader.css:10-25 |

### Oportunidades de diferenciação visual (impacto de marca × esforço)

1. **Levar o Ipê Cartaz para a página pública** [alto×G] — "preset Cartaz" de fábrica: a maior alavanca de memorabilidade.
2. **Fazer o Caule tocar os cards e reagir ao tema** [alto×M] — de detalhe decorativo a sistema visual assinado.
3. **Floração na interação** [alto×M] — ao copiar PIX / salvar contato / tocar no destaque, uma flor-ponto "pipoca" no nó do Caule (o vocabulário `pipocar` já existe). Nenhum concorrente liga o ornamento de marca ao sucesso da ação — o "uau" mais próprio do Ramo.
4. **Tornar o Tema Vivo perceptível e vendável** [médio×M] — subir o piso do golden-hour, suavizar a transição, criar a cena de marketing "sua página respira com o dia".
5. **Unificar a paleta-raiz** [médio×M] — matar o "salto de rosa" entre cadastro e produto.
6. **Sistematizar sombra, tipo e raio como tokens** [médio×P-M] — o chão que faz o resto parar de divergir.

---

# Parte III — Produto, diferenciais, monetização e growth

O Ramo já tem 10 diferenciais v1 e uma tese defensável (foco em **estabelecimentos** + PIX/WhatsApp/Aberto agora — coisas que Linktree/Beacons não copiam fácil no BR). As ideias abaixo vão **além** do roadmap.

### BR-específico (a vantagem competitiva)

| Cód | Prioridade·Esforço | Diferencial | A dor / o ângulo BR | Conexão técnica |
|---|---|---|---|---|
| **P-01** | Alta·M | **PIX com valor / cobrança** (copia-e-cola dinâmico, "pague o quanto quiser", gorjeta) | Hoje o PIX só copia a chave; o cliente digita o valor e erra. Nenhum concorrente global tem PIX. | Já há `pixKey` + QR (ZXing); falta o gerador de payload EMV (BR Code) — string, sem PSP |
| **P-02** | Alta·**P** | **WhatsApp turbinado** (mensagem pré-preenchida + "responde agora"/"deixe recado") | WhatsApp é O canal no BR; pré-preencher com contexto é fricção-zero | `wa.me?text=` + OpenNow (horário+tz) já existem |
| **P-03** | Alta·M/G | **Cardápio/menu digital** (categorias, itens, foto/preço, "esgotado") | Restaurante/café (a persona "Café Jardim") odeia PDF no celular; lock-in do segmento food | Encaixa no "mais blocos" do roadmap; combina com P-01/P-02 |
| **P-04** | Média·G | **Sync Google Meu Negócio/Maps** (horário, endereço, avaliação, rota) | Manter horário em 2 lugares diverge; reduz fricção de setup | Aberto agora já modela horário+tz; +Places API |
| **P-05** | Média·M/G | **Agendamento/"solicitar horário"** (salões, clínicas, autônomos) | Mercado gigante de autônomos de serviço; Linktree não resolve | Reusa OpenNow (janelas) + P-02; MVP via WhatsApp |
| **P-06** | Média·P | **Cupom/promoção com revelar-código** | Promoção que aparece e some sozinha | `publicarEm`/`expirarEm` + destaque já existem |

### Plataforma, analytics e monetização

| Cód | Prioridade·Esforço | Item |
|---|---|---|
| **P-07** | Alta·M | **Onboarding por nicho + templates** (Restaurante/Salão/Criador/Loja/Profissional → página pré-montada). Reusa temas curados + mocks. Alavanca de ativação. |
| **P-10** | Alta·M | **Origem de tráfego sem cookie** (Referer host + UTM, server-side): "42% Instagram, 30% QR". O valor nº1 de analytics **mantendo** a promessa LGPD. |
| **P-11** | Média·**P** | **CTR por link + ranking + horários de pico** (dados já existem; é agregação+UI). Alto valor percebido. *(corrigir B-02/A-07 antes de agrupar por hora)* |
| **P-12** | Média·M | **Resumo semanal + alerta de link quebrado por e-mail** (o Guardião já detecta). Loop de retenção. Precisa de infra de e-mail (compartilhada com o reset de senha do roadmap). |
| **P-08** | Baixa/Média·G | **Multi-perfil + acesso de equipe** — destrava agências (recorrência paga). Exige remodelar ownership (hoje 1 usuário→1 página). |
| **P-13** | Alta·M | **Planos Grátis/Pro/Business** — ver estrutura abaixo. |

**Estrutura de planos sugerida:**
- **Grátis (generoso = motor de aquisição):** página, links ilimitados, temas base+curados, QR, **PIX básico**, **Aberto agora**, vCard, WhatsApp, Guardião, analytics básico (views/cliques/CTR). Marca "Ramo" no rodapé.
- **Pro (~R$ 12–19/mês):** remover marca, domínio próprio, analytics avançado (origem/pico/export), "preset Cartaz" + temas premium, agendamento da página, upload de imagens, **PIX com valor**, blocos premium (cardápio/cupom).
- **Business (~R$ 29–49/mês):** multi-perfil + equipe, agendamento/reservas, sync Google Meu Negócio, suporte prioritário.
- **O que NÃO cobrar** (preserva o loop viral): PIX básico, WhatsApp, Aberto agora, QR — são o gancho de aquisição do estabelecimento.

### Growth & retenção

| Cód | Prioridade·Esforço | Item |
|---|---|---|
| **P-14** | Alta·**P** | **Kit de balcão** — a partir do QR existente, gerar cartaz/tent-card/adesivo em PDF ("Aponte a câmera 📷"). Transforma o balcão em canal de aquisição (offline→online). Só o Ramo (foco estabelecimento) faz bem. |
| **P-15** | Média·P/M | **Dados estruturados schema.org LocalBusiness** (= AX-01) — o horário do "Aberto agora" já é o que o Google quer para rich results ("aberto agora" no próprio Google). Descoberta orgânica local. |
| **P-16** | Média·P | **Marca "Ramo" no rodapé** (removível no Pro) = anúncio permanente + programa de indicação. |
| **P-09** | Baixa·P | **Deep-link para apps** (abrir Instagram/TikTok no app, não no in-app browser). |

### Os 8 diferenciais que eu priorizaria (impacto BR × esforço)

1. **P-01 PIX com valor/cobrança** — flagship BR, reusa QR+pixKey. Maior alavanca de conversão.
2. **P-02 WhatsApp turbinado** — o canal do BR, esforço pequeno, reusa Aberto agora. ROI altíssimo.
3. **P-11 CTR/ranking/pico + P-10 origem sem cookie** — valor nº1 de analytics mantendo LGPD; extensão barata da base.
4. **P-14 Kit de balcão (QR imprimível)** — offline→online, esforço pequeno, aquisição real.
5. **P-07 Onboarding por nicho + templates** — ativação; reusa temas curados.
6. **P-03 Cardápio digital** — vertical-flagship do segmento food; lock-in e gancho de plano pago.
7. **P-15 schema.org LocalBusiness** — descoberta local no Google; o horário estruturado já existe.
8. **P-13 Planos Grátis/Pro/Business** — destrava receita mantendo o grátis generoso.

---

# Síntese — roadmap priorizado (transversal)

Agrupei os achados de maior alavancagem entre todas as áreas em ondas. As convergências (mesma raiz vista por vários auditores) estão marcadas.

### Onda 0 — Corrigir antes de crescer a base (bugs de dados/correção + 1 segurança)
- **FE-1** perda de dados no autosave cross-seção *(Alta)*
- **B-03** colisão de ordem de links *(Média)*
- **B-02 = A-07** analytics no fuso da JVM (dia errado + dedup dupla) *(Média)*
- **B-01** race de dedup → 500 *(Média)*
- **B-05** "fecha à meia-noite" rejeitado — atinge o público central *(Baixa, mas alto valor de produto)*
- **FE-2** animação do Caule morta no load *(Média)*
- **A-08** CORS/`public-base-url` não falham-rápido em prod *(Alta)*
- **F-025** bypass de rate limit via XFF na config de prod recomendada *(Segurança Média)*

### Onda 1 — Robustez, confiança e a rota quente
- **Testes:** BOLA/multi-tenant (o gap nº1), SsrfGuard, Guardião, dedup, reorder
- **AX-01 = P-15** título/OG/dados estruturados na página pública (compartilhamento = coração do produto) *(Alta)*
- **AX-02** preview focável na árvore de a11y; **AX-04/05/06/09** foco e erros de formulário
- **A-04 + A-05** N+1 e cache no `GET` público (rota mais quente)
- **F-004 / F-007** DNS pinning + issuer/audience no JWT (segurança residual)
- **F-026 + F-024** `@Size` em imagemUrl + limite de corpo
- **B-04 / B-06 / B-07** tema limpável, validação por type, Guardião 403
- **FE-3 / FE-4 = A-01** unificar o modelo de tema (mapeamento único + tipos corretos + preview completo)

### Onda 2 — Diferenciação de produto e de marca
- Rápidos de alto ROI: **P-02** WhatsApp, **P-11** CTR/pico, **P-14** kit de balcão, **P-16** marca no rodapé
- **P-01** PIX com valor · **P-10** origem sem cookie · **P-07** onboarding por nicho
- **D-01 + D-03** levar Ipê Cartaz e o Caule à página pública; **D-04** Tema Vivo perceptível; "floração na interação"
- **D-05 / D-07 / D-17** sistematizar tipo/sombra/raio; **D-06** fontes sob demanda

### Onda 3 — Expansão e escala
- **P-03** cardápio · **P-13** planos · **P-05** agendamento · **P-04** Google Meu Negócio · **P-08** multi-perfil/equipe
- **D-02** paleta-raiz unificada
- **A-06** Guardião paralelo/paginado · **A-11** observabilidade · **A-12** multi-instância (ShedLock/Redis) · **A-09/A-10** pool/graceful shutdown
- **LGPD** (F-014 troca/exclusão, F-018 retenção) — já no roadmap, bloqueante comercial

---

## Método e cobertura

- **7 auditorias paralelas, read-only**, cada uma num domínio independente, orquestradas com a skill `superpowers:dispatching-parallel-agents`. O eixo de Produto foi conduzido pelo orquestrador (com base em `produto-e-diferenciais.md`, `proximos-passos.md`, `personalizacao-pagina.md` e o inventário de endpoints).
- **Baseado em análise estática** de código, CSS, tokens, migrations e docs. **Não** houve execução em navegador/runtime — em particular: FE-1/FE-2 valem confirmação rápida em runtime; os contrastes de AX-15 são **risco a medir**, não violação confirmada; o impacto de F-025 depende da topologia real de proxy.
- **Fora do escopo desta varredura:** infraestrutura real (proxy/CDN/TLS), pentest externo, e os itens já cobertos e aceitos como residuais na auditoria de segurança de 06/07.
- **Não re-listado como descoberta:** o que já está no `docs/proximos-passos.md` (CI/CD, observabilidade, Postgres prod, PWA, dnd, onboarding genérico, multi-idioma, LGPD) — quando aparece acima, é para **detalhar o "como"**, apontar um **bloqueio concreto no código**, ou **priorizar**.

*Relatórios brutos por agente preservados na sessão; este documento é a síntese.*
