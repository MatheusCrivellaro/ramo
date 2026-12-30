# Ramo — API autenticada (fonte da verdade para o Painel)

> Documentado a partir do CÓDIGO real do backend (não do contrato esboçado). Base: `/api/v1`.
> Erros em RFC 9457 Problem Details (`application/problem+json`): `{type,title,status,detail,instance}`, com `errors[]` extra em falhas de validação de body.

## Autenticação (visão geral)
- Access token **JWT HS256** no header `Authorization: Bearer <token>`. Claims: `iss=ramo`, `sub=<userId>`, `email`, `iat`, `exp`. TTL 900s (15 min).
- Refresh token **opaco** em cookie **`ramo_refresh`**: `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api/v1/auth`, `Max-Age` 30 dias. Por causa do path, só é enviado aos endpoints `/auth/**`.
- Rotas públicas: `/auth/**`, `/public/**`, `GET /actuator/health/**`, qualquer `OPTIONS`. Resto exige JWT.
- Ownership: `/me` e `/my/**` resolvem o usuário pelo `sub` do token e filtram por ele. Recurso de outro usuário → **404** (nunca 403, para não vazar existência).
- Rate limit `/auth/**`: 10 req/min por IP → 429.
- CORS: origem `http://localhost:5173` (dev), `allowCredentials=true`. **O frontend DEVE usar `credentials: 'include'`** em todas as chamadas para o cookie funcionar.

## Fluxo de auth recomendado no frontend
1. Ao abrir o app, chame `POST /auth/refresh` (com credentials). Se 200, guarde o `accessToken` **em memória** (não em localStorage) e siga logado. Se 401, mostre login.
2. Em toda chamada autenticada, mande `Authorization: Bearer <accessToken>`. Em 401, tente `refresh` uma vez e repita; se falhar, mande para `/entrar`.
3. `login` seta o cookie e devolve o access token. `logout` limpa o cookie.

---

## Endpoints

### POST /auth/register — público → 201
Body `RegisterRequest`: `email` (NotBlank, Email, max254), `password` (NotBlank, 8–100), `slug` (NotBlank, `^[a-z0-9][a-z0-9-]{2,29}$`), `displayName` (NotBlank, max80), `termsVersion` (opcional: a versão dos termos que a tela mostrou). Grava o aceite com versão, data e IP.
Resp: `{ "id": "uuid", "slug": "ana-flores" }`. NÃO seta cookie nem token (faça login em seguida).
Erros: 400 (validação / slug inválido ou reservado → "Este endereço não está disponível."), 409 (slug em uso → específico; e-mail em uso → genérico "Não foi possível concluir o cadastro com estes dados."; `termsVersion` que não é mais a atual → "Os termos de uso mudaram...").

### POST /auth/login — público → 200 + cookie
Body `LoginRequest`: `email` (NotBlank), `password` (NotBlank).
Resp: `{ "accessToken": "...", "expiresIn": 900 }`. Set-Cookie `ramo_refresh`.
Erros: 400; 401 "E-mail ou senha inválidos." (genérico, tempo constante); 403 se a conta estiver bloqueada, e só com a senha certa.

### POST /auth/refresh — cookie → 200 + novo cookie
Sem body. Lê `ramo_refresh`. Resp: `{ accessToken, expiresIn }`, rotaciona o cookie.
Erros: 401 "Sessão expirada. Entre novamente." (reuso de token revogado revoga a família toda).

### POST /auth/logout — cookie → 204
Sem body. Revoga o refresh e zera o cookie. Idempotente.

### GET /me — JWT → 200
Resp `MeResponse`: `{ id, email, displayName, slug, plan, weeklyReport, termsPending, admin }` (`admin`: pode abrir o [painel de admin](painel-admin.md); `termsPending`: os termos mudaram e a conta ainda não aceitou a versão atual; `slug` pode ser null; `plan` ∈ `GRATIS|PRO|NEGOCIOS`).
Erros: 401.

### PATCH /me — JWT → 200
Body `UpdateMeRequest`: `displayName` (nullable, Size 1–80; só atualiza se não-blank), `weeklyReport` (nullable; resumo semanal por e-mail, plano Negócios).
Resp: `MeResponse`. Erros: 400, 401.

