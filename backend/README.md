# Ramo API

Backend da **Ramo** — árvore de links (Linktree brasileiro) para criadores e estabelecimentos.
Java 21 (compilado com `--release 21`, roda no JDK 25) · Spring Boot 3.5 · Spring Security · JPA · Flyway.

## Como rodar

Pré-requisitos: JDK 21+ no `PATH` (o projeto compila para o bytecode 21). O Maven vem via wrapper (`mvnw`).

```bash
# testes + empacotamento (usa H2 em memória; não precisa de banco)
./mvnw verify          # Git Bash
.\mvnw.cmd verify      # PowerShell

# subir em desenvolvimento (perfil dev, H2 em memória, seed do Café Jardim)
./mvnw spring-boot:run
```

A API sobe em `http://localhost:8080`. Base dos endpoints: `/api/v1`.

Ao subir no perfil `dev`, o seeder cria a conta demo e a página **cafejardim** exatamente como no contrato:

- Página pública: `GET http://localhost:8080/api/v1/public/pages/cafejardim`
- Login demo: `demo@cafejardim.com.br` / `cafejardim123`

## Perfis e variáveis de ambiente

O perfil ativo vem de `SPRING_PROFILES_ACTIVE` (default `dev`).

### dev (default)
H2 em memória no modo PostgreSQL, segredos com defaults inseguros, seed ligado. Não exige nenhuma variável.

### prod
PostgreSQL e **todos os segredos obrigatórios via env** (a aplicação falha ao subir se faltar):

| Variável | Descrição |
|---|---|
| `SPRING_PROFILES_ACTIVE` | defina como `prod` |
| `DB_URL` | JDBC do PostgreSQL, ex. `jdbc:postgresql://host:5432/ramo` |
| `DB_USERNAME` / `DB_PASSWORD` | credenciais do banco |
| `APP_JWT_SECRET` | segredo HMAC do access token (**mínimo 32 bytes**) |
| `APP_ANALYTICS_SALT` | salt base do hash de analytics |
| `APP_CORS_ALLOWED_ORIGINS` | origens permitidas (CSV), ex. `https://ramo.bio` |
| `APP_PUBLIC_BASE_URL` | base pública para QR/vCard, ex. `https://ramo.bio` |
| `APP_MP_ACCESS_TOKEN` / `APP_MP_WEBHOOK_SECRET` | credencial de produção e assinatura secreta do webhook do Mercado Pago |
| `APP_MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` | envio de e-mail (STARTTLS, porta 587 por padrão) |
| `APP_UPLOADS_DIR` | pasta das fotos enviadas |
| `APP_TRUST_FORWARDED_HEADERS` | `true` **somente** se a app rodar atrás de um proxy reverso confiável que sobrescreve `X-Forwarded-For`/`X-Real-IP`. Default `false`. |
| `APP_TRUSTED_PROXIES` | IPs dos hops de proxy confiáveis (CSV) que aparecem no `X-Forwarded-For`. Necessário junto com `APP_TRUST_FORWARDED_HEADERS=true`; sem ele o XFF é ignorado (cai para o peer do socket). |

No prod o cookie de refresh é sempre `Secure`; o seed nunca roda.

> **`APP_TRUST_FORWARDED_HEADERS`** controla como o IP do cliente é resolvido para rate limiting e para o hash de analytics. Cabeçalhos `X-Forwarded-*` são forjáveis por qualquer cliente; por isso o default é `false` (usa o endereço do socket). Ligue **apenas** quando houver um proxy/load balancer confiável na frente e liste os IPs dos proxies em `APP_TRUSTED_PROXIES`. O IP real é extraído percorrendo o `X-Forwarded-For` **da direita para a esquerda**, descartando os proxies confiáveis e tomando o primeiro hop não-confiável — um valor forjado à esquerda é ignorado. Os cabeçalhos (`X-Forwarded-For` **e** `X-Real-IP`) só são honrados quando a conexão chega **de** um dos proxies listados (o peer do socket está em `APP_TRUSTED_PROXIES`); caso contrário são ignorados e usa-se o peer.

No `docker-compose` da raiz, o Tomcat já lê o IP real vindo do Caddy (`server.forward-headers-strategy=native`): **não** ligue `APP_TRUST_FORWARDED_HEADERS` junto.

## Contrato de API

Fonte da verdade: `../docs/api-contrato.md` e `../docs/api-painel.md` (que traz também conta, planos, pagamento e domínio próprio). Todos os endpoints de lá estão implementados:

- **Auth**: `POST /auth/register|login|refresh|logout`
- **Público**: `GET /public/pages/{slug}`, `POST .../views`, `POST .../links/{id}/clicks`, `GET .../qr?format=svg|png`, `GET .../vcard`
- **Conta**: `GET|PATCH /me`
- **Página**: `GET|PATCH /my/page`, `PUT /my/page/hours`
- **Grupos/Links**: `GET|POST /my/groups`, `PATCH|DELETE /my/groups/{id}`, `POST /my/links`, `PATCH|DELETE /my/links/{id}`, `PATCH /my/links/reorder`
- **Analytics**: `GET /my/analytics?from&to`
- **Guardião**: `GET /my/links/health`
- **Actuator**: só `GET /actuator/health` exposto e sem auth.

