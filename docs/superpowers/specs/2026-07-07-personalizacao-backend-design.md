# Fase 2 — Backend: persistência e validação da personalização expandida

> Design aprovado em 2026-07-07. Fonte funcional: `docs/personalizacao-pagina.md`.
> Fonte-de-verdade do modelo do frontend: `frontend/src/types/page.ts`.
> Esta fase adapta **apenas o backend**; o painel (fase 3) vem num ciclo seguinte.

## Objetivo

Persistir, serializar e validar todos os campos novos de personalização já suportados
pelo `PageRenderer` (fase 1): novos campos de `theme`, `link.imageUrl`/`link.appearance`
e `group.layout`. Todos os campos são **opcionais**; ausentes ⇒ comportamento anterior.

## Escopo

**Dentro:** migração V2, entidade `Theme` + records de domínio, DTOs (público + painel),
validação (Bean Validation + recheck no serviço), mapeamento, testes. Sanitização dupla
obrigatória das URLs de imagem.

**Fora (decisão explícita do dono):** proxy/cache de imagens, extensão do Guardian para
`imageUrl`, e toda a UI do painel (fase 3).

## Correções ao esboço do guia (§5)

O guia assume tabelas `page_theme` / `links` / `link_groups`. O schema real é:
- Tema é `@Embeddable` — colunas `theme_*` na tabela **`page`** (não há tabela `page_theme`).
- Tabelas de links são **`link`** e **`link_group`** (singular).
- Existe só `V1__init.sql`; a nova migração é **`V2`**.

## Decisão de arquitetura: persistência de `background`/`cover`

Abordagem **A (aprovada)**: colunas JSON. `background` e `cover` são objetos de forma
variável por `type`, então viram duas colunas `json` na `page` (`theme_background`,
`theme_cover`), mapeadas por Hibernate 6 nativo com `@JdbcTypeCode(SqlTypes.JSON)` sobre
records de domínio `PageBackground` / `PageCover`. Sem custom converter.

**Fallback conhecido:** se o H2 (MODE=PostgreSQL) rejeitar o tipo `json` no bind, trocar
para `AttributeConverter<PageBackground,String>` gravando JSON em coluna `text`. O teste
de round-trip do converter/record detecta isso cedo.

Demais campos novos são escalares e seguem o padrão existente do `@Embeddable Theme`
(colunas `theme_*`, tipos `String`/`boolean`). **Não** introduzimos enums Java — o projeto
modela `preset`/`buttonShape`/etc. como `String` + `@Pattern`; mantemos a convenção.

## 1. Migração — `V2__personalizacao_expandida.sql`

```sql
-- PostgreSQL; H2 roda em MODE=PostgreSQL. Todas as colunas nullable
-- (exceto avatar_frame, que tem default) => ausência preserva o comportamento anterior.
ALTER TABLE page
  ADD COLUMN theme_button_style    varchar(16),
  ADD COLUMN theme_button_hover    varchar(16),
  ADD COLUMN theme_button_size     varchar(16),
  ADD COLUMN theme_accent_color_2  varchar(9),
  ADD COLUMN theme_card_color      varchar(9),
  ADD COLUMN theme_card_text_color varchar(9),
  ADD COLUMN theme_text_color      varchar(9),
  ADD COLUMN theme_avatar_shape    varchar(16),
  ADD COLUMN theme_avatar_frame    boolean NOT NULL DEFAULT false,
  ADD COLUMN theme_named_theme     varchar(32),
  ADD COLUMN theme_stem_style      varchar(16),
  ADD COLUMN theme_background      json,
  ADD COLUMN theme_cover           json;

ALTER TABLE link
  ADD COLUMN image_url  varchar(2048),
  ADD COLUMN appearance varchar(16);

ALTER TABLE link_group
  ADD COLUMN layout varchar(16);
```

## 2. Domínio (entidades e records)

### `Theme.java` (`@Embeddable`) — campos adicionados