### GET /my/page — JWT → 200 → `MyPageResponse`
### PATCH /my/page — JWT → 200 → `MyPageResponse`
Atualização **parcial**: campos null ficam inalterados.
Body `UpdatePageRequest`:
- `displayName` (Size max80; atualiza se não-blank)
- `bio` (Size max500; aceita "")
- `avatarUrl` (@SafeUrl http/https ou blank; blank → null)
- `published` (Boolean)
- `theme` (objeto, cada subcampo opcional):
  - `preset` ∈ `mata|noite|areia|ipe|vitrine|lousa|bala`
  - `accentColor` hex `^#[0-9a-fA-F]{6}$`
  - `buttonShape` ∈ `arredondado|folha|reto|pilula`
  - `fontPair`: 19 valores, `avatarShape`, `buttonStyle` e demais escalares em `personalizacao-pagina.md` §1–2
  - `background`, `cover` (banner) e `details`: omitido mantém, `null` limpa, objeto substitui por inteiro. Campos em `personalizacao-pagina.md` §1. `cover.estilo` fora de `estampa` ou desconhecido → 400 "Estampa inválida para o banner."
  - `showStem` Boolean, `livingTheme` Boolean
- `openNow`: `enabled` Boolean, `timezone` (Size max64, validado por ZoneId; inválido → 400 "Fuso horário inválido.")
- `pix`: `enabled` Boolean, `keyType` (max20; canonicalizado no server para `CPF|CNPJ|EMAIL|TELEFONE|ALEATORIA` — aceita variações com acento/minúsculas, ex. `"cnpj"`, `"Aleatória"`; valor fora desse conjunto → 400 "Tipo de chave PIX inválido."), `key` (max140; validado contra `keyType` sempre que `pix.enabled` fica/permanece `true` — CPF 11 dígitos, CNPJ 14 dígitos, TELEFONE 10–13 dígitos, EMAIL formato de e-mail, ALEATORIA UUID; não confere → 400 "A chave PIX não confere com o tipo selecionado."; habilitar sem `keyType`/`key` → 400 "Informe o tipo e a chave PIX para habilitar o PIX."), `merchantName` (max140), `suggestedAmounts` (array de até 3 strings decimais, ex. `["10.00","25.50"]`; cada item deve ser um número positivo com até 2 casas decimais, senão 400 "Sugestão de valor inválida. Use números como 10.00."; array vazio `[]` limpa as sugestões; campo omitido mantém o valor atual; persistido normalizado com 2 casas decimais)
- `vcard`: `enabled` Boolean, `phone` (max30), `email` (max254)
- `social`: List de `{ platform (max40, string livre), url (@SafeUrl) }` — se enviada, **substitui a lista inteira**; itens com platform/url null são ignorados; ordem do array = posição.
- `seoTitle` (Size max70; blank → null) — título customizado para `<title>`/compartilhamento. **Plano Pro.**
- `seoDescription` (Size max160; blank → null) — meta description customizada. **Plano Pro.**
- `pause` (objeto, "modo férias" — aviso no topo da página pública sem despublicar): `enabled` Boolean, `message` (Size max200; branco → limpa; excede 200 → 400), `until` data ISO (`YYYY-MM-DD`) — omitido mantém o valor atual, `null` explícito limpa a data, valor substitui. **Plano Pro.**
- `google` (objeto, avaliações do Google — versão manual, sem Places API): `enabled` Boolean; `rating` decimal 0–5 (JsonNullable — omitido mantém, `null` limpa, valor substitui; arredondado no server para uma casa decimal, ex. `4.75` → `4.8`; fora da faixa → 400 "A nota deve estar entre 0 e 5."); `reviewUrl` (`@SafeUrl`, Size max2048; branco → limpa; http/https, senão 400 "A URL deve começar com http:// ou https://."). Habilitar (`enabled:true`) sem nota **e** link já configurados → 400 "Informe a nota e o link do seu perfil no Google." **Plano Pro.**
- `contactCapture` (objeto, bloco "Receber novidades" — captura de contatos, LGPD): `enabled` Boolean. Ver `GET/DELETE /my/contacts` abaixo. **Plano Pro** (até 2.000 contatos) / **Negócios** (ilimitado).