## Decisões de segurança

- **JWT de acesso** curto (15 min), HMAC **HS256** assinado via Nimbus (`spring-security-oauth2-resource-server` + `oauth2-jose`). Stateless. O decoder valida **emissor** (`iss=ramo`) além de assinatura/expiração.
- **Refresh token opaco** (256 bits), guardado **só como hash SHA-256** no banco, entregue em cookie **httpOnly `Secure` `SameSite=Strict`** com path `/api/v1/auth`. **Rotação** a cada refresh (o token antigo é revogado; reuso de token revogado revoga toda a família).
- **Senhas** com BCrypt força 12.
- **Sem enumeração**: login/registro com mensagens genéricas para e-mail; slug inexistente e página despublicada retornam **404 idêntico**.
- **Validação Bean Validation** em todos os inputs: slug `^[a-z0-9][a-z0-9-]{2,29}$` + lista de reservados, tamanhos, formatos, cor hex, timezone, horas `HH:mm`.
- **Sanitização de URL**: apenas `http`/`https` (rejeita `javascript:`, `data:`, `file:`, `mailto:`) — na validação e novamente no serviço.
- **SSRF no Guardião**: antes de checar um link, valida esquema http/https e resolve o host, **bloqueando** IPs loopback, any-local, link-local, privados (site-local) e multicast. O cliente HTTP **não segue redirects** (`Redirect.NEVER`) — um 3xx para um host interno furaria o guard, e para o health check um 3xx já significa "link vivo". Contra DNS rebinding (TOCTOU entre resolver e conectar), o TTL de cache DNS positivo é fixado em 30s no boot (`DnsCachePolicy`) — **nunca** configure `networkaddress.cache.ttl=0` em produção.
- **Rate limiting** em memória (Bucket4j sobre cache Caffeine com teto e expiração, para não crescer memória sob flood de IPs distintos) por IP: auth 10 req/min, analytics público 60 req/min, leitura pública (página/QR/vCard) 120 req/min; e **por usuário** (JWT `sub`) nas escritas em `/my/**` 120 req/min → 429 em Problem Details. A resolução de IP respeita `APP_TRUST_FORWARDED_HEADERS` (ver acima).
- **Login em tempo constante**: a verificação BCrypt roda mesmo quando o e-mail não existe (comparação contra um hash-isca), evitando enumeração de contas por timing.
- **Headers**: CSP restritiva (`default-src 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, HSTS, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` e `Cache-Control: no-store`.
- **CORS** restrito à origem configurável (`app.cors.allowed-origins`, default `http://localhost:5173`), com credenciais.
- **Erros** em RFC 9457 Problem Details, mensagens em português, sem stack trace nem detalhe interno (handler global + entry points de segurança).
- **Analytics sem cookies (LGPD)**: dedup por hash SHA-256 de `IP + User-Agent + salt + data`. **O IP nunca é armazenado**; a data faz o salt rotacionar diariamente, impedindo correlação entre dias.

## Persistência

- JPA + **Flyway** (`src/main/resources/db/migration/V1__init.sql`) como única fonte da verdade do schema (`ddl-auto=none`).
- Migrations escritas em sintaxe PostgreSQL; o H2 roda em `MODE=PostgreSQL` para uma sintaxe única.
- IDs UUID; timestamps `created_at`/`updated_at` nas entidades relevantes.

## Arquitetura

Pacotes por feature: `auth`, `user`, `page` (inclui aberto-agora, QR, vCard, público), `link`, `analytics`, `guardian`, e transversais `common`, `security`, `config`. Controllers finos, regra nos services, repositórios Spring Data, DTOs como records.

## Decisões/ambiguidades resolvidas

- **Grupos vazios** (sem links visíveis após o filtro de agenda) são omitidos da resposta pública para manter a página limpa; no painel (`/my/groups`) todos aparecem.
- **`PATCH /my/links/reorder`** reordena os links da página inteira segundo `orderedIds`; ids fora da página são rejeitados (400).
- **Guardião**: roda a cada 6h (`@Scheduled`, `initialDelay` de 30s), faz HEAD com fallback para GET, timeout curto (4s). O status fica no próprio link (`OK|BROKEN|UNCHECKED`); links quebrados **aparecem normalmente** ao visitante — o aviso é só do dono.
- **Analytics de leitura**: `from`/`to` opcionais; default = últimos 30 dias.
- **Registro** devolve `201` com `{id, slug}`. Conflito de slug é específico (slugs são públicos); conflito de e-mail é genérico (anti-enumeração).
- **`day`** foi renomeada para `event_day` nas tabelas de analytics por ser palavra reservada no H2.
```