| Campo Java | Tipo | Coluna | Observação |
|---|---|---|---|
| `stemStyle` | `String` | `theme_stem_style` | nullable; render assume `broto` |
| `buttonStyle` | `String` | `theme_button_style` | nullable |
| `buttonHover` | `String` | `theme_button_hover` | nullable |
| `buttonSize` | `String` | `theme_button_size` | nullable |
| `accentColor2` | `String` | `theme_accent_color_2` | nullable |
| `cardColor` | `String` | `theme_card_color` | nullable |
| `cardTextColor` | `String` | `theme_card_text_color` | nullable |
| `textColor` | `String` | `theme_text_color` | nullable |
| `avatarShape` | `String` | `theme_avatar_shape` | nullable |
| `avatarFrame` | `boolean` | `theme_avatar_frame` | default false |
| `namedTheme` | `String` | `theme_named_theme` | nullable; rastreio |
| `background` | `PageBackground` | `theme_background` | `@JdbcTypeCode(SqlTypes.JSON)`, nullable |
| `cover` | `PageCover` | `theme_cover` | `@JdbcTypeCode(SqlTypes.JSON)`, nullable |

### Records de domínio novos (pacote `bio.ramo.api.page`)

```java
public record PageBackground(
    String type, String cor, String estilo,
    List<String> cores, Object direcao,    // Object: Jackson preserva number (180) vs "radial"
    String imagemUrl, Integer veu) {}

public record PageCover(
    String type, String cor, List<String> cores, String imagemUrl) {}
```

`direcao` é `Object` porque o contrato do frontend é uma **união** `number | 'radial'`
(`page.ts`): Jackson desserializa `180` como `Integer` e `"radial"` como `String`, e
reserializa fielmente — um campo `String` emitiria `"180"` e quebraria o caso numérico.
Como `@Pattern` não se aplica a número, a validação de `direcao` fica **inteiramente na
camada de serviço** (item 3 abaixo). O mesmo vale para `BackgroundInput.direcao`.

### `Link.java` — campos adicionados
- `imageUrl` (`String`, `image_url`, len 2048, nullable)
- `appearance` (`String`, `appearance`, nullable)

### `LinkGroup.java` — campo adicionado
- `layout` (`String`, `layout`, nullable)

## 3. DTOs

Espelhar os campos nos três contratos (nomes idênticos ao `page.ts`).

- **`PublicPageResponse`**: `ThemeDto` ganha todos os campos novos (+ `BackgroundDto`,
  `CoverDto` aninhados); `LinkDto` ganha `imageUrl`, `appearance`; `GroupDto` ganha `layout`.
- **`MyPageResponse.ThemeDto`**: mesmos campos novos do `ThemeDto` público.
- **`UpdatePageRequest.ThemeInput`**: todos os campos novos, validados (abaixo).
  `background`/`cover` como `JsonNullable<BackgroundInput>` / `JsonNullable<CoverInput>`.
- **`LinkRequests`** (`CreateLink`, `UpdateLink`): `imageUrl` (`@SafeUrl`), `appearance`
  (`@Pattern`). **`LinkResponse`**: `imageUrl`, `appearance`.
- **`GroupRequests`** (`CreateGroup`, `UpdateGroup`): `layout` (`@Pattern`).
  **`GroupResponse`**: `layout`.

## 4. Validação

### Bean Validation (nos inputs)

| Campo | Regra |
|---|---|
| `buttonShape` | `@Pattern(arredondado\|folha\|reto\|pilula)` (atualizar existente) |
| `fontPair` | `@Pattern(organico\|classico\|moderno\|editorial\|amigavel\|impacto\|tecnico\|elegante)` (atualizar) |
| `stemStyle` | `@Pattern(broto\|trepadeira\|bambu\|orvalho)` |
| `buttonStyle` | `@Pattern(cartao\|cheio\|contorno\|sombra-dura\|vidro\|flutuante\|degrade)` |
| `buttonHover` | `@Pattern(elevar\|encher\|brilho\|pressionar)` |
| `buttonSize` | `@Pattern(compacto\|medio\|confortavel)` |
| `avatarShape` | `@Pattern(circulo\|quadrado\|folha)` |
| `accentColor2`, `cardColor`, `cardTextColor`, `textColor` | `@Pattern(^#[0-9a-fA-F]{6}$)` |
| `appearance` (link) | `@Pattern(padrao\|miniatura\|post\|destaque)` |
| `layout` (grupo) | `@Pattern(lista\|grade-2\|grade-3)` |
| `imageUrl` (link) | `@SafeUrl` |
| **BackgroundInput** | `type @Pattern(solido\|degrade\|degrade-custom\|textura\|botanico\|animado\|imagem)`; `cor`/hex; `cores` cada hex; `veu @Min(45) @Max(70)`; `imagemUrl @SafeUrl`; `@Valid` a partir do ThemeInput |
| **CoverInput** | `type @Pattern(cor\|degrade\|imagem)`; `cor`/hex; `cores` cada hex; `imagemUrl @SafeUrl` |