`MyPageResponse`:
```json
{ "slug":"ana-flores","displayName":"Ana Flores","bio":"...","avatarUrl":"https://...","published":true,"suspended":null,
  "theme":{"preset":"mata","accentColor":"#D8517E","buttonShape":"arredondado","fontPair":"organico","showStem":true,"livingTheme":true},
  "openNow":{"enabled":false,"timezone":"America/Sao_Paulo"},
  "pix":{"enabled":false,"keyType":null,"key":null,"merchantName":null,"suggestedAmounts":[]},
  "vcard":{"enabled":false,"phone":null,"email":null},
  "social":[{"platform":"instagram","url":"https://..."}],
  "hours":[{"dayOfWeek":1,"opensAt":"09:00","closesAt":"18:00"}],
  "seoTitle":null,"seoDescription":null,
  "pause":{"enabled":false,"message":null,"until":null},
  "google":{"enabled":false,"rating":null,"reviewUrl":null},
  "contactCapture":{"enabled":false} }
```
`suspended`: `null` ou `{ "at", "reason", "contested" }`. Enquanto suspensa, a página não aparece para ninguém, `published` não muda isso e o endereço não pode ser trocado (409). As fotos da conta também saem do ar e voltam com a reativação.

Defaults no cadastro: preset `vitrine`, accent `#2340E0`, shape `arredondado`, font `popular`, showStem `false`, livingTheme `false`, `cover` e `details` nulos (sem banner nem toldo), openNow/pix/vcard/pause/google/contactCapture `enabled:false`, timezone `America/Sao_Paulo`.
Erros: 400 (validação/timezone), 401, 404 (sem página).

### POST /my/page/appeal — JWT → 204
Body `{ text }` (NotBlank, max2000). Contesta a suspensão, uma vez por suspensão. Erros: 400 (página não suspensa), 409 (já contestou).

### PUT /my/page/hours — JWT → 200 → `MyPageResponse`
**Substitui todos** os horários. Body `UpdateHoursRequest`: `hours` (NotNull) = List de `HourInput`:
- `dayOfWeek` (NotNull, 1–7 — convenção do produto: 1=segunda … 7=domingo)
- `opensAt` (NotNull, `^([01]\d|2[0-3]):[0-5]\d$` "HH:mm")
- `closesAt` (NotNull, mesmo padrão) — deve ser estritamente > opensAt, senão 400.

### GET /my/groups — JWT → 200 → `List<GroupResponse>`
`GroupResponse`: `{ id, title(nullable), collapsible, position, links: LinkResponse[] }` (links ordenados por position).

### POST /my/groups — JWT → 201 → `GroupResponse`
Body `CreateGroup`: `title` (nullable, max80; blank→null), `collapsible` (nullable→false). position automática.

### PATCH /my/groups/{id} — JWT → 200 → `GroupResponse`
Body `UpdateGroup`: `title` (max80, atualiza se não-null; blank→null), `collapsible` (atualiza se não-null).

### DELETE /my/groups/{id} — JWT → 204 (deleta links em cascata)

### LinkResponse
```json
{ "id":"uuid","groupId":"uuid","title":"...","url":"https://...","emoji":null,"highlighted":false,
  "highlightOnlyWhenOpen":false,"badge":null,"publishAt":null,"expireAt":null,
  "position":0,"healthStatus":"UNCHECKED","lastCheckedAt":null,"imageUrl":null,"appearance":null,"enabled":true,
  "kind":"link","body":null,"priceCents":null,"embedEnabled":false,"locked":false,"lockHint":null }
```
`healthStatus` ∈ `UNCHECKED|OK|BROKEN`. `publishAt`/`expireAt`/`lastCheckedAt` são ISO-8601 (Instant), nullable. `enabled` (Boolean, default `true`) — se `false`, o link fica desligado e escondido da página pública, preservando histórico. `kind` ∈ `link|texto|produto` (default `link`) — um bloco de texto é um item de grupo sem URL, com `body` (texto livre, max500) no lugar; um item de catálogo (`produto`) também não tem URL e traz `priceCents` (inteiro, centavos BRL) no lugar; ambos herdam posição/grupo/agenda/toggle do modelo de link comum. `embedEnabled` (Boolean, default `false`, aplica-se apenas a links `kind=link`) — true = o dono optou por exibir este link como embed (YouTube player ou Google Maps); o frontend detecta o provedor pela URL e carrega o iframe apenas após o clique do visitante. `locked` (boolean) — true quando o link tem um código de acesso configurado (lock de link, fricção intencional, não segurança); **o hash do código nunca é exposto em nenhuma resposta**, só este flag. `lockHint` (string|null) — dica opcional mostrada junto ao cadeado.

