# Auditoria de Segurança — Ramo API

**Escopo:** `backend/` (Spring Boot 3.5.6, Java 21, JWT HS256, H2/PostgreSQL, Flyway)
**Metodologia:** OWASP API Security Top 10 (2023) + secure code review guiado pelo contrato `docs/api-contrato.md`
**Modo:** read-only, análise estática do código-fonte
**Data:** 2026-07-06

---

## Seção 1 — Sumário executivo

### Contagem por severidade

| Severidade | Findings |
|---|---|
| Critical | 0 |
| High | 3 |
| Medium | 6 |
| Low | 9 |
| Info | 6 |
| **Total** | **24** |

### Top 5 riscos

1. **F-001 (High)** — `X-Forwarded-For` confiado sem lista de proxies conhecidos → **rate limit bypass trivial** (autenticação, analytics) e falsificação de IP em qualquer log/hash de visitante.
2. **F-002 (High)** — Timing attack no `AuthService.login` (comentário afirma "always run a hash comparison", mas o curto-circuito `user != null &&` faz com que BCrypt **não** rode quando o e-mail não existe) → enumeração de usuários pelo tempo de resposta.
3. **F-003 (High)** — Guardião faz `HttpClient` com `Redirect.NORMAL`; o `SsrfGuard` só valida a URL inicial. Uma URL pública que redireciona para `http://127.0.0.1/...` ou `http://169.254.169.254/...` **fura o SSRF guard** (o dono do link controla o servidor destino).
4. **F-004 (Medium)** — SSRF TOCTOU / DNS rebinding: `SsrfGuard` resolve DNS, depois `HttpClient` resolve de novo. Host malicioso com TTL 0 devolve IP público na primeira resolução e IP privado na segunda.
5. **F-005 (Medium)** — `RateLimitService` usa `ConcurrentHashMap` sem eviction. Como o IP vem de header spoofável (F-001), atacante rotaciona headers e explode a memória do JVM → DoS.

### Postura geral: 4 de 5 estrelas

**Base sólida com pontos de atenção antes do go-live.** O projeto já implementa (bem) muitas boas práticas raras em APIs "greenfield": BCrypt cost 12, refresh token opaco com hash + rotação + detecção de reuso, senhas nunca logadas, DTOs em vez de entidades no `@RequestBody`, `@Valid` universal, `SafeUrl` anti-`javascript:/data:/file:`, `SsrfGuard` no Guardião, CSP restritiva, CORS restrito, Problem Details sem stack trace, análise fail-fast de segredos em prod, migrations com Flyway, `ddl-auto=none`, `open-in-view=false`, `MODE=PostgreSQL` no H2, e checagem de ownership em todos os endpoints `/my/**`. **BOLA/BOPLA — o pior risco tipicamente encontrado nesse tipo de API — não foi identificado em nenhum endpoint.**

Os problemas restantes são de dois grupos:

- **Corrigir antes de deploy:** F-001 (spoof de IP), F-002 (timing), F-003 (SSRF via redirect). Esses três são High e são explorações realistas na Internet aberta.
- **Corrigir em sprint seguinte:** hardening de rate limit (F-005, F-006), robustez de JWT (F-007), rate limit no público (F-006), gaps LGPD (F-018), housekeeping do refresh_token (F-013).

Nenhum finding é Critical (nada exploração remota trivial que dê RCE/takeover/vazamento massivo antes de autenticar). **Recomenda-se, no entanto, corrigir F-001/F-002/F-003 antes de qualquer deploy público.**

---

## Seção 2 — Inventário de endpoints

| Método | Path | Controller | Autenticação | Autorização | Observações |
|---|---|---|---|---|---|
| POST | /api/v1/auth/register | `AuthController#register` | permitAll | — | Rate limit 10/min por IP. Cria usuário + página não-publicada. |
| POST | /api/v1/auth/login | `AuthController#login` | permitAll | — | Rate limit 10/min por IP. Set-Cookie httpOnly SameSite=Strict. |
| POST | /api/v1/auth/refresh | `AuthController#refresh` | permitAll (cookie) | — | Rotação + detecção de reuso. |
| POST | /api/v1/auth/logout | `AuthController#logout` | permitAll (cookie) | — | Revoga refresh atual e limpa cookie. |
| GET | /api/v1/public/pages/{slug} | `PublicController#getPage` | permitAll | — | 404 idêntico para inexistente/despublicado. **Sem rate limit.** |
| POST | /api/v1/public/pages/{slug}/views | `PublicController#registerView` | permitAll | — | 60/min por IP. Dedup por hash diário. |
| POST | /api/v1/public/pages/{slug}/links/{id}/clicks | `PublicController#registerClick` | permitAll | — | 60/min. Verifica ownership do link ↔ página. |
| GET | /api/v1/public/pages/{slug}/qr?format= | `PublicController#qr` | permitAll | — | Sem rate limit; gera imagem 512×512. |
| GET | /api/v1/public/pages/{slug}/vcard | `PublicController#vcard` | permitAll | — | Sem rate limit. |
| GET | /api/v1/me | `MeController#me` | JWT | user==self via `CurrentUser.id()` | |
| PATCH | /api/v1/me | `MeController#update` | JWT | idem | Só atualiza `displayName`. Sem trocar senha/e-mail. |
| GET | /api/v1/my/page | `MyPageController#get` | JWT | ownership (findByUserId) | |
| PATCH | /api/v1/my/page | `MyPageController#update` | JWT | ownership | Atualiza tema, bio, published, pix, vcard, social. |
| PUT | /api/v1/my/page/hours | `MyPageController#updateHours` | JWT | ownership | Substitui a agenda semanal. |
| GET | /api/v1/my/groups | `MyGroupController#list` | JWT | ownership | |
| POST | /api/v1/my/groups | `MyGroupController#create` | JWT | ownership | |
| PATCH | /api/v1/my/groups/{id} | `MyGroupController#update` | JWT | ownership via `findByIdAndPage_Id` | |
| DELETE | /api/v1/my/groups/{id} | `MyGroupController#delete` | JWT | idem | |
| POST | /api/v1/my/links | `MyLinkController#create` | JWT | ownership via grupo | Valida URL com `Urls.isSafeHttpUrl`. |
| PATCH | /api/v1/my/links/{id} | `MyLinkController#update` | JWT | ownership via `findByIdAndGroup_Page_Id` | |
| PATCH | /api/v1/my/links/reorder | `MyLinkController#reorder` | JWT | ownership | Rejeita IDs fora da página. |
| DELETE | /api/v1/my/links/{id} | `MyLinkController#delete` | JWT | ownership | |
| GET | /api/v1/my/analytics | `MyAnalyticsController#analytics` | JWT | ownership | `from/to` opcionais; default 30d. |
| GET | /api/v1/my/links/health | `MyLinkHealthController#health` | JWT | ownership | Status do Guardião. |
| GET | /actuator/health | Spring Actuator | permitAll | — | Único endpoint de actuator exposto. |

