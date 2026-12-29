# Correções de Segurança — Plano de Implementação

> **Para executores:** cada tarefa segue TDD — teste que falha (RED) → correção mínima → verde (GREEN) → `.\mvnw.cmd verify`. Steps com checkbox para acompanhamento.

**Goal:** Implementar as correções de segurança acionáveis da auditoria (findings F-*), elevando a postura sem virar features de produto.

**Architecture:** Mudanças cirúrgicas em Spring Boot 3.5 · Spring Security 6.5 · JPA/Flyway. Cada fix preserva a API pública, a dupla barreira de validação (Bean Validation + serviço) e o formato Problem Details (RFC 9457, pt-BR). Rate limit ganha eviction (Caffeine) e cobertura por-usuário; IP client é resolvido corretamente atrás de proxy; JWT valida emissor; integridade referencial no analytics via migração Flyway.

**Tech Stack:** Java 21, Spring Boot 3.5.6, Spring Security 6.5, JPA/Hibernate, Flyway, H2 (test, MODE=PostgreSQL) / PostgreSQL (prod), Caffeine (nova dep, BOM-managed), JUnit 5 + Mockito + MockMvc + AssertJ.

## Global Constraints

- Todas as mudanças preservam a API pública (`AuthResult`, controllers) e os testes existentes verdes: `AuthFlowIntegrationTest`, `PageThemePatchIntegrationTest`, `ThemeInputValidationTest`, `LinkSanitizationIntegrationTest`, `ProblemDetailEncodingIntegrationTest`, `PublicPageIntegrationTest`, mais os testes de bug já adicionados.
- Perfil de teste: H2 em `MODE=PostgreSQL`, FKs ativas, `trustForwardedHeaders=false`, `app.seed.enabled=false`.
- Mensagens de erro em pt-BR via `ApiException`/Problem Details.
- Dependências novas sem `<version>` (gerenciadas pelo BOM `spring-boot-starter-parent:3.5.6`).

## Escopo

**Implementar (13 findings):** F-012, F-026, F-019, F-015 (só `@Email`), F-024, F-017, F-007, F-011, F-010, F-025, F-005, F-008, F-004 (mitigação), F-013.

**Deferido, com justificativa:**
- **F-015 telefone/PIX-por-tipo** — regex de telefone e validação de chave PIX por tipo arriscam rejeitar entrada legítima; decisão de produto. Só `@Email` (seguro, com precedente) agora.
- **F-004 pinning real** — `java.net.http.HttpClient` não tem DNS-pinning escopável; as alternativas quebram HTTPS (SNI) ou são globais/perigosas (bloqueariam o Postgres) ou exigem trocar a camada HTTP recém-endurecida. Implementamos a **mitigação** (fixar `networkaddress.cache.ttl` + blindar `SsrfGuard` com testes); o pinning real (Apache HttpClient 5 + DnsResolver) fica documentado como spike futuro.
- **F-014 (troca/reset de senha, exclusão de conta) e F-016 (revogação de access token)** — features de produto (exigem infra de e-mail e novos endpoints), não fixes; ciclo próprio.
- **F-018 (retenção LGPD)** — política/documentação. **F-009/020/022/023** — info/sem-ação.

## Ordem de execução (ondas)

Ordem por risco crescente e dependências. `F-005` precede `F-008` (infra Caffeine). `F-013` casa com o ajuste de `AnalyticsServiceConcurrencyTest`.

---

## Onda 1 — trivial, risco quase nulo

### Tarefa 1 — F-017: senha demo fora do log
- Modify: `config/DevDataSeeder.java:109`
- [ ] Trocar `log.info("Seed concluído. Login demo: {} / {}", DEMO_EMAIL, DEMO_PASSWORD)` por `log.info("Seed concluído. Login demo: {} / (senha no backend/README.md)", DEMO_EMAIL)`. `DEMO_PASSWORD` permanece (usado em :58). Sem teste (dev-only, frágil). Verificação: `verify` verde.

### Tarefa 2 — F-012: VCardService escapa `\r`
- Test: `page/VCardServiceTest.java` (novo) · Modify: `page/VCardService.java:34`
- [ ] RED: `VCardServiceTest` monta `Page` com `vcard.phone="999\rX-EVIL:1"`, chama `new VCardService().build(page,"https://e.com/p")`, asserta que cada linha de `vcf.split("\r\n")` não contém `\r`. Falha hoje.
- [ ] GREEN: adicionar `.replace("\r", "")` antes de `.replace("\n", "\\n")`.

### Tarefa 3 — F-026: `@Size(max=2048)` nas URLs de imagem
- Test: `LinkSanitizationIntegrationTest`, `PageThemePatchIntegrationTest` (métodos novos) · Modify: `page/dto/UpdatePageRequest.java:54,62`, `link/dto/LinkRequests.java:26,40`
- [ ] RED: `rejectsOversizedImageUrl` (POST /my/links, `imageUrl` de ~2100 chars → espera 400; hoje 500). `rejectsOversizedBackgroundImageUrl` (`{"background":{"type":"imagem","imagemUrl":"<2100>"}}` → 400; hoje 200).
- [ ] GREEN: `@SafeUrl @Size(max = 2048, message = "é longa demais")` nos 4 pontos (`@Size` já importado).