### POST /my/links — JWT → 201 → `LinkResponse`
Body `CreateLink`: `groupId` (UUID, NotNull), `title` (NotBlank, max120), `url` (@SafeUrl http/https; obrigatória quando `kind=link`, senão 400 "A URL é obrigatória."), `emoji` (nullable, max16; blank→null), `highlighted` (nullable→false), `highlightOnlyWhenOpen` (nullable→false), `badge` (nullable, max24; blank→null), `publishAt` (nullable), `expireAt` (nullable), `kind` (nullable→`link`; `link|texto|produto`, senão 400 "tipo inválido"), `body` (nullable, max500; obrigatório quando `kind=texto`, senão 400 "O texto do bloco é obrigatório."), `priceCents` (nullable, `@Min(1)` `@Max(99_999_999)`; obrigatório quando `kind=produto`, senão 400 "O preço do produto é obrigatório."; sempre inteiro em centavos, BRL — nunca float), `embedEnabled` (nullable→false; só tem efeito quando `kind=link` — em blocos de texto e produtos sempre salva como `false`).
Regra: se ambos publishAt e expireAt → expireAt > publishAt, senão 400. Novo link começa `UNCHECKED`. Bloco de texto (`kind=texto`) e item de catálogo (`kind=produto`) são salvos com `url=null` e nunca são checados pelo Guardião. `imageUrl` continua opcional para `produto` (mesma validação de URL das outras kinds — dupla camada). Limite de produtos por plano: 3 / 50 / sem limite; acima dele, 402. `publishAt` e `expireAt` são do plano Pro: no Grátis, 402.

### PATCH /my/links/{id} — JWT → 200 → `LinkResponse`
Body `UpdateLink` (todos opcionais): `groupId` (mover de grupo; deve ser do usuário), `title` (max120, se não-blank), `url` (@SafeUrl; só se aplica quando `kind=link`; ao mudar, reseta healthStatus→UNCHECKED e lastCheckedAt→null), `emoji` (max16, blank→null), `highlighted`, `highlightOnlyWhenOpen`, `badge` (max24, blank→null), `publishAt`, `expireAt` (`null` tira a data; pôr data em item que não tinha é do Pro, senão 402), `enabled` (Boolean; quando `false`, esconde o link da página pública), `body` (max500; só se aplica quando `kind=texto`; em blocos de texto, `body` em branco é rejeitado com 400 "O texto do bloco é obrigatório."), `priceCents` (`@Min(1)` `@Max(99_999_999)`; só se aplica quando `kind=produto` — enviado em um link de outra `kind`, é ignorado silenciosamente), `embedEnabled` (Boolean; só tem efeito quando `kind=link`; em blocos de texto e produtos sempre permanece `false`), `lockCode` (string, max32; só se aplica quando `kind=link` — define o código do lock; `""` remove o lock (limpa hash e `lockHint`); com 1–2 caracteres não-vazios → 400 "O código deve ter entre 3 e 32 caracteres."; o valor nunca é ecoado de volta, só o hash SHA-256(pageId:código) é persistido), `lockHint` (string, max80; só tem efeito com um lock ativo — configurado na mesma requisição ou já existente; `""` limpa a dica). Agenda validada com valores finais. `kind` não muda depois de criado (não faz parte de `UpdateLink`).