**Sem endpoints administrativos, sem roles, sem `@PreAuthorize`** — o modelo é *"usuário autenticado só enxerga a própria página"*, imposto no service via `CurrentUser.id() → findByUserId(...)`. Verificação uniforme e correta em todos os `/my/**`.

---

## Seção 3 — Findings detalhados

---

### [F-001] Cabeçalho `X-Forwarded-For` confiado sem lista de proxies (spoof de IP e bypass de rate limit)

- **Categoria:** OWASP API4 (Unrestricted Resource Consumption) / API8 (Security Misconfiguration)
- **Severidade:** High
- **Confiança:** Confirmado
- **CWE:** CWE-348 (Use of Less Trusted Source)
- **Localização:** `backend/src/main/java/bio/ramo/api/common/ClientIp.java:10-23`
- **Descrição / Impacto:**
  `ClientIp.resolve()` lê `X-Forwarded-For` (ou `X-Real-IP`) sem verificar se a conexão vem de um proxy conhecido. Como o header é livremente controlado pelo cliente, qualquer atacante:
  - **Fura o rate limit** — envia um `X-Forwarded-For` diferente a cada requisição e cada bucket vira novo. Assim contorna os 10 req/min de `/auth/*` (brute force de login, spam de registro) e 60 req/min de `/views` e `/clicks` (inflar analytics de qualquer página).
  - **Envenena o hash de visitante** — o mesmo header spoofado entra no `VisitorHashService`, permitindo forjar/inflar/reduzir métricas do dono.
- **Evidência:**
  ```java
  public static String resolve(HttpServletRequest request) {
      String forwarded = request.getHeader("X-Forwarded-For");
      if (forwarded != null && !forwarded.isBlank()) {
          int comma = forwarded.indexOf(',');
          String first = comma > 0 ? forwarded.substring(0, comma) : forwarded;
          return first.trim();
      }
      String realIp = request.getHeader("X-Real-IP");
      // ...
      return request.getRemoteAddr();
  }
  ```
- **Correção sugerida:**
  Confiar em `X-Forwarded-For` apenas quando `request.getRemoteAddr()` está numa lista configurável de IPs de proxy (o load balancer/CDN). Em produção use `ForwardedHeaderFilter` (Spring) ou a propriedade `server.forward-headers-strategy=native` + reverse proxy que reescreva o header. Adicionar `app.trusted-proxies` em `AppProperties` e permitir só o IP mais à direita da cadeia como cliente real.
  ```java
  @Component
  public class ClientIp {
      private final Set<String> trustedProxies; // injetado de AppProperties
      public String resolve(HttpServletRequest req) {
          String remote = req.getRemoteAddr();
          if (!trustedProxies.contains(remote)) return remote;
          String xff = req.getHeader("X-Forwarded-For");
          if (xff == null || xff.isBlank()) return remote;
          // Percorra da direita (proxy) para a esquerda, descartando IPs de trusted.
          String[] hops = xff.split(",");
          for (int i = hops.length - 1; i >= 0; i--) {
              String ip = hops[i].trim();
              if (!trustedProxies.contains(ip)) return ip;
          }
          return remote;
      }
  }
  ```
  Enquanto a lista de proxies não estiver configurada, **cair para `getRemoteAddr()` puro** em produção.

---

### [F-002] Timing attack no login viabiliza enumeração de usuários

- **Categoria:** OWASP API2 (Broken Authentication)
- **Severidade:** High
- **Confiança:** Confirmado
- **CWE:** CWE-208 (Observable Timing Discrepancy) / CWE-204 (Response Discrepancy in Information Exposure)
- **Localização:** `backend/src/main/java/bio/ramo/api/auth/AuthService.java:69-74`
- **Descrição / Impacto:**
  O comentário diz *"Always run a hash comparison to reduce timing side-channels"*, mas o operador `&&` faz curto-circuito: quando `user == null`, `passwordEncoder.matches(...)` **não** é chamado. BCrypt cost 12 leva ~200 ms; um login com e-mail inexistente responde em ~1-5 ms. Atacante mede o tempo de resposta e enumera contas registradas — anula a defesa anti-enumeração desenhada em `register` (mensagens genéricas para e-mail).
- **Evidência:**
  ```java
  User user = users.findByEmailIgnoreCase(email).orElse(null);
  // Always run a hash comparison to reduce timing side-channels; generic error.
  boolean ok = user != null && passwordEncoder.matches(rawPassword, user.getPasswordHash());
  if (!ok) {
      throw ApiException.unauthorized("E-mail ou senha inválidos.");
  }
  ```
- **Correção sugerida:**
  Rodar sempre um `matches` — contra um hash pré-computado quando o usuário não existe:
  ```java
  private static final String DUMMY_HASH =
      new BCryptPasswordEncoder(12).encode("dummy-password-for-timing-side-channel");

  User user = users.findByEmailIgnoreCase(email).orElse(null);
  String hash = user != null ? user.getPasswordHash() : DUMMY_HASH;
  boolean matches = passwordEncoder.matches(rawPassword, hash);
  boolean ok = user != null && matches;
  if (!ok) {
      throw ApiException.unauthorized("E-mail ou senha inválidos.");
  }
  ```
  (O `matches` roda mesmo quando `user == null` para consumir o tempo.)

---

### [F-003] `HttpClient` do Guardião segue redirects sem re-checar SSRF → bypass de SSRF guard