---

## Onda 2 — validação & headers HTTP

### Tarefa 4 — F-015 (item 1): `@Email` no vcard.email
- Test: `PageThemePatchIntegrationTest` (método novo) · Modify: `page/dto/UpdatePageRequest.java:78`
- [ ] RED: PATCH `/my/page` `{"vcard":{"email":"nao-e-email"}}` → espera 400; hoje 200.
- [ ] GREEN: `@Email(message = "deve ser um e-mail válido") @Size(max = 254) String email` (import `jakarta.validation.constraints.Email`). `@Email` aceita null/"" — não quebra "limpar campo".

### Tarefa 5 — F-019: Referrer-Policy + Permissions-Policy
- Test: `security/SecurityHeadersIntegrationTest.java` (novo) · Modify: `config/SecurityConfig.java:108`
- [ ] RED: `GET /api/v1/public/pages/inexistente` → header `Referrer-Policy="no-referrer"` e `Permissions-Policy="camera=(), microphone=(), geolocation=()"`; ausentes hoje. Adicionar também um assert de regressão travando o `Cache-Control` `no-store` (já emitido pelo default).
- [ ] GREEN: no bloco `headers`, após a CSP: `.referrerPolicy(rp -> rp.policy(ReferrerPolicy.NO_REFERRER))` e `.permissionsPolicy(pp -> pp.policy("camera=(), microphone=(), geolocation=()"))`. Import `ReferrerPolicyHeaderWriter.ReferrerPolicy`.

### Tarefa 6 — F-024: limites de request
- Modify: `application.properties` (fim)
- [ ] Adicionar: `server.max-http-request-header-size=16KB`, `server.tomcat.max-swallow-size=2MB`, `server.tomcat.max-http-form-post-size=256KB`, `spring.mvc.async.request-timeout=10000`. Sem teste automatizado (config); `verify` confirma parse. NÃO usar `spring.codec.*` (reactive-only).

---

## Onda 3 — JWT & auth

### Tarefa 7 — F-007: JwtDecoder valida issuer
- Test: `security/JwtIssuerValidationIntegrationTest.java` (novo) · Modify: `config/SecurityConfig.java` (bean `jwtDecoder`)
- [ ] RED: forjar token (via `JwtEncoder` autowired) com `.issuer("intruso")` + subject + exp; `GET /api/v1/me` Bearer → espera 401; hoje 200.
- [ ] GREEN: capturar o `NimbusJwtDecoder`, `decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer("ramo"))`, retornar. Imports `OAuth2TokenValidator`, `Jwt`, `JwtValidators`. Guarda: `correctIssuerTokenIsAccepted` (`.issuer("ramo")` + email → 200). Audience: deferida (marginal, serviço único).

### Tarefa 8 — F-011: rotação preenche `replaced_by`
- Test: `auth/RefreshRotationAuditTest.java` (novo) · Modify: `auth/AuthService.java`
- [ ] RED: register→login (cookie oldRaw)→refresh (newRaw); `old = findByTokenHash(sha256Hex(oldRaw))`, `nova = findByTokenHash(sha256Hex(newRaw))`; asserta `old.getReplacedBy() == nova.getId()`; hoje null.
- [ ] GREEN: `private record IssuedTokens(AuthResult result, UUID refreshTokenId) {}`; `issueTokens` retorna `IssuedTokens(new AuthResult(...), newToken.getId())`; `login` usa `.result()`; `refresh` faz `stored.setReplacedBy(issued.refreshTokenId())` antes do save. API pública inalterada.

### Tarefa 9 — F-010: job de limpeza de refresh tokens
- Test: `auth/RefreshTokenCleanupJobTest.java` (novo) · Create: `auth/RefreshTokenCleanupJob.java`
- [ ] RED: `RefreshTokenCleanupJobTest` (@SpringBootTest test) salva `User` real (FK) + 3 tokens (`expiresAt` = now-40d/now-5d/now+1d); `job.purgeExpired()`; asserta o de 40d sumiu e `count()==2`. Estrutural (classe nova).
- [ ] GREEN: `@Component` com `@Scheduled(cron="0 0 3 * * *") purgeExpired()` chamando `refreshTokens.deleteExpired(Instant.now().minus(30, ChronoUnit.DAYS))`, log se removeu > 0.

---

## Onda 4 — IP & rate limiting

