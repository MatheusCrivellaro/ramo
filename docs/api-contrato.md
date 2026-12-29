# Ramo — Contrato de API (v1)

Base: `/api/v1`. JSON, UTF-8. IDs são UUID. Datas em ISO-8601 UTC.
Este contrato é a fonte da verdade entre backend e frontend. Mudanças exigem atualizar este arquivo.

## Endpoints públicos (sem auth)

### `GET /api/v1/public/pages/{slug}`

Resposta 200:

```json
{
  "slug": "cafejardim",
  "displayName": "Café Jardim",
  "bio": "Café de bairro, pães de fermentação natural e plantas demais.",
  "avatarUrl": "https://…/avatar.jpg",
  "theme": {
    "preset": "mata",
    "accentColor": "#D8517E",
    "buttonShape": "arredondado",
    "fontPair": "organico",
    "showStem": true,
    "livingTheme": true
  },
  "openNow": {
    "enabled": true,
    "open": true,
    "label": "Aberto · fecha às 18h",
    "timezone": "America/Sao_Paulo"
  },
  "pix": {
    "enabled": true,
    "keyType": "CNPJ",
    "key": "12.345.678/0001-90",
    "merchantName": "Café Jardim LTDA",
    "suggestedAmounts": ["10.00", "25.00", "50.00"]
  },
  "vcard": {
    "enabled": true,
    "phone": "+5511999990000",
    "email": "oi@cafejardim.com.br"
  },
  "social": [
    { "platform": "instagram", "url": "https://instagram.com/cafejardim" },
    { "platform": "whatsapp", "url": "https://wa.me/5511999990000" }
  ],
  "groups": [
    {
      "id": "…",
      "title": null,
      "collapsible": false,
      "links": [
        {
          "id": "…",
          "title": "Cardápio da semana",
          "url": "https://cafejardim.com.br/cardapio",
          "emoji": "☕",
          "highlighted": true,
          "highlightOnlyWhenOpen": false,
          "badge": "novo",
          "kind": "link",
          "embedEnabled": false,
          "locked": false,
          "lockHint": null
        },
        {
          "id": "…",
          "title": "Aviso",
          "emoji": null,
          "highlighted": false,
          "highlightOnlyWhenOpen": false,
          "badge": null,
          "kind": "texto",
          "body": "Fechados de 12 a 20 de julho. Boas férias!"
        }
      ]
    },
    {
      "id": "…",
      "title": "Delivery",
      "collapsible": true,
      "links": [ { "id": "…", "title": "iFood", "url": "https://…", "emoji": null, "highlighted": false, "highlightOnlyWhenOpen": true, "badge": null, "kind": "link", "embedEnabled": false } ]
    },
    {
      "id": "…",
      "title": "Para levar",
      "collapsible": false,
      "layout": "grade-2",
      "links": [
        { "id": "…", "title": "Bolo de fubá", "emoji": null, "highlighted": false, "highlightOnlyWhenOpen": false, "badge": null, "kind": "produto", "priceCents": 1800 },
        { "id": "…", "title": "Café em grãos 250g", "emoji": null, "highlighted": false, "highlightOnlyWhenOpen": false, "badge": null, "kind": "produto", "priceCents": 3200 }
      ]
    }
  ],
  "seoTitle": "Café Jardim — cardápio e horários",
  "seoDescription": "Café de bairro, pães de fermentação natural e plantas demais.",
  "pause": {
    "active": true,
    "message": "Voltamos logo 🌿",
    "until": "2026-07-20"
  },
  "google": {
    "enabled": true,
    "rating": 4.8,
    "reviewUrl": "https://g.page/r/abc/review"
  },
  "contactCapture": {
    "enabled": false
  }
}
```