- **Categoria:** OWASP API7 (SSRF)
- **Severidade:** High
- **Confiança:** Confirmado
- **CWE:** CWE-918 (SSRF)
- **Localização:** `backend/src/main/java/bio/ramo/api/guardian/LinkGuardianService.java:38-42`, `67-91` + `SsrfGuard.java:17-42`
- **Descrição / Impacto:**
  O `HttpClient` é construído com `.followRedirects(HttpClient.Redirect.NORMAL)` e o `SsrfGuard` só valida a URL de entrada. Um atacante cadastra um link **público** que responde 302/307/308 para `http://127.0.0.1:8080/actuator/...`, `http://169.254.169.254/latest/meta-data/` (metadata do EC2/GCP), `http://10.0.0.5/`, etc. Como qualquer usuário autenticado pode criar links (o dono é atacante), esse é um SSRF autenticado explorável na Internet aberta, com potencial de exfiltrar credenciais IAM de cloud (via metadata), sondar a rede interna, ou tocar serviços internos sem auth.
  Note ainda que o Guardião registra apenas OK/BROKEN (dono do link vê o statusCode indiretamente pelo estado). Mas o pedido *sai*, então SSRF blind (efeitos colaterais em serviços internos) é totalmente viável.
- **Evidência:**
  ```java
  this.httpClient = HttpClient.newBuilder()
          .connectTimeout(Duration.ofMillis(props.getGuardian().getTimeoutMs()))
          .followRedirects(HttpClient.Redirect.NORMAL)   // <— segue redirect sem re-check
          .build();
  // ...
  public HealthStatus check(String url) {
      if (!ssrfGuard.isSafeToFetch(url)) {
          return HealthStatus.BROKEN;
      }
      // HEAD → segue Location: sem revalidar o destino
  }
  ```
- **Correção sugerida:**
  Desligar redirects automáticos e implementar o loop manualmente, revalidando cada `Location`:
  ```java
  this.httpClient = HttpClient.newBuilder()
          .connectTimeout(Duration.ofMillis(props.getGuardian().getTimeoutMs()))
          .followRedirects(HttpClient.Redirect.NEVER)     // <—
          .build();

  private HealthStatus checkFollowing(String url, Duration timeout, int maxHops) {
      String current = url;
      for (int hop = 0; hop < maxHops; hop++) {
          if (!ssrfGuard.isSafeToFetch(current)) return HealthStatus.BROKEN;
          HttpRequest req = HttpRequest.newBuilder(URI.create(current))
                  .method("HEAD", HttpRequest.BodyPublishers.noBody())
                  .timeout(timeout)
                  .header("User-Agent", "RamoGuardian/1.0").build();
          HttpResponse<Void> res = httpClient.send(req, HttpResponse.BodyHandlers.discarding());
          int code = res.statusCode();
          if (code >= 300 && code < 400) {
              String loc = res.headers().firstValue("Location").orElse(null);
              if (loc == null) return HealthStatus.BROKEN;
              current = URI.create(current).resolve(loc).toString();
              continue;
          }
          return (code >= 200 && code < 400) ? HealthStatus.OK : HealthStatus.BROKEN;
      }
      return HealthStatus.BROKEN;
  }
  ```
  Combine com F-004 abaixo.

---

### [F-004] SSRF TOCTOU / DNS rebinding no `SsrfGuard`

- **Categoria:** OWASP API7 (SSRF)
- **Severidade:** Medium
- **Confiança:** Provável
- **CWE:** CWE-367 (TOCTOU) + CWE-918
- **Localização:** `backend/src/main/java/bio/ramo/api/guardian/SsrfGuard.java:22-35` + `LinkGuardianService.java:73-91`
- **Descrição / Impacto:**
  `SsrfGuard` faz `InetAddress.getAllByName(host)`, inspeciona os endereços, e volta `true`. Em seguida `HttpClient.send(URI.create(url), ...)` resolve o DNS **de novo**. Se o TTL do host malicioso for 0, a segunda resolução pode devolver um IP diferente da primeira — um servidor DNS controlado pelo atacante devolve `1.2.3.4` no `getAllByName` e `127.0.0.1` no `HttpClient`. Exploração menos trivial que F-003, mas real.
- **Evidência:** os dois lookups estão em código separado, sem *pinning* de IP entre o guard e o fetch.
- **Correção sugerida:**
  Resolver o IP no guard, **fixar o IP** e construir a URI com o IP diretamente (definindo `Host` header original para preservar SNI/vhost):
  ```java
  InetAddress[] addrs = InetAddress.getAllByName(host);
  for (InetAddress a : addrs) if (isBlocked(a)) return unsafe();
  // Escolha o primeiro seguro; passe adiante como IP pinned.
  String pinnedHost = addrs[0].getHostAddress();
  // Passar pinnedHost e originalHost adiante para o fetcher usar em URI e header Host.
  ```
  Alternativamente, na JVM 21+, use `HttpClient` custom com `DnsResolver` que devolva o IP já validado. Ou, mais simples: bloqueie a família toda de IPs privados **também** na resposta usando `HttpClient` com `.proxy(...)` interceptado — mas o *pinning* é o mais robusto.
  Nota: `URI.create(url).getHost()` pode retornar valores diferentes do que `HttpClient` envia (ex.: colchetes IPv6, IDN); use a mesma representação nos dois lados.

---

### [F-005] `RateLimitService` sem eviction — DoS por memória com IPs (spoofados) infinitos

- **Categoria:** OWASP API4 (Unrestricted Resource Consumption)
- **Severidade:** Medium
- **Confiança:** Confirmado
- **CWE:** CWE-770 (Allocation of Resources Without Limits)
- **Localização:** `backend/src/main/java/bio/ramo/api/security/RateLimitService.java:18-19, 33-35`
- **Descrição / Impacto:**
  Os buckets ficam num `ConcurrentHashMap<String, Bucket>` sem expiração nem limite de tamanho. Combinado com F-001, um atacante rotaciona `X-Forwarded-For` (ou fabrica IPv6 aleatórios) e cria um bucket novo a cada request → cresce sem parar até OOM. Mesmo sem spoof, IPv6 vs. escala natural sob bot traffic pode levar a milhões de entradas.
