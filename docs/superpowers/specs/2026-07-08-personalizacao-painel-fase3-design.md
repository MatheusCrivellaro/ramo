# Fase 3 — Personalização expandida no painel (frontend + ajuste de backend)

**Data:** 2026-07-08
**Status:** aprovado o design visual (protótipo interativo); pendente revisão deste spec.

## 1. Contexto

A personalização expandida da página pública tem três fases:

- **Fase 1 (na main):** o `PageRenderer` + motor de tema (`frontend/src/utils/theme.ts`) já renderizam todo o modelo — background (7 tipos), capa, imagem com véu, apresentação por link, layout por grupo, formas/fontes novas. Demonstrado em `/dev/temas`.
- **Fase 2 (na main):** o backend persiste e valida todos os campos. DTOs: `MyPageResponse.ThemeDto`, `UpdatePageRequest.ThemeInput` (+ `BackgroundInput`/`CoverInput`), `LinkRequests`, `GroupRequests`.
- **Fase 3 (este spec):** expor os controles no painel do dono e sincronizar os tipos do frontend com o contrato real do backend.

Fonte de verdade do contrato: **o backend** (os DTOs Java), porque `docs/api-painel.md` ainda descreve só o tema antigo. Mapa de UX: `docs/personalizacao-pagina.md` §6.

## 2. Decisões de escopo (fechadas no brainstorming)

1. **Aba Aparência = "pedido + consistência":** Galeria de temas prontos + Fundo + Capa; além disso **Forma expande para 4** (inclui `pilula`) e **Tipografia para 8**, para os controles refletirem o que a galeria aplica. `buttonStyle`/`buttonHover`/`buttonSize`, `accentColor2`, cores livres (`cardColor`/`cardTextColor`/`textColor`), avatar (`avatarShape`/`avatarFrame`) e `stemStyle` **não** viram controles manuais nesta fase — são definidos apenas pela galeria (via `aplicarTemaCurado`).
2. **Ajuste pequeno no backend** para permitir *limpar* os escalares livres. Sem ele, trocar de tema curado deixa resíduo (ex.: aplicar "Serrado" com `cardColor` e depois "Jardim" sem `cardColor` mantém a cor antiga).

## 3. Semânticas do backend que ditam o design

Descobertas lendo `PageService.applyTheme`, `LinkService`, `GroupService` e os DTOs:

- **`background` / `cover`** são `JsonNullable<…>`: **ausente** = não mexe; **`null`** = limpa; **objeto** = substitui por inteiro (sem merge). → o PATCH do painel precisa enviar `background`/`cover` como **objeto ou `null`** (nunca `undefined`).
- **Escalares de tema** (`preset`, `accentColor`, `buttonShape`, `fontPair`, `buttonStyle`, …) são *set-only*: `if (t.x() != null) setX(...)`. **Não há como limpá-los** hoje. `namedTheme` é exceção (limpa com string em branco → `blankToNull`).
- **Escalares livres a tornar limpáveis** (item 2 acima): `accentColor2`, `cardColor`, `cardTextColor`, `textColor`, `stemStyle`. Depois do ajuste, string vazia `""` os limpa.
- **`link.imageUrl`**: `updateLink` faz `if (req.imageUrl() != null) { if blank → setImageUrl(null); else validar+set }`. → `""` limpa, URL define, ausente não mexe. `@SafeUrl` aceita vazio.
- **`link.appearance`**: só aceita `padrao|miniatura|post|destaque` (regex). Nunca enviar `""`; para "padrão" enviar `padrao`.
- **`group.layout`**: `blankToNull`; enviar `lista|grade-2|grade-3` (default = `lista`).
- **Validação:** hex `^#[0-9a-fA-F]{6}$`, véu inteiro 45–70, `cores` de 2–3 (capa: exatamente 2), URL só http/https (dupla: Bean Validation + serviço). Tudo em pt-BR.

## 4. Ajuste de backend (mínimo, TDD com JUnit)

Objetivo: permitir limpar os 5 escalares livres por string vazia, mantendo a validação de formato.

**`UpdatePageRequest.ThemeInput`** — relaxar os `@Pattern` para aceitarem vazio **ou** o formato:
- `accentColor2`, `cardColor`, `cardTextColor`, `textColor`: `^(#[0-9a-fA-F]{6})?$`
- `stemStyle`: `^(broto|trepadeira|bambu|orvalho)?$`
- **Não** relaxar `accentColor` (o primário sempre tem valor).