Regras do backend nesta resposta:
- Links fora da janela `publishAt`/`expireAt` **não aparecem**.
- Links com `enabled=false` (desligados pelo dono) **não aparecem**.
- Links marcados como quebrados pelo Guardião **aparecem normalmente** (aviso é só para o dono).
- `openNow.label` já vem pronto do backend (calculado no timezone da página).
- 404 se slug não existir OU página despublicada (mesma resposta — sem enumeração).
- `kind` ∈ `link|texto|produto`. Um bloco de texto (`kind=texto`) não tem `url` (campo ausente/nulo) e traz `body` com o texto (até 500 caracteres); um item de catálogo (`kind=produto`) também não tem `url` e traz `priceCents` (inteiro, centavos BRL — nunca float; ex. `1800` = R$ 18,00; o botão de pedido monta o link `wa.me` no cliente). Ambos são itens de grupo comuns — participam de posição, grupo, agenda e toggle — mas o Guardião nunca os verifica.
- `embedEnabled` (boolean): true = o dono optou por mostrar este link como player (YouTube) ou mapa (Maps) embutido; o frontend detecta o provedor pela URL e SÓ carrega o iframe após o toque do visitante (youtube-nocookie.com / google.com/maps?output=embed). Aplica-se apenas a links (`kind=link`); blocos de texto (`kind=texto`) e produtos (`kind=produto`) sempre têm `embedEnabled=false`.
- `locked` (boolean) e `lockHint` (string|null): lock de link — fricção intencional, não segurança. **Quando `locked=true`, `url` vem `null`** — a URL protegida nunca é entregue neste payload; só é liberada pelo endpoint de unlock abaixo. `lockHint` é a dica opcional mostrada junto ao cadeado (ex. "o código está no cupom"). **Plano Pro.**
- `seoTitle` (max70) e `seoDescription` (max160) são opcionais e nulos por padrão; quando ausentes, o frontend deve cair de volta em `displayName`/`bio`. Reservados ao futuro plano Pro (ainda não aplicado — hoje qualquer conta pode configurá-los).
- `pix.suggestedAmounts`: lista de até 3 strings decimais normalizadas com 2 casas (ex. `"10.00"`), na ordem cadastrada pelo dono. Vem `[]` quando o PIX está desabilitado ou nenhuma sugestão foi configurada.
- `pause` ("modo férias"): `active` é **computado** pelo backend no fuso horário da página (`openNow.timezone`, com fallback para `America/Sao_Paulo`) — `true` quando o dono habilitou o modo férias e (`until` ausente OU hoje ≤ `until`). Quando `active` é `false` (dono desabilitou OU a data `until` já passou), `message` e `until` vêm `null` — a mensagem nunca vaza enquanto inativa. A página **continua publicada e acessível**; o modo férias é só um aviso no topo, não um "despublicar". **Plano Pro.**
- `google` (avaliações do Google — versão manual, o dono digita a nota e cola o link do perfil; sem integração com a Places API): quando desabilitado, vem **mascarado** como `{"enabled":false,"rating":null,"reviewUrl":null}` — a nota e o link cadastrados nunca vazam na página pública enquanto o bloco está desligado. `rating` é decimal 0–5 com uma casa. Nota de branding: o frontend exibe o bloco como texto simples ("N,N no Google", sem logo) — não reproduz a marca/logo do Google (guidelines de uso de marca do Google). **Plano Pro.**
- `contactCapture` (bloco "Receber novidades" — captura de contatos, LGPD): só expõe `enabled`; nunca lista contatos nem revela quantos existem. Ver `POST .../contacts` abaixo. **Plano Pro.**

### `POST /api/v1/public/pages/{slug}/views` — registra view. Corpo vazio. 202. Aceita `?origem=` (`instagram`, `whatsapp`, `google`, `qr`...); valor desconhecido vira `outros`.
### `POST /api/v1/public/pages/{slug}/links/{linkId}/clicks` — registra clique. Corpo vazio. 202.
Ambos: fire-and-forget, deduplicação server-side por hash diário (sem cookies), rate-limited. Cliques em blocos de texto (sem destino) nunca contam; cliques em itens de catálogo (`kind=produto`) contam normalmente, mesmo sem `url` — o clique real abre o WhatsApp montado no cliente.

### `POST /api/v1/public/pages/{slug}/links/{linkId}/unlock` — abre um link protegido por código.

Corpo: `{ "code": "..." }` (obrigatório, máx. 32). 200 → `{ "url": "https://..." }`.
Código errado → 403 (`"Código não confere."`). Link inexistente/sem lock/desabilitado/fora da janela → 404 idêntico.
Rate limit próprio: 5 tentativas por minuto por IP → 429.
O lock é fricção intencional, não segurança: protege o acesso pela página, não o destino em si.

### `POST /api/v1/public/pages/{slug}/contacts` — bloco "Receber novidades" (LGPD).

Corpo: `{ "name": "...", "email": "...?", "phone": "...?", "consent": true, "website": "" }`.
`name` obrigatório (≤80); pelo menos UM entre `email`/`phone`; `consent` DEVE ser `true`
(o texto de consentimento canônico é gravado no servidor com o timestamp); `website` é
honeypot — humano não vê o campo; preenchido → 202 sem gravar. Duplicado (mesmo e-mail
ou telefone na página) → 202 idêntico. Telefone é normalizado para dígitos (10–13).
Captura desligada ou página inexistente → 404 idêntico. Rate limit: 5/min por IP → 429.
O IP do visitante não é guardado junto do contato (nem das estatísticas).