- **Evidência:**
  ```java
  private final ConcurrentHashMap<String, Bucket> authBuckets = new ConcurrentHashMap<>();
  private final ConcurrentHashMap<String, Bucket> analyticsBuckets = new ConcurrentHashMap<>();
  // ...
  return map.computeIfAbsent(key == null ? "unknown" : key, k -> factory.get());
  ```
- **Correção sugerida:**
  Trocar por um cache com eviction (Caffeine) com TTL correspondente à janela + capacidade máxima:
  ```java
  private final Cache<String, Bucket> authBuckets = Caffeine.newBuilder()
          .expireAfterAccess(Duration.ofMinutes(10))
          .maximumSize(50_000)
          .build();

  public boolean allowAuth(String ip) {
      return authBuckets.get(ip, k -> newBucket(10, Duration.ofMinutes(1))).tryConsume(1);
  }
  ```
  (Adicionar `com.github.ben-manes.caffeine:caffeine` como dependência.)

---

### [F-006] Endpoints públicos de leitura sem rate limit (scraping / DoS de CPU)

- **Categoria:** OWASP API4 (Unrestricted Resource Consumption)
- **Severidade:** Medium
- **Confiança:** Confirmado
- **CWE:** CWE-770
- **Localização:** `backend/src/main/java/bio/ramo/api/security/RateLimitFilter.java:38-42` (só cobre auth e analytics); `PublicController.java:47-95`
- **Descrição / Impacto:**
  `GET /public/pages/{slug}` (payload denso, N+1-friendly), `GET /public/pages/{slug}/qr` (ZXing gera QR 512×512 em CPU/heap) e `GET /public/pages/{slug}/vcard` **não passam pelo rate limit**. Scraper industrial pode drenar CPU/DB. QR sem rate limit + tamanho fixo de 512 é abuso barato de gerar carga.
- **Evidência:** o `RateLimitFilter.doFilterInternal` só entra quando `isAuthPath` OU `isAnalyticsWrite`; qualquer outra requisição pública passa livre.
- **Correção sugerida:**
  Adicionar buckets separados para GET público (ex.: 120/min) e QR/vCard (ex.: 30/min), e usar cache com CDN à frente. Também considerar `Cache-Control: public, max-age=60` no `getPage`.
  ```java
  } else if ("GET".equalsIgnoreCase(request.getMethod()) && path.startsWith("/api/v1/public/pages/")) {
      allowed = rateLimits.allowPublicRead(ip);
  }
  ```

---

### [F-007] `JwtDecoder` sem `JwtIssuerValidator`/`JwtAudienceValidator`

- **Categoria:** OWASP API2 (Broken Authentication) / API8
- **Severidade:** Medium
- **Confiança:** Confirmado
- **CWE:** CWE-345 (Insufficient Verification of Data Authenticity)
- **Localização:** `backend/src/main/java/bio/ramo/api/config/SecurityConfig.java:61-65` (encoder emite `iss=ramo`, decoder não valida)
- **Descrição / Impacto:**
  O emissor grava `.issuer("ramo")` (`JwtService.java:30`), mas o decoder é apenas `NimbusJwtDecoder.withSecretKey(...)` sem `setJwtValidator`. Isso significa que só `exp`/`nbf` são checados. Se o mesmo `APP_JWT_SECRET` for reutilizado noutro serviço (comum quando um dev copia `.env`), tokens emitidos lá seriam aceitos aqui. Também há vazio de `aud` (nunca emitido nem validado).
- **Evidência:** ausência de `.setJwtValidator(JwtValidators.createDefaultWithIssuer("ramo"))`.
- **Correção sugerida:**
  ```java
  @Bean
  public JwtDecoder jwtDecoder() {
      NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(secretKey())
              .macAlgorithm(MacAlgorithm.HS256)
              .build();
      OAuth2TokenValidator<Jwt> withIssuer = JwtValidators.createDefaultWithIssuer("ramo");
      decoder.setJwtValidator(withIssuer);
      return decoder;
  }
  ```
  E, opcionalmente, incluir `.audience(List.of("ramo-api"))` na emissão + validador de audience.

---

### [F-008] `GET /my/**` sem rate limit → brute force autenticado / abuso de CRUD

- **Categoria:** OWASP API4
- **Severidade:** Medium
- **Confiança:** Confirmado
- **CWE:** CWE-770
- **Localização:** `RateLimitFilter.java:38-59` (só auth e analytics write)
- **Descrição / Impacto:**
  Um usuário autenticado (ou credencial vazada) pode chamar `POST /my/links`, `PATCH /my/page` etc. sem limite. Sem por-endpoint throttle, um bot pode: (a) criar milhares de links em uma conta comprometida; (b) exaurir I/O. É um vetor de abuso interno.
- **Correção sugerida:**
  Adicionar bucket "por-usuário" (chave = `sub` do JWT) para endpoints mutáveis, ex.: 60 escritas/min. Reutilize Caffeine (ver F-005).

---

### [F-009] `HttpMessageNotReadableException` e `JsonProcessingException` cobertos, mas 500 fallback pode vazar via logs correlacionáveis

- **Categoria:** API9 (Improper Inventory Management) / logging
- **Severidade:** Low
- **Confiança:** Suspeito
- **CWE:** CWE-209
- **Localização:** `GlobalExceptionHandler.java:66-72`
- **Descrição:**
  O handler de `Exception` responde 500 genérico e loga o cause completo com URI. Nada é vazado ao cliente. Está correto — mas o log inclui `req.getRequestURI()`, que pode conter dados sensíveis se aparecerem em querystring (não é o caso hoje, mas guarda). Info.
- **Correção sugerida:** manter como está; documente que URIs não devem ganhar queryparams sensíveis. Sem ação obrigatória.

---

### [F-010] `deleteExpired` do `RefreshTokenRepository` nunca é chamado (crescimento indefinido da tabela)

- **Categoria:** OWASP API4 / API8 (housekeeping)
- **Severidade:** Low
- **Confiança:** Confirmado
- **CWE:** CWE-772
- **Localização:** `backend/src/main/java/bio/ramo/api/auth/RefreshTokenRepository.java:21-24` (método existe, nenhum caller); grep confirma zero uso.
- **Descrição / Impacto:**
  Refresh tokens expirados/revogados nunca são apagados. Em cenário de reset, cada login gera uma linha; nunca some. O impacto é operacional (crescimento da tabela, degrada índice `uq_refresh_hash`) — não é vulnerabilidade direta.