**`PageService.applyTheme`** — trocar os 5 por limpeza em branco (adicionar helper `blankToNull` privado):
```java
if (t.accentColor2() != null)  theme.setAccentColor2(blankToNull(t.accentColor2()));
if (t.cardColor() != null)     theme.setCardColor(blankToNull(t.cardColor()));
if (t.cardTextColor() != null) theme.setCardTextColor(blankToNull(t.cardTextColor()));
if (t.textColor() != null)     theme.setTextColor(blankToNull(t.textColor()));
if (t.stemStyle() != null)     theme.setStemStyle(blankToNull(t.stemStyle()));
```
Verificar na implementação que as colunas em `Theme.java` são nullable (são `String`, esperado). Nenhuma migração de schema necessária.

**Testes (JUnit):** PATCH com `cardColor:""` limpa; com `accentColor2:""` limpa; `stemStyle:""` limpa; valor válido define; valor inválido continua 400. Estender o teste de serviço/controller de página existente.

## 5. Sincronização de tipos do frontend (`admin.ts` / `page.ts`)

Já existentes (não mexer): `GroupResponse.layout`, `LinkResponse.imageUrl`, `LinkResponse.appearance`.

**`page.ts`** — adicionar aliases e reutilizar:
- `export type LinkAppearance = 'padrao' | 'miniatura' | 'post' | 'destaque';`
- `export type GroupLayout = 'lista' | 'grade-2' | 'grade-3';`
- usar em `LinkItem.appearance` e `LinkGroupData.layout` (substituindo as uniões inline).

**`admin.ts`** — importar de `page.ts`: `PageTheme, PageBackground, PageCover, ButtonStyle, ButtonHover, ButtonSize, AvatarShape, StemStyle, LinkAppearance, GroupLayout`.
- `MyPageResponse.theme` → `PageTheme` (modelo completo). Nulos do backend em campos opcionais são tolerados em runtime (o renderer e `toThemeInput` usam `?? …`).
- `ThemeInput` → todos os campos do tema, opcionais. `stemStyle?: StemStyle | ''`; `accentColor2?/cardColor?/cardTextColor?/textColor?: string` (hex ou `''`); `namedTheme?: string` (id ou `''`); `background?: PageBackground | null`; `cover?: PageCover | null`.
- `CreateLinkRequest` / `UpdateLinkRequest` → `imageUrl?: string | null`, `appearance?: LinkAppearance | null`.
- `CreateGroupRequest` / `UpdateGroupRequest` → `layout?: GroupLayout | null`.

## 6. Normalização do autosave — `toThemeInput` (novo helper puro, TDD)

`frontend/src/utils/themeInput.ts`:
```ts
export function toThemeInput(t: PageTheme): ThemeInput {
  return {
    preset: t.preset, accentColor: t.accentColor, buttonShape: t.buttonShape,
    fontPair: t.fontPair, showStem: t.showStem, livingTheme: t.livingTheme,
    buttonStyle: t.buttonStyle, buttonHover: t.buttonHover, buttonSize: t.buttonSize,
    avatarShape: t.avatarShape, avatarFrame: t.avatarFrame,
    // escalares livres: undefined/null → '' (backend limpa)
    stemStyle: t.stemStyle ?? '', accentColor2: t.accentColor2 ?? '',
    cardColor: t.cardColor ?? '', cardTextColor: t.cardTextColor ?? '',
    textColor: t.textColor ?? '', namedTheme: t.namedTheme ?? '',
    // JsonNullable: undefined/null → null (backend limpa)
    background: t.background ?? null, cover: t.cover ?? null,
  };
}
```
Regras: passa enums/booleans direto (undefined omitido no JSON = "não mexe"); os 5 livres + `namedTheme` viram `''` quando ausentes (backend limpa); `background`/`cover` viram `null` quando ausentes (backend limpa).

**Testes (Vitest — ver §9):** bg/cover ausente→`null` e objeto→passa; livres ausente→`''`, valor→passa; `namedTheme` ausente→`''`.

## 7. Mudanças na `EditorPage`

- `themeSlice: PageTheme = page ? { ...page.theme } : DEFAULT_THEME` (DEFAULT_THEME já é `PageTheme` válido).
- `themeSave`: `await api.patchMyPage({ theme: toThemeInput(v) })`. **Não** sobrescrever `page.theme` com o eco no sucesso — o tema local já é a verdade; sobrescrever com o eco troca `undefined`↔`null` e dispara um autosave redundante (o backend não transforma valores de tema). Comentar o porquê.
- `updateTheme(patch)`: qualquer ajuste manual **limpa `namedTheme`** → `setPage({ ...page, theme: { ...page.theme, ...patch, namedTheme: undefined } })`. (background/cover também passam por aqui.)
- `applyCurated(curado)` (novo): substituição total → `setPage({ ...page, theme: aplicarTemaCurado(page.theme, curado) })` (preserva `showStem`/`livingTheme`, define `namedTheme`).
- `adminPreviewMapper` **não muda** (já repassa `theme` inteiro e mapeia `imageUrl`/`appearance`/`layout`).

## 8. Superfícies de UI