### `POST /api/v1/public/reports` — denuncia uma página. Sem login.

Corpo: `{ "url": "...", "kind": "...", "description": "...", "name": "...?", "email": "...?", "website": "" }`.
`url` (≤2048) é o endereço da página, só o slug, um domínio próprio ou o endereço de uma foto; `kind` ∈
`INTIMA|MENOR|MULHER|GOLPE|MARCA|ILEGAL|OUTRO`; `description` ≤2000; `website` é honeypot.
201 → `{ "protocol": "R4PZD4UAK" }`, igual exista a página ou não. Rate limit: 5/min por IP → 429.
Quem deixou e-mail recebe a confirmação e, depois, a decisão. Prazos e decisões: `moderacao.md`.

Página suspensa responde o **mesmo 404** de página inexistente em todos os endpoints públicos.

### `GET /api/v1/public/pages/{slug}/qr?format=svg|png` — QR code da página.
### `GET /api/v1/public/share/{slug}` e `/api/v1/public/share?host=` — HTML com Open Graph para robôs de prévia (WhatsApp, Instagram). O proxy manda só robôs para cá.
### `GET /api/v1/public/share/{slug}/imagem.png` — cartão 1200×630 com nome e a faixa do alto nas cores do banner (ou o toldo, se ligado).
### `GET /api/v1/public/pages/{slug}/vcard` — arquivo `.vcf` (se habilitado).

### `GET /api/v1/public/pages/{slug}/pix/brcode?valor=` — "PIX copia e cola" (BR Code) + QR pronto para exibir.

- `valor` (opcional): decimal com ponto ou vírgula, `0 < valor ≤ 99999.99`. Ausente ou vazio → payload sem valor fixo (quem paga digita).
- 200 → `{payload, qrSvg}`. `payload` é o BR Code estático EMV do Banco Central (`000201...`, chave em `br.gov.bcb.pix`, cidade fixa `BRASIL`, txid `***`); `qrSvg` é o mesmo conteúdo como SVG (`<svg .../>`).
- 404 quando o PIX está desligado ou sem chave cadastrada — resposta **idêntica** à de página inexistente (sem enumeração: não revela se a página tem PIX).
- 400 `"Valor inválido."` para `valor` malformado, `≤ 0` ou `> 99999.99`.

## Endpoints autenticados (Bearer JWT)

- `POST /api/v1/auth/register` `{email, password, slug, displayName, termsVersion?}` → 201
- `POST /api/v1/auth/login` `{email, password}` → `{accessToken, expiresIn}` + refresh token em cookie httpOnly `Secure SameSite=Strict`
- `POST /api/v1/auth/refresh` (cookie) → novo par (rotação de refresh token)
- `POST /api/v1/auth/logout` → revoga refresh
- `GET /api/v1/me` / `PATCH /api/v1/me`
- `GET|PATCH /api/v1/my/page` — configurações da página (theme, bio, pix, vcard, horários, publicada)
- `PUT /api/v1/my/page/hours` — lista de `{dayOfWeek, opensAt, closesAt}`
- `POST|PATCH|DELETE /api/v1/my/groups` e `/api/v1/my/links` — CRUD; `PATCH /api/v1/my/links/reorder` `{orderedIds:[…]}`
- Campos de agenda no link: `publishAt`, `expireAt` (nullable)
- `POST /api/v1/my/links` aceita `kind` (`link|texto|produto`, default `link`), `body` (max500) e `priceCents` (inteiro, centavos BRL, `@Min(1)` `@Max(99_999_999)`). Com `kind=texto`, `url` é opcional: quando ausente ou vazia é ignorada; se enviada com valor, ainda passa pela validação de formato (http/https) e é descartada na criação do bloco; `body` é obrigatório. Com `kind=produto`, `url` também é ignorada; `priceCents` é obrigatório (senão 400 "O preço do produto é obrigatório."). Com `kind=link` (default), `url` é obrigatória. `kind` não muda após criado. Ver docs/api-painel.md para detalhes de validação.
- `GET /api/v1/my/analytics?from&to` → `{views:[{date,count}], clicks:[{date,linkId,count}]}`
- `GET /api/v1/my/links/health` → status do Guardião por link (`OK|BROKEN|UNCHECKED`, `lastCheckedAt`)

## Erros

Formato único (RFC 9457 Problem Details): `{type, title, status, detail}`. Sem stack traces, sem detalhes internos. Mensagens em português.