### PATCH /my/links/reorder — JWT → 204
Body `Reorder`: `orderedIds` (List<UUID>, NotNull) — posição = índice no array. Reordena a página inteira; id estranho → 400 "Link inválido na reordenação." (rota declarada ANTES de /{id}).

### DELETE /my/links/{id} — JWT → 204

### GET /my/analytics?from&to — JWT → 200 → `AnalyticsResponse`
Query opcionais `from`/`to` (ISO `yyyy-MM-dd`; default últimos 30 dias; from>to → 400).
```json
{ "views":[{"date":"2026-07-01","count":42}],
  "clicks":[{"date":"2026-07-01","linkId":"uuid","count":7}],
  "from":"2026-06-25", "to":"2026-07-01", "maxDays":7,
  "sources":[{"source":"instagram","count":30}],
  "previous":{"views":30,"clicks":4} }
```
O período é encurtado ao limite do plano (`maxDays`: 7 ou 365). `sources` vem preenchido só nos planos pagos; `previous` traz os totais do período anterior de mesma duração.

### GET /my/places?q&lat&lng — JWT → 200 → `List<PlaceResponse>`
`{ rua, numero|null, nome|null, local, lat, lng }`, até 6, só no Brasil. `q` (3+ letras) procura; `lat`/`lng` sozinhos listam o que está perto e, com `q`, dão preferência ao que está perto. Nada é guardado. Sem nenhum dos dois → 400; serviço de mapas fora → 502; mais de 60 por minuto → 429.
O painel salva o escolhido como link do Google Maps com o ponto (`query=lat,lng`) e o texto depois do `#`; a página pública oferece Google Maps ou Waze (`src/utils/lugar.ts`).

### GET /my/links/health — JWT → 200 → `List<LinkHealthResponse>`
`{ linkId, title, url, status(UNCHECKED|OK|BROKEN), lastCheckedAt(nullable) }`, ordenado por position. Blocos de texto (sem URL) não aparecem na lista.

### GET /my/contacts — JWT → 200 → `List<ContactResponse>`

`ContactResponse`: `{ id, name, email|null, phone|null (só dígitos), consentText, createdAt, locked }`, mais recentes primeiro. Acima do limite do plano (10 / 2.000 / sem limite) o contato é guardado, mas vem com `locked: true` e sem e-mail nem telefone.

### DELETE /my/contacts/{id} — JWT → 204 (exclusão a pedido, LGPD)

404 idêntico para contato alheio/inexistente.

### GET /my/contacts/export — JWT → 200 → CSV (plano Pro; senão 402)

`text/csv; charset=utf-8`, BOM UTF-8, separador `;`, colunas `nome;email;telefone;consentimento;data`
(data `dd/MM/yyyy HH:mm` no fuso da página). `Content-Disposition: attachment; filename="contatos.csv"`.

## Conta

- `GET /public/slugs/{slug}` → `{ available }`. Cobre endereço reservado, em uso e bloqueado pela moderação, sem dizer qual. Formato inválido → 400.
- `POST /auth/forgot` `{ email }` → 202 sempre, exista a conta ou não. O e-mail leva a `/redefinir#<token>`; o fragmento não chega a logs.
- `POST /auth/reset` `{ token, password }` → 204. Uso único, revoga todas as sessões.
- `POST /my/account/password` `{ currentPassword, newPassword }` → 204. Revoga todas as sessões. Senha atual errada → 400 (e não 401, que faria o painel renovar a sessão).
- `PUT /my/account/slug` `{ slug }` → troca o endereço da página.
- `GET /my/account/export` → JSON com página, links, contatos (todos, inclusive os acima do limite do plano), pagamentos e aceites dos termos.
- `POST /my/account/delete` `{ password }` → 204. Devolve o que ainda está no prazo de desistência, para as cobranças, apaga página, contatos e fotos e confirma por e-mail. Se o Mercado Pago falhar, nada é apagado (502). Fica o registro financeiro, sem dono, com o aceite da compra sem IP. Se a página estava suspensa, o endereço dela fica bloqueado.
- `POST /my/account/terms` `{ version }` → `MeResponse`. Aceita a versão atual dos termos; versão antiga → 409.
- `POST /my/uploads` multipart `file` (JPG ou PNG, até 6 MB) → `{ url }`. A imagem é regravada como JPEG, sem metadados. Página suspensa → 409.