Todas em pt-BR, reaproveitando `admin.css`/`sections.css` (`.choice-chip`, `.swatch`, `.adm-toggle`, `.adm-field`, `.field-row`, `.contrast-warning`) e o autosave por seção. Prévia ao vivo pelo `PageRenderer` real via `adminPreviewMapper`.

### 8.1 `AppearanceSection` (orquestrador) + subcomponentes em `sections/appearance/`
Ordem: **Galeria → Fundo → Capa → Botões (Forma 4 + Acento) → Tipografia (8) → Caule + Tema Vivo.**
- `ThemeGallery.tsx` — cartões de `TEMAS_CURADOS` (prévia = acento sobre fundo derivado); selecionado quando `theme.namedTheme === id`; clique → `onApplyCurated`.
- `BackgroundControls.tsx` — chips de tipo (`preset|solido|degrade|degrade-custom|textura|botanico|animado|imagem`); controles condicionais: sólido (color + swatches `SUGESTOES_SOLIDOS`), degradê (8 `DEGRADES_PRONTOS`), custom (2–3 cores + "3ª cor" + direção `DIRECOES_DEGRADE`), textura/botânico/animado (cor base + estilos), imagem (input URL + slider véu **45–70**). Emite `PageBackground | undefined` via `onChange`.
- `CoverControls.tsx` — chips (`nenhuma|cor|degrade|imagem`) + condicionais; emite `PageCover | undefined`.
- Forma: 4 chips (`SHAPES` incl. `pilula`). Tipografia: 8 chips. Caule/Tema Vivo: toggles existentes. (Sem controle manual de `stemStyle`/avatar/cores livres nesta fase.)
- `appearance.css` co-localizado para o que faltar (cartões da galeria, swatches de degradê, slider de véu).
- Props: `value: PageTheme`, `onChange(patch: Partial<PageTheme>)`, `onApplyCurated(c: TemaCurado)`, `status`, `onRetry`.

### 8.2 `LinkEditorCard`
- `slice` ganha `imageUrl: link.imageUrl ?? ''` e `appearance: link.appearance ?? 'padrao'`; payload do save inclui `imageUrl: v.imageUrl.trim()` (`''` limpa) e `appearance: v.appearance`.
- Dentro de "Mais opções": campo **Imagem do link** (input URL) + seletor de **Apresentação** (4 opções com miniaturas ilustrativas). Apresentação some/esmaece quando não há imagem, com dica. Edições via `onChangeLocal({ imageUrl })` / `onChangeLocal({ appearance })`.
- Validação inline: URL não-vazia que não comece com `http(s)` mostra erro (espelha a validação de hex do acento). Backend valida em dobro; renderer ignora esquema inválido.

### 8.3 `GroupHeader` (em `LinksSection.tsx`)
- `slice` ganha `layout: group.layout ?? 'lista'`; payload inclui `layout: v.layout`.
- Seletor de **Layout** (Lista / Grade 2 / Grade 3) com ícones; `onChange` chama `onSaved({ ...group, layout })` (mesmo padrão de título/dobrável).

## 9. Estratégia de testes

- **Backend:** JUnit (TDD) para as semânticas de limpeza do §4.
- **Frontend:** o projeto **não tem test runner** ("no frontend test runner yet"). Proposta: adicionar **Vitest** mínimo (Vite já presente) e cobrir por TDD o único trecho de lógica pura de risco — `toThemeInput` (§6). *Ponto de decisão para a revisão do spec:* aprovar o Vitest ou pular (nesse caso `toThemeInput` fica com contrato claro e é verificado por `npm run build` + navegador).
- **Verificação de UI:** `npm run build` (o type-check do projeto) + passo no navegador do editor: aplicar tema da galeria, trocar tipos de fundo, definir imagem/apresentação de link, trocar layout de grupo; confirmar prévia fiel + autosave "Salvo". `.\mvnw.cmd verify` no backend.

## 10. Segurança / LGPD

- URLs de imagem (fundo/capa/link) só http/https: `type="url"` + checagem inline no front, `urlSegura` no renderer, `@SafeUrl` + `Urls.isSafeHttpUrl` no backend (invariante de dupla sanitização preservada).
- Véu preso em 45–70 no slider e validado no backend.
- Nenhum dado novo de visitante — personalização é toda do dono (LGPD inalterada).

## 11. Fora de escopo (follow-ups conhecidos)

- Upload real de imagem (só URL nesta fase) e proxy/cache anti-hotlink (doc §8).
- Controles manuais para `buttonStyle`/`buttonHover`/`buttonSize`, `accentColor2`, cores livres, avatar e `stemStyle` (definidos só pela galeria por ora).
- Atualizar `docs/api-painel.md` para o contrato de tema completo (o doc está defasado) — recomendável, mas separado.