- **Correção sugerida:** job `@Scheduled(cron = "0 0 3 * * *")` que chama `refreshTokens.deleteExpired(Instant.now().minus(30, DAYS))` (mantém alguma janela para audit).

---

### [F-011] Rotação de refresh não preenche `replacedBy` (gap de auditoria)

- **Categoria:** API2 (Broken Authentication)
- **Severidade:** Low
- **Confiança:** Confirmado
- **CWE:** CWE-778 (Insufficient Logging)
- **Localização:** `AuthService.java:97-102`
- **Descrição:**
  A coluna `replaced_by` existe no schema e no `RefreshToken`, mas em `refresh()` só se seta `revoked=true`. Fica impossível reconstruir a cadeia forense de rotações (linha A → linha B → linha C).
- **Evidência:**
  ```java
  stored.setRevoked(true);
  AuthResult result = issueTokens(user);
  // Best-effort audit link (new token id not exposed; we just mark rotation happened).
  refreshTokens.save(stored);
  ```
- **Correção sugerida:** fazer `issueTokens` devolver o `UUID id` da nova linha e setar `stored.setReplacedBy(newId)` antes do `save`.

---

### [F-012] `VCardService` não escapa `\r` → possível CRLF injection no vCard

- **Categoria:** Injection
- **Severidade:** Low
- **Confiança:** Provável
- **CWE:** CWE-113 (CRLF Injection)
- **Localização:** `backend/src/main/java/bio/ramo/api/page/VCardService.java:29-35`
- **Descrição / Impacto:**
  O `escape` converte `\n` mas não `\r`. Como o formato vCard usa `\r\n` como separador, um campo `phone`/`email`/`displayName` contendo `\r` (ex.: colado do editor) pode injetar propriedades adicionais no arquivo `.vcf`. Impacto real é baixo (o dono da página edita o próprio vCard; ela não ataca a si mesmo), mas se um dia houver colaboradores/admin com acesso a esses campos, vira relevante.
- **Correção sugerida:**
  ```java
  return s.replace("\\", "\\\\")
          .replace(";", "\\;")
          .replace(",", "\\,")
          .replace("\r", "")     // <—
          .replace("\n", "\\n");
  ```

---

### [F-013] `refresh_token` e analytics sem FK para `link`/`page` (integridade referencial)

- **Categoria:** Configuration / data integrity
- **Severidade:** Low
- **Confiança:** Confirmado
- **CWE:** CWE-1284 (Improper Validation of Specified Quantity in Input)
- **Localização:** `backend/src/main/resources/db/migration/V1__init.sql:120-128` (click_event) e :111-118 (view_event)
- **Descrição:**
  `click_event.link_id` e `page_id` não têm FK. Deletar um link/página deixa órfãos que jamais serão limpos e podem confundir o dashboard (linkId sem link correspondente). É integridade, não segurança stricto sensu, mas gera vazamento potencial se alguém reusar um UUID.
- **Correção sugerida:** nova migration `V2__analytics_fks.sql` com `ADD CONSTRAINT ... REFERENCES link(id) ON DELETE CASCADE` (e mesma coisa para `page`).

---

### [F-014] Sem endpoint para troca de senha ou exclusão de conta (gap LGPD + higiene de sessão)

- **Categoria:** LGPD compliance / API2
- **Severidade:** Low
- **Confiança:** Confirmado (por ausência)
- **CWE:** CWE-1188 (Insecure Default Initialization) — analogia
- **Localização:** `MeController.java` só faz PATCH de `displayName`.
- **Descrição:**
  Sem "trocar senha", sem "esquecer minha senha", sem "excluir conta". A LGPD exige "direito ao esquecimento" (art. 18, VI) e para uma API com PII (e-mail, telefone, chave PIX) esse é obrigatório antes de operação comercial. Também, sem trocar senha, se a senha vazar o único recurso é o admin apagar a linha na mão.
- **Correção sugerida:**
  Backlog: `POST /me/password` (com verificação da senha atual), `POST /auth/password/forgot` + `POST /auth/password/reset` (token de reset com single-use + expiração), `DELETE /me` (cascata para `page`, `refresh_token`, tarja de analytics).

---

### [F-015] `PIX.key`, `phone`, `email` não validados por formato

- **Categoria:** Validation
- **Severidade:** Low
- **Confiança:** Confirmado
- **CWE:** CWE-20
- **Localização:** `UpdatePageRequest.java:33-42`
- **Descrição:**
  `PixInput.key(@Size max=140)` aceita qualquer string. `VCardInput.phone(@Size max=30)` aceita qualquer coisa. `VCardInput.email` só tem `@Size(max=254)`, sem `@Email`. Isso permite que o dono coloque bobagem que ainda cai no `.vcf` e no HTML da página. Impacto: má experiência do visitante, não vulnerabilidade explorável no backend — mas vale ter regex por keyType (CPF/CNPJ/EMAIL/PHONE/EVP).
- **Correção sugerida:**
  Adicionar `@Email` no vcard.email; validar chave PIX por `keyType`; aplicar regex de telefone E.164 opcional em `phone`.

---

### [F-016] Access token válido continua funcionando após troca de senha / logout (não há revocation list)

- **Categoria:** API2
- **Severidade:** Low
- **Confiança:** Confirmado
- **CWE:** CWE-613
- **Localização:** `JwtService.java` (emissão) — sem `jti`; sem `denylist`.
- **Descrição:**
  Logout revoga só o refresh; o access token continua válido por até 15 min. É a semântica-padrão para JWT stateless e o TTL curto mitiga bem. Só notável quando F-014 for implementado: uma troca de senha deve invalidar sessões vivas.
- **Correção sugerida:**
  Ao implementar troca de senha ou exclusão de conta, incluir `jti` no token + tabela `revoked_jti` com TTL igual ao access. Ou usar `passwordChangedAt` no user e comparar no `iat` do JWT via um `JwtValidator` custom.

---

### [F-017] `DevDataSeeder` loga credencial demo em INFO (`log.info("Login demo: {} / {}"`)