### Tarefa 10 — F-025: X-Forwarded-For da direita para a esquerda
- Test: `common/ClientIpTest.java` (novo) · Modify: `common/ClientIp.java`, `config/AppProperties.java`, `security/RateLimitFilter.java`, `page/PublicController.java:56,71`, `config/SecurityConfig.java:111`, `application-prod.properties`
- [ ] RED: `ClientIpTest` (MockHttpServletRequest) — `spoofEsquerdaIgnorado`: XFF `"66.66.66.66, 203.0.113.9, 10.0.0.2"`, remoteAddr `10.0.0.2`, `trustedProxies=["10.0.0.2"]`, trust=true → espera `203.0.113.9`; corpo atual (leftmost) retorna `66.66.66.66`.
- [ ] GREEN: `AppProperties.trustedProxies` (List, default `List.of()`). `ClientIp.resolve(request, trustForwarded, List<String> trustedProxies)` percorre XFF da direita→esquerda, retorna 1º hop não-confiável; lista vazia/nada → `getRemoteAddr()`. Atualizar os 3 chamadores + `application-prod.properties` (`app.trusted-proxies=${APP_TRUSTED_PROXIES:}`). Guardas: `listaVaziaCaiParaRemoteAddr`, `naoConfiaIgnoraXff`, `todosHopsConfiaveis`.

### Tarefa 11 — F-005: eviction do rate limit (Caffeine)
- Test: `security/RateLimitServiceTest.java` (novo) · Modify: `security/RateLimitService.java`, `pom.xml`
- [ ] RED: `evictaChavesAlemDoMaximo` — `new RateLimitService(2, Duration.ofMinutes(10))`, 5 IPs distintos em `allowAuth`, asserta `estimatedAuthKeys() <= 2`. Guarda `preservaLimiteAuth` (10 ok/11ª false).
- [ ] GREEN: adicionar dep Caffeine ao pom.xml (sem versão). Trocar os 3 `ConcurrentHashMap` por `Cache<String,Bucket>` (`maximumSize(50_000)`, `expireAfterAccess(10min)`). Construtor no-arg → construtor package-private `(int maxKeys, Duration idleTtl)`. Hook `estimatedAuthKeys()`. API pública intacta.

### Tarefa 12 — F-008: rate limit por usuário em /my/**
- Test: `security/MyWriteRateLimitIntegrationTest.java` (novo) · Create: `security/UserRateLimitFilter.java` · Modify: `security/RateLimitService.java`, `config/SecurityConfig.java`
- [ ] RED: register+login (IP dedicado) → token; 60× PATCH `/my/page` `{"theme":{}}` não-429, 61ª → 429; hoje a 61ª é 200.
- [ ] GREEN: `RateLimitService.allowUserWrite(sub)` (60/min, 4ª cache Caffeine). `UserRateLimitFilter` (OncePerRequestFilter) lê `sub` do `SecurityContext` (só após auth); barra escritas `/my/**`. Registrar `.addFilterAfter(new UserRateLimitFilter(...), BearerTokenAuthenticationFilter.class)`. Reusa `ProblemDetailWriter`.

---

## Onda 5 — SSRF & integridade

### Tarefa 13 — F-004: mitigação (cache DNS + testes do SsrfGuard)
- Test: `guardian/SsrfGuardTest.java` (novo) · Create: `common/DnsCachePolicy.java` (helper testável) · Modify: `RamoApiApplication.java` (chamar no main), `backend/README.md`
- [ ] RED: `SsrfGuardTest` (puro, IPs literais, offline) — bloqueia 127.0.0.1, [::1], 169.254.169.254, 10.x, 192.168.x, 0.0.0.0, esquema `javascript:`/`ftp:`; aceita 8.8.8.8. (SsrfGuard hoje sem teste → cobertura nova; se algum caso falhar, é bug a corrigir.) `DnsCachePolicyTest`: `DnsCachePolicy.apply()` → `Security.getProperty("networkaddress.cache.ttl")=="30"`.
- [ ] GREEN: `DnsCachePolicy.apply()` seta `networkaddress.cache.ttl=30`, `.negative.ttl=0` (security properties). Chamar em `RamoApiApplication.main` antes de `SpringApplication.run`. Documentar no README (nunca `=0` em prod). Pinning real: documentar como spike futuro.

### Tarefa 14 — F-013: FK no analytics (migração V3)
- Create: `db/migration/V3__analytics_fks.sql`, `analytics/AnalyticsCascadeTest.java` · Modify: `analytics/AnalyticsServiceConcurrencyTest.java`
- [ ] Ajustar `AnalyticsServiceConcurrencyTest` (regressão garantida): usar `User`+`Page` reais (slug `analytics-conc`) em vez de `pageId` aleatório (senão a FK viola e o `catch` engole → `count` não incrementa).
- [ ] RED: `AnalyticsCascadeTest` — cria user+page+group+link reais, grava `ClickEvent` via `recordClick`, deleta o link, asserta `clickEventRepository.count()==0`. Sem FK, os órfãos permanecem → falha.
- [ ] GREEN: `V3__analytics_fks.sql` — `DELETE` de órfãos (Passo 1) + 3 `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY ... ON DELETE CASCADE` (um por statement). Nenhuma mudança nas entidades.

---

## Verificação final

- `.\mvnw.cmd verify` completo (todos os testes + Flyway V1→V3 no boot).
- Reanálise adversarial por subagente: cada finding realmente fechado + sem regressão.
- Revisão de segurança do diff.