### Recheck na camada de serviço (segunda barreira, espelhando os links)

`PageService.applyTheme` valida, **antes de persistir**, as regras que dependem de contexto
ou reforçam invariantes de segurança:

1. **URLs de imagem** (`background.imagemUrl`, `cover.imagemUrl`, `link.imageUrl`):
   recheck `Urls.isSafeHttpUrl` → `ApiException.badRequest` em pt-BR. Invariante de
   sanitização dupla do projeto.
2. **`cores` cardinalidade**: background `degrade-custom`/`animado(respira)` = 2–3;
   `cover.degrade` = exatamente 2.
3. **`direcao`**: um de `0|45|90|135|180|225|270|315|radial`.
4. **`background.estilo`**: pertence ao catálogo congelado (§2 do guia) correspondente ao
   `type` — validado contra `ThemeCatalog` (constantes no backend com os ids congelados de
   degradês, texturas, botânicos, animados).
5. **`veu`** presente ⇒ 45–70 (reforço do Bean Validation).

`LinkService.createLink`/`updateLink` fazem o recheck de `imageUrl` como já fazem para `url`
(sem resetar `healthStatus` — `imageUrl` fica fora do Guardian nesta fase).

Todas as mensagens em pt-BR, via RFC 9457 Problem Details (padrão existente).

## 5. Semântica de PATCH

- Campos escalares do tema: **`null` = inalterado** (convenção existente).
- `background`/`cover`: `JsonNullable` dá tri-estado —
  - **omitido** ⇒ inalterado;
  - **`null` explícito** ⇒ limpar (volta ao preset);
  - **objeto** ⇒ **substitui por inteiro** (sem merge parcial), conforme guia §4.
- Dependência nova: `org.openapitools:jackson-databind-nullable` (registrar o módulo
  Jackson na config existente).

## 6. Mapeamento (pontos inline existentes a estender)

| Local | Mudança |
|---|---|
| `PublicPageService.getBySlug` | `ThemeDto`/`LinkDto`/`GroupDto` expandidos |
| `PageService.toResponse` | `ThemeDto` expandido |
| `PageService.applyTheme` | aplicar campos novos + validação de background/cover/estilo + recheck de URL + tri-estado JsonNullable |
| `LinkService.createLink`/`updateLink`/`toLinkResponse` | `imageUrl` (+recheck) e `appearance` |
| `LinkService.toGroupResponse` + grupos create/update | `layout` |

## 7. Testes (TDD — escrever antes da implementação)

1. **Converter/record round-trip**: `PageBackground`/`PageCover` ↔ JSON (valida a decisão A
   e detecta o fallback do H2 cedo).
2. **`PublicPageIntegrationTest`** (estender): novos campos de tema, `imageUrl`/`appearance`
   e `layout` serializam no `GET /api/v1/public/pages/{slug}`.
3. **`PageThemePatchIntegrationTest`** (novo): PATCH `/api/v1/my/page` com tema completo →
   GET round-trip; casos 400 em pt-BR: enum inválido, hex inválido, `veu` fora de faixa,
   `cores` cardinalidade errada, `direcao` inválida, `estilo` fora do catálogo,
   `imagemUrl` `javascript:`; `background: null` limpa; objeto substitui por inteiro.
4. **`LinkSanitizationIntegrationTest`** (estender ou novo): `link.imageUrl` `javascript:`
   → 400; `https:` persiste e volta no response.

## 8. Riscos e mitigações

- **H2 + tipo `json`**: risco de bind; mitigado pelo teste de round-trip e pelo fallback
  para `AttributeConverter` + coluna `text`.
- **Acoplamento do `ThemeCatalog` (ids congelados)**: aceitável — §2 do guia congelou as
  listas justamente para validação no backend. Documentar que mudanças de catálogo exigem
  atualizar as constantes.
- **Seed de demonstração**: opcional, fora do caminho crítico — se sobrar espaço, popular
  um ou dois campos novos na conta demo (via seeder de dev, não na migração) para tornar o
  round-trip visível manualmente. Não é requisito.