- **Categoria:** Logging
- **Severidade:** Low
- **Confiança:** Confirmado
- **CWE:** CWE-532 (Insertion of Sensitive Information into Log File)
- **Localização:** `DevDataSeeder.java:109`
- **Descrição:**
  Em dev-only (protegido por `@ConditionalOnProperty("app.seed.enabled","true")` + prod override). Se algum dev/CI deixar o profile errado ligado em prod, a senha vazará no log. Boa prática: nunca logar segredo, mesmo demo.
- **Correção sugerida:**
  ```java
  log.info("Seed concluído. Login demo: {} / (senha no README)", DEMO_EMAIL);
  ```

---

### [F-018] Sem política de retenção / anonimização documentada (LGPD)

- **Categoria:** LGPD / Data governance
- **Severidade:** Info
- **Confiança:** Confirmado (por ausência)
- **CWE:** —
- **Localização:** `README.md`, `docs/`
- **Descrição:**
  O sistema armazena PII (e-mail, telefone, chave PIX). Não há job de anonimização, nem prazo de retenção declarado, nem trilha de consentimento. Analytics são anonimizadas pela rotação de salt diária — ótimo — mas as PII do dono seguem para sempre. É Info porque não é bug de código; é operacional/legal.
- **Correção sugerida:** documentar em `docs/lgpd.md` prazo de retenção, rotina de deleção após inatividade, e resposta a pedidos titulares (base legal do art. 7º/11º).

---

### [F-019] Sem headers `Referrer-Policy` e `Permissions-Policy`