## Planos e pagamento

Recurso acima do plano → **402** com `plano` (`PRO` ou `NEGOCIOS`) no Problem Details.

- `GET /my/billing` → `{ plan, grant, subscription, payments[] }`. `plan` é o maior entre o pago e o cedido. `grant`: `{ plan, until }` do plano cedido pela equipe (`until` null = sem prazo) ou null. `subscription`: `{ id, plan, cycle, status, amountCents, periodEnd, renews, refundable, refundUntil, confirming, gift }` ou null; `status` ∈ `PENDENTE|ATIVA|ATRASADA|CANCELADA|REEMBOLSADA|SUBSTITUIDA`.
  `refundable` vale também depois de parar a renovação; `refundUntil` é a meia-noite (Brasília) depois do sétimo dia a partir do primeiro pagamento.
- `POST /my/billing/checkout` `{ plan, cycle, payerEmail, termsVersion? }` → `{ url }` do Mercado Pago. `cycle` ∈ `MENSAL|ANUAL`. Volta em `/painel/plano?retorno=<id>`.
- `POST /my/billing/sync` → consulta o Mercado Pago e devolve o mesmo que o GET. A volta do checkout usa isto, para não depender só do webhook.
- `POST /my/billing/cancel` `{ refund }` → `refund: true` devolve tudo, até `refundUntil`; `false` só para a renovação. Os dois confirmam por e-mail.
- `POST /my/billing/gift` → mês grátis de quem ia desistir (sem corpo; devolve o mesmo que o GET). `gift` no GET é `{ until, refundCents }` ou null. No anual, soma um mês. No mensal, devolve a última mensalidade e o plano continua; depois disso `refundable` é false, porque o valor já voltou. Uma vez por pessoa: `retention_gift` guarda códigos (HMAC) do e-mail e da conta pagadora, que sobrevivem à exclusão da conta. 409 se não couber.
- Cobrança que não devia existir (assinatura já trocada, conta excluída, anual pago duas vezes) é devolvida sozinha. O que o Mercado Pago não confirmar na hora fica marcado (`cancel_pending`, `refund_pending`) e é tentado a cada 3 horas, com aviso para `APP_SUPPORT_EMAIL`.
- `POST /public/webhooks/mercadopago` → exige `x-signature` válida (401 sem ela). O corpo serve só para saber o que consultar.
- Em dev, `app.billing.provider=simulado`: o checkout é `/checkout/simulado`, sem dinheiro.

## Domínio próprio (Negócios)

`GET|PUT|DELETE /my/domain` e `POST /my/domain/verify` → `{ host, verified, target, txtName, txtValue }`. O dono cria dois registros: um **TXT** (`txtName` = `txtValue`), que prova a posse, e um **CNAME** do `host` para `target`, que traz os visitantes.

- `GET /public/domains/{host}` → `{ slug }`, usado pela SPA aberta num domínio próprio.
- `GET /public/tls-check?domain=` → 200 ou 404; o Caddy pergunta antes de emitir certificado.

## Slugs reservados
admin, api, app, www, login, logout, register, auth, ramo, ajuda, suporte, sobre, termos, privacidade, contato, me, my, public, static, assets, health, status, root, dashboard, settings, config, billing, pricing, blog, docs.

## Público (para o live preview / QR)
- `GET /public/pages/{slug}` → `PublicPageResponse` (ver docs/api-contrato.md). Só páginas publicadas; 404 caso contrário.
- `GET /public/pages/{slug}/qr?format=svg|png` → QR da página.
- O painel deve reaproveitar o componente de renderização da página pública para o **preview ao vivo**, alimentando-o com o estado do formulário (mapeando MyPageResponse+grupos+links → modelo de render público). Atenção: o preview mostra o estado ATUAL do editor (inclusive não-publicado e links agendados) — não recarregue de `/public` a cada tecla.