- **Categoria:** Security misconfiguration
- **Severidade:** Info
- **Confiança:** Confirmado
- **CWE:** CWE-1021 / CWE-693
- **Localização:** `SecurityConfig.java:102-109`
- **Descrição:**
  A CSP `default-src 'none'` já é muito estrita (defesa contra XSS reflectida numa resposta JSON). Falta:
  - `Referrer-Policy: no-referrer` — protege o Referer de vazar tokens em query.
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()` — irrelevante para API mas quase de graça e responde bem em pentest.
  - `Cache-Control: no-store` para respostas de `/auth/*` e `/me` (impede caches compartilhados).
- **Correção sugerida:**
  ```java
  .headers(h -> h
      .contentTypeOptions(Customizer.withDefaults())
      .frameOptions(HeadersConfigurer.FrameOptionsConfig::deny)
      .httpStrictTransportSecurity(...)
      .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'none'; frame-ancestors 'none'; base-uri 'none'"))
      .referrerPolicy(rp -> rp.policy(ReferrerPolicy.NO_REFERRER))
      .permissionsPolicy(p -> p.policy("camera=(), microphone=(), geolocation=()")))
  ```
  E `Cache-Control: no-store` no `AuthController` e `MeController`.

---

### [F-020] `Register` retorna 409 diferente de 201 → enumeração de e-mail sobreviveria mesmo com generic message

- **Categoria:** API2 (Broken Authentication) — enumeração
- **Severidade:** Info
- **Confiança:** Provável
- **CWE:** CWE-204
- **Localização:** `AuthService.java:52-55`
- **Descrição:**
  Mesmo com mensagem genérica, o status **409** contra **201** distingue "e-mail já existia" de "e-mail livre". Atacante tenta com slug único, se 201 → e-mail livre; 409 → e-mail existente. Registro público é um trade-off: para verdadeiramente evitar enumeração seria necessário aceitar o registro e mandar e-mail de confirmação. Não crítico para MVP.
- **Correção sugerida:** ao implementar verificação de e-mail, mover a checagem de "e-mail já existente" para o passo de confirmação (silencioso). Enquanto isso, é Info.

---

### [F-021] IPv6 e comas em `X-Forwarded-For` cortados por índice — parsing frágil

- **Categoria:** Parsing / robustez
- **Severidade:** Info
- **Confiança:** Confirmado
- **CWE:** CWE-20
- **Localização:** `ClientIp.java:14-16`
- **Descrição:**
  `String first = comma > 0 ? forwarded.substring(0, comma) : forwarded;` corta em qualquer vírgula. IPv6 puro (`2001:db8::1`) não usa vírgula, então ok — mas listas com colchetes / múltiplas entradas parseiam a primeira. Confiar cegamente no "first hop" também é o padrão errado quando há múltiplos proxies. Já coberto por F-001.
- **Correção sugerida:** ver F-001 (percorra da direita, descartando trusted).

---

### [F-022] Sem endpoint público para reportar CSP violation / observabilidade de segurança

- **Categoria:** API9 (Improper Inventory Management)
- **Severidade:** Info
- **Confiança:** Confirmado
- **CWE:** —
- **Descrição:** Nada crítico. Um endpoint `/csp-report` (report-only inicialmente) ajuda a detectar tentativas de injeção. Só para consideração futura.

---

### [F-023] `spring.jpa.open-in-view=false` — OK. `spring.mvc.dispatch-options-request` não setado

- **Categoria:** API8
- **Severidade:** Info
- **Confiança:** Confirmado
- **Descrição:** `OPTIONS` está `permitAll` (correto para CORS preflight). Configuração está boa.

---

### [F-024] Tamanho máximo de request body não é limitado explicitamente

- **Categoria:** API4
- **Severidade:** Info
- **Confiança:** Confirmado
- **CWE:** CWE-770
- **Localização:** `application.properties`
- **Descrição:** Spring Boot default é 2 MB (`spring.servlet.multipart.max-request-size` = 10 MB para multipart, mas não usamos multipart). Para JSON, `server.tomcat.max-swallow-size` e `spring.codec.max-in-memory-size` seguem defaults. Aplicar `server.max-http-request-header-size=16KB` e limitar body JSON (por exemplo com `HttpMessageConverter` custom ou filter) protege contra `POST` gigantes.
- **Correção sugerida:**
  ```properties
  spring.mvc.async.request-timeout=10000
  server.tomcat.max-http-form-post-size=1MB
  ```

---

## Seção 4 — Roadmap priorizado

### Quick wins (esta sprint, antes de qualquer deploy público)

1. **F-002** — Rodar BCrypt sempre no login (fix de 3 linhas). Elimina enumeração por timing.
2. **F-003** — Trocar `Redirect.NORMAL` por `NEVER` e revalidar cada hop no Guardião. Elimina o pior vetor de SSRF.
3. **F-001** — Configurar `trusted-proxies` (mesmo que seja lista vazia por enquanto), caindo para `getRemoteAddr()`. Sem isso, o rate limit é enfeitite.
4. **F-007** — Adicionar `JwtIssuerValidator` no decoder.
5. **F-017** — Retirar senha demo do log.
6. **F-019** — Adicionar Referrer-Policy, Permissions-Policy, Cache-Control em `/auth/*` e `/me`.

### Médio prazo (próxima sprint, antes de crescer o produto)

1. **F-005** — Trocar `ConcurrentHashMap` por Caffeine com eviction.
2. **F-006** — Rate limit para GET públicos e QR.
3. **F-008** — Rate limit por usuário nos `/my/**` mutáveis.
4. **F-004** — DNS pinning entre `SsrfGuard` e `HttpClient` (endereça DNS rebinding).
5. **F-010** — Job `@Scheduled` limpando `refresh_token` expirados.
6. **F-011** — Preencher `replaced_by` na rotação (audit trail).
7. **F-012** — Escapar `\r` no `VCardService`.
8. **F-013** — Migration V2 com FKs em `click_event` e `view_event`.
9. **F-015** — Validações finas de PIX / phone / email.

### Longo prazo (roadmap de produto)

1. **F-014** — Password change / password reset / delete account. Bloqueante para LGPD.
2. **F-016** — Revogação de access token via `jti` denylist ou `passwordChangedAt`.
3. **F-018** — Política de retenção e anonimização documentada (LGPD).
4. **F-020** — Fluxo de confirmação de e-mail (elimina enumeração).
5. **F-022** — Endpoint CSP-report / audit log de ações sensíveis.
6. **F-024** — Configurar limites explícitos de payload.

---

## Seção 5 — Itens fora do escopo do código

Estes itens dependem de infraestrutura/operação, não do repositório:

- **HTTPS/TLS** — obrigatório em prod (o cookie de refresh já é `Secure`; sem HTTPS o cookie não é enviado, quebrando a API — que é a defesa correta). Terminar TLS 1.2+ no proxy/CDN.
- **WAF** — Cloudflare/AWS WAF/etc. como primeira barreira para rate limit distribuído, bot management, geo-blocks. **Complementa F-005/F-006/F-008 sem substituí-los.**
- **SIEM / logs centralizados** — encaminhar `WARN`/`ERROR` do `bio.ramo` para stack de observabilidade; alertar em: 401 spikes, 429 spikes, `unexpected error` handler acionado.
- **Backups + PITR do PostgreSQL** — não é código, mas parte de disponibilidade e LGPD.
- **Rotação de `APP_JWT_SECRET`** — planejar procedimento de rotação (aceitar 2 chaves simultâneas por N horas).
- **Segredos em vault** — não checar `.env` em git; usar AWS Secrets Manager / GCP Secret Manager / etc.
- **Pentest externo** — antes do lançamento comercial, terceirizar um pentest com foco em F-003 (SSRF cadeia de redirect), F-001 (spoof) e força bruta de login.
- **Dependency SCA em CI** — habilitar Dependabot/Snyk para o `pom.xml` (nenhum CVE conhecido nas versões atuais que apareceu na leitura, mas monitorar).
- **Retenção de logs** — 90 dias é um número razoável para prod; mais que isso já é dado pessoal (LGPD art. 15).

---

## Perguntas ao time (ambiguidades não classificadas como findings)

1. **Deploy target definido?** Muitas decisões dependem: se for AWS EC2/EKS, `169.254.169.254` (metadata IMDS) precisa estar bloqueado ou usar IMDSv2 obrigatório. Se for Cloud Run / Fluid / Vercel etc., isso muda.
2. **Como o frontend renderiza `bio` e `title`?** Se for HTML puro, precisa sanitizar (o backend só armazena texto; XSS armazenado seria bug do frontend). Confirmar que a renderização é via React/Vue com escape padrão.
3. **Refresh cookie path `/api/v1/auth`** — se o frontend estiver noutro domínio (por CORS `allowCredentials=true`), `SameSite=Strict` bloqueia envio em navegação inicial. Confirmar que o frontend sempre chama refresh em background e nunca dependa de navegação top-level.
4. **Chave PIX pode ser CPF?** Se sim, CPF em texto claro é dado sensível (LGPD). Considerar hash ou não armazenar chave — mas o produto exige exibi-la, então cria conflito com LGPD; documente a base legal.
5. **`app.public-base-url` é usado no vCard `URL:` e no QR content** — se for `http://localhost:5173` em dev por engano em prod, QR fica quebrado. Considere validar no boot que em prod ele começa com `https://`.

---

## Anexo — Remediação aplicada (2026-07-06, orquestrador Fable 5)

Após a auditoria, os três findings **High** foram corrigidos e verificados (`mvnw verify`: 22/22 testes verdes, BUILD SUCCESS). Correções:

| Finding | Sev. | Status | Correção |
|---|---|---|---|
| **F-001** X-Forwarded-For confiado cegamente | High | ✅ Corrigido | Novo flag `app.trust-forwarded-headers` (default `false`). `ClientIp.resolve(request, trust)` só honra `X-Forwarded-For`/`X-Real-IP` quando ligado; caso contrário usa o socket peer. Ligar só atrás de proxy confiável. |
| **F-002** Timing attack / enumeração no login | High | ✅ Corrigido | `AuthService.login` agora roda BCrypt sempre — contra o hash real ou contra um `dummyHash` (gerado no boot com o mesmo encoder/custo) quando o e-mail não existe. |
| **F-003** SSRF via redirects no Guardião | High | ✅ Corrigido | `HttpClient` do Guardião passou a `Redirect.NEVER`. Um 3xx já conta como "link vivo", então o health check não perde função e o `SsrfGuard` deixa de ser furado por redirect para host interno. |
| **F-006** Rate limit ausente em GET público | Medium | ✅ Corrigido | Novo balde `allowPublicRead` (120 req/min por IP) cobrindo `GET /public/pages/**` (inclui QR e vCard, que são custosos). |

### Findings remanescentes (aceitos como residual / próximo ciclo)

- **F-004** (SSRF TOCTOU / DNS rebinding, Medium): janela estreita — exige DNS malicioso com TTL curto competindo com um job em background de 6h. Mitigação completa (resolver→validar→conectar ao IP fixado preservando Host/SNI) fica para o próximo ciclo por exigir cliente HTTP customizado. O fix de F-003 já remove o vetor fácil (redirect).
- **F-005** (mapa de rate limit sem eviction, Medium): **substancialmente mitigado** por F-001 — sem spoofing de IP, um atacante não gera chaves distintas ilimitadas sem possuir os IPs. Mover para store compartilhado com expiração (Caffeine/Redis) quando for multi-instância.
- **F-007** (JWT sem `issuer`/`audience` validator, Medium): hardening. Com HMAC de emissor único o risco prático é baixo; adicionar claim `iss`/`aud` + validador ao migrar para multi-serviço.
- **F-008** (`/my/**` sem rate limit por usuário, Medium): endpoints autenticados; adicionar balde por `sub` do JWT no próximo ciclo.
- Demais Low/Info: ver seções acima; nenhum bloqueia deploy.

**Conclusão:** sem findings Critical ou High em aberto. A API está apta a deploy desde que, em produção, `APP_TRUST_FORWARDED_HEADERS` seja configurado de acordo com a topologia de proxy e o ambiente de nuvem bloqueie o acesso ao endpoint de metadata (IMDSv2 obrigatório em AWS).

---

## Anexo 2 — Remediação de segurança (2026-07-08, TDD por finding)

Segundo ciclo de remediação, cada correção com teste de reprodução (RED → fix → GREEN). `mvnw verify`: 90/90 testes verdes. Uma reanálise adversarial independente confirmou todos os findings **FECHADOS**, sem regressões. Plano em `docs/superpowers/plans/2026-07-08-correcoes-seguranca.md`.

| Finding | Sev. | Correção | Teste |
|---|---|---|---|
| **F-004** DNS rebinding (TOCTOU) | Medium | Mitigação: TTL de cache DNS positivo fixado em 30s no boot (`DnsCachePolicy`, chamado no `main`), fechando a janela entre as duas resoluções. Pinning real (Apache HttpClient 5 + DnsResolver) documentado como spike futuro — inviável de forma escopada no `java.net.http.HttpClient` sem quebrar SNI/HTTPS. `SsrfGuard` ganhou cobertura de regressão. | `SsrfGuardTest`, `DnsCachePolicyTest` |
| **F-005** Rate limit sem eviction | Medium | Mapas trocados por caches **Caffeine** (`maximumSize=50k` + `expireAfterAccess=10min`), teto rígido de memória sob flood de IPs. | `RateLimitServiceTest` |
| **F-007** JWT sem validar issuer | Medium | `jwtDecoder` valida `iss=ramo` via `createDefaultWithIssuer` (mantém exp/nbf). | `JwtIssuerValidationIntegrationTest` |
| **F-008** `/my/**` sem rate limit por usuário | Medium | Novo `UserRateLimitFilter` (após o Bearer filter) limita escritas a 120/min por `sub` (folga para o autosave). | `MyWriteRateLimitIntegrationTest`, `RateLimitServiceTest` |
| **F-025** XFF hop mais à esquerda | Medium | `ClientIp` percorre o `X-Forwarded-For` da **direita para a esquerda**, descartando `app.trusted-proxies`; sem lista, cai para o socket peer. | `ClientIpTest` |
| **F-013** Analytics sem FK | Low | Migração `V3__analytics_fks.sql`: FKs `ON DELETE CASCADE` em `view_event`/`click_event` (com limpeza de órfãos antes). | `AnalyticsCascadeTest` |
| **F-011** Rotação sem `replaced_by` | Low | `refresh()` liga a linha antiga à nova (trilha de auditoria). | `RefreshRotationAuditTest` |
| **F-010** `deleteExpired` sem caller | Low | `RefreshTokenCleanupJob` `@Scheduled` diário (retenção 30d). | `RefreshTokenCleanupJobTest` |
| **F-012** VCard sem escapar `\r` | Low | `escape` remove `\r` (anti-CRLF injection). | `VCardServiceTest` |
| **F-015** e-mail sem `@Email` | Low | `@Email` no `vcard.email` (telefone/PIX-por-tipo deferidos — risco de rejeitar entrada legítima). | `PageThemePatchIntegrationTest` |
| **F-026** URLs de imagem sem `@Size` | Low | `@Size(max=2048)` em background/cover/link `imageUrl` (500→400). | `LinkSanitizationIntegrationTest`, `PageThemePatchIntegrationTest` |
| **F-017** Senha demo no log | Low | Log sem a senha. | — (dev-only) |
| **F-019** Faltavam Referrer/Permissions-Policy | Info | Adicionados (`Cache-Control: no-store` já era default do Security). | `SecurityHeadersIntegrationTest` |
| **F-024** Sem limite de corpo/headers | Info | Limites conservadores em `application.properties`. | — (config) |

### Findings deferidos (com justificativa)

- **F-014** (troca/reset de senha, exclusão de conta) e **F-016** (revogação de access token) — são **features de produto** (exigem infra de e-mail e novos endpoints), não fixes; ciclo próprio.
- **F-018** (retenção LGPD) — política/documentação. **F-009/020/022/023** — info/sem-ação.
- **F-004 pinning real** — deferido para spike próprio (troca da camada HTTP); a mitigação de cache DNS reduz o risco no protótipo.

### Observações da reanálise (endereçadas em seguida)

1. ~~`ClientIp` usa `X-Real-IP` verbatim quando o XFF é inutilizável~~ → **corrigido**: os cabeçalhos (`X-Forwarded-For` e `X-Real-IP`) só são honrados quando o peer da conexão está em `trusted-proxies` — mesmo critério de confiança para os dois, e blindado contra binding atípico da lista.
2. ~~Limite de 60 escritas/min por usuário~~ → **ajustado para 120/min**, dando folga ao autosave do painel sem perder a proteção contra abuso.

**Conclusão do 2º ciclo:** os 13 findings acionáveis estão fechados e testados; nenhum Critical/High permanece; os itens deferidos são features/política de produto, não fixes.
