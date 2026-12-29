# Fase 3 — Personalização expandida no painel: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expor no painel do dono os controles da personalização expandida (galeria de temas, fundo, capa, forma/tipografia ampliadas, imagem+apresentação por link, layout por grupo) e sincronizar os tipos do frontend com o contrato real do backend.

**Architecture:** O backend (Fase 2, na main) já persiste tudo; falta um ajuste mínimo para permitir *limpar* 5 escalares livres com string vazia. No frontend, os tipos `admin.ts` passam a espelhar os DTOs Java, um helper puro `toThemeInput` normaliza o PATCH de tema (undefined→`''`/`null` conforme a semântica de limpeza do backend), e a aba Aparência vira um orquestrador com subcomponentes (`ThemeGallery`, `BackgroundControls`, `CoverControls`). Editor de link ganha imagem+apresentação; cabeçalho de grupo ganha layout. Preview ao vivo continua pelo `PageRenderer` real via `adminPreviewMapper` (não muda).

**Tech Stack:** Java 21 · Spring Boot 3.5 · JUnit (backend); React 19 · TypeScript · Vite · **Vitest (novo, mínimo)** · CSS puro com tokens `--adm-*` (frontend).

**Spec:** `docs/superpowers/specs/2026-07-08-personalizacao-painel-fase3-design.md` (aprovado).

## Global Constraints

- Toda copy de UI e mensagens de erro em **pt-BR**. Commits com prefixo conventional-commit (ex.: `feat:`, `test:`, `chore:`), mensagens em pt-BR como no histórico do repo.
- **Não enfraquecer invariantes de segurança**: URL http/https validada em dobro (Bean Validation + serviço no backend; checagem inline no front é UX, não substitui); hex `^#[0-9a-fA-F]{6}$`; véu inteiro 45–70.
- **Nunca** enviar `""` para `link.appearance` (regex fechada `padrao|miniatura|post|destaque`) nem para `group.layout` (`lista|grade-2|grade-3`) — para "padrão" enviar `padrao` / `lista`.
- `accentColor` (primário) **não** fica limpável — só os 5 livres: `accentColor2`, `cardColor`, `cardTextColor`, `textColor`, `stemStyle`.
- Frontend: HTML semântico, todo campo com nome acessível (`aria-label` ou `<label>`), `role="radiogroup"`/`role="radio"` + `aria-checked` para grupos de chips, confirmação inline em duas etapas (nunca `window.confirm`), classes `adm-*`/tokens `--adm-*` existentes, um componente por pasta com seu próprio `.css`.
- **Não forkar o `PageRenderer`** — o preview do painel já o usa via `adminPreviewMapper` (que não muda nesta fase).
- Comandos frontend rodam em `frontend/` (`npm run build` é o type-check); backend em `backend/` (`.\mvnw.cmd` no PowerShell).
- `tsc` do projeto usa `noUnusedLocals`/`noUnusedParameters` — não deixar imports/variáveis sobrando.

## File Structure

```
backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java   (modificar: relaxar 5 @Pattern)
backend/src/main/java/bio/ramo/api/page/PageService.java             (modificar: blankToNull nos 5 livres)
backend/src/test/java/bio/ramo/api/page/PageThemePatchIntegrationTest.java (modificar: +3 testes)

frontend/src/types/page.ts                    (modificar: aliases LinkAppearance/GroupLayout)
frontend/src/types/admin.ts                   (modificar: sincronizar com DTOs)
frontend/vitest.config.ts                     (criar)
frontend/package.json                         (modificar: devDep vitest + script test)
frontend/src/utils/themeInput.ts              (criar: toThemeInput)
frontend/src/utils/themeInput.test.ts         (criar: testes Vitest)
frontend/src/pages/admin/EditorPage.tsx       (modificar: slice PageTheme, toThemeInput, applyCurated)
frontend/src/components/admin/sections/AppearanceSection.tsx          (modificar: orquestrador)
frontend/src/components/admin/sections/appearance/presetColors.ts    (criar)
frontend/src/components/admin/sections/appearance/ThemeGallery.tsx   (criar)
frontend/src/components/admin/sections/appearance/ThemeGallery.css   (criar)
frontend/src/components/admin/sections/appearance/BackgroundControls.tsx (criar)
frontend/src/components/admin/sections/appearance/BackgroundControls.css (criar)
frontend/src/components/admin/sections/appearance/CoverControls.tsx  (criar)
frontend/src/components/admin/sections/appearance/CoverControls.css  (criar)
frontend/src/components/admin/sections/LinkEditorCard.tsx            (modificar: imagem+apresentação)
frontend/src/components/admin/sections/LinksSection.tsx              (modificar: GroupHeader layout)
frontend/src/components/admin/sections/sections.css                  (modificar: linha de layout do grupo)
```

**Dependências entre tarefas** (para despacho em paralelo):

- Lote 1 (paralelo): **Task 1** (backend) e **Task 2** (tipos frontend).
- Sequencial: **Task 3** (Vitest + toThemeInput, depende da 2) → **Task 4** (EditorPage + contrato da AppearanceSection, depende da 3).
- Lote 2 (paralelo, todos dependem da 4; arquivos disjuntos): **Task 5** (ThemeGallery + integração), **Task 6** (BackgroundControls standalone), **Task 7** (CoverControls standalone), **Task 8** (LinkEditorCard), **Task 9** (GroupHeader).
- Sequencial: **Task 10** (integração Fundo+Capa na AppearanceSection, depende de 6 e 7) → **Task 11** (verificação integrada).

---

### Task 1: Backend — limpar escalares livres com string vazia (TDD)

**Files:**
- Modify: `backend/src/test/java/bio/ramo/api/page/PageThemePatchIntegrationTest.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java:33-41`
- Modify: `backend/src/main/java/bio/ramo/api/page/PageService.java:103-110`

**Interfaces:**
- Consumes: PATCH `/api/v1/my/page` existente.
- Produces: enviar `""` em `theme.accentColor2|cardColor|cardTextColor|textColor|stemStyle` limpa o campo (vira `null` na resposta); valor válido define; valor inválido continua 400; `accentColor:""` continua 400. O frontend (Task 3) depende dessa semântica.

Contexto: hoje `applyTheme` é *set-only* (`if (t.x() != null) setX(...)`) e os `@Pattern` não aceitam vazio — não há como limpar esses campos, então trocar de tema curado deixa resíduo (ex.: aplicar "Serrado" com `cardColor` e depois "Jardim" sem `cardColor` mantém a cor antiga). As colunas em `Theme.java` são `String` nullable — nenhuma migração necessária.

- [ ] **Step 1: Escrever os testes que falham**

Adicionar ao final de `PageThemePatchIntegrationTest` (a classe já tem auth em `@BeforeAll` e o helper `patchTheme`):

```java
    @Test
    void clearsFreeScalarsWithEmptyString() throws Exception {
        patchTheme("""
                {"accentColor2":"#112233","cardColor":"#445566","cardTextColor":"#778899",
                 "textColor":"#aabbcc","stemStyle":"bambu"}""")
                .andExpect(status().isOk());
        patchTheme("""
                {"accentColor2":"","cardColor":"","cardTextColor":"","textColor":"","stemStyle":""}""")
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme.accentColor2").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.theme.cardColor").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.theme.cardTextColor").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.theme.textColor").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.theme.stemStyle").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void emptyPrimaryAccentColorStillRejected() throws Exception {
        patchTheme("""
                {"accentColor":""}""").andExpect(status().isBadRequest());
    }

    @Test
    void invalidFreeScalarStillRejected() throws Exception {
        patchTheme("""
                {"cardColor":"vermelho"}""").andExpect(status().isBadRequest());
        patchTheme("""
                {"stemStyle":"cipreste"}""").andExpect(status().isBadRequest());
    }
```

- [ ] **Step 2: Rodar e ver falhar**

Run (em `backend/`): `.\mvnw.cmd test -Dtest=PageThemePatchIntegrationTest`
Expected: `clearsFreeScalarsWithEmptyString` FALHA (o PATCH com `""` responde 400 pelo `@Pattern`); os outros dois novos passam (guardas de regressão).

- [ ] **Step 3: Relaxar os @Pattern dos 5 livres em `UpdatePageRequest.ThemeInput`**

Trocar **apenas** estas 5 linhas (o `accentColor` primário, linha 27, fica como está):

```java
            @Pattern(regexp = "^(broto|trepadeira|bambu|orvalho)?$", message = "estilo de caule inválido") String stemStyle,
```
```java
            @Pattern(regexp = "^(#[0-9a-fA-F]{6})?$", message = "cor inválida") String accentColor2,
            @Pattern(regexp = "^(#[0-9a-fA-F]{6})?$", message = "cor inválida") String cardColor,
            @Pattern(regexp = "^(#[0-9a-fA-F]{6})?$", message = "cor inválida") String cardTextColor,
            @Pattern(regexp = "^(#[0-9a-fA-F]{6})?$", message = "cor inválida") String textColor,
```

- [ ] **Step 4: Limpeza em branco no `PageService.applyTheme`**

Trocar as 5 linhas set-only (103, 107–110) por:

```java
        if (t.stemStyle() != null) theme.setStemStyle(blankToNull(t.stemStyle()));
```
```java
        if (t.accentColor2() != null) theme.setAccentColor2(blankToNull(t.accentColor2()));
        if (t.cardColor() != null) theme.setCardColor(blankToNull(t.cardColor()));
        if (t.cardTextColor() != null) theme.setCardTextColor(blankToNull(t.cardTextColor()));
        if (t.textColor() != null) theme.setTextColor(blankToNull(t.textColor()));
```

E adicionar o helper privado (perto dos outros helpers privados, ex.: antes de `requireHex`):

```java
    /** PATCH: string em branco é o sinal de "limpar" para os escalares livres do tema. */
    private static String blankToNull(String s) {
        return s.isBlank() ? null : s;
    }
```

(Não mexer no bloco do `namedTheme`, que já limpa em branco com `trim()` próprio.)

- [ ] **Step 5: Rodar e ver passar**

Run: `.\mvnw.cmd test -Dtest=PageThemePatchIntegrationTest`
Expected: todos PASS (18 testes).

- [ ] **Step 6: Suíte completa do backend**

Run: `.\mvnw.cmd verify`
Expected: BUILD SUCCESS, zero falhas.

- [ ] **Step 7: Commit**

```bash
git add backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java backend/src/main/java/bio/ramo/api/page/PageService.java backend/src/test/java/bio/ramo/api/page/PageThemePatchIntegrationTest.java
git commit -m "feat: permite limpar escalares livres do tema com string vazia"
```

---

### Task 2: Frontend — sincronizar tipos com o contrato do backend

**Files:**
- Modify: `frontend/src/types/page.ts` (aliases `LinkAppearance`/`GroupLayout`)
- Modify: `frontend/src/types/admin.ts` (tema completo + campos de link/grupo)

**Interfaces:**
- Consumes: tipos existentes de `page.ts` (`PageTheme`, `PageBackground`, `PageCover`, enums).
- Produces (usados pelas tasks 3–9):
  - `page.ts`: `export type LinkAppearance = 'padrao' | 'miniatura' | 'post' | 'destaque'`; `export type GroupLayout = 'lista' | 'grade-2' | 'grade-3'`.
  - `admin.ts`: `ThemeInput` completo (abaixo); `MyPageResponse['theme']: PageTheme`; `CreateLinkRequest`/`UpdateLinkRequest` com `imageUrl?: string | null` e `appearance?: LinkAppearance | null`; `CreateGroupRequest`/`UpdateGroupRequest` com `layout?: GroupLayout | null`; `GroupResponse.layout: GroupLayout | null`; `LinkResponse.appearance: LinkAppearance | null`.

- [ ] **Step 1: Aliases em `page.ts`**

Adicionar após a definição de `StemStyle` (linha 25):

```ts
export type LinkAppearance = 'padrao' | 'miniatura' | 'post' | 'destaque';
export type GroupLayout = 'lista' | 'grade-2' | 'grade-3';
```

E reutilizar nas interfaces existentes (substituir as uniões inline):

```ts
  /** Apresentação do link. Default 'padrao' (cartão atual). */
  appearance?: LinkAppearance;
```
```ts
  /** Default 'lista'. Grades ignoram o appearance individual dos links e ficam fora do Caule. */
  layout?: GroupLayout;
```

- [ ] **Step 2: Sincronizar `admin.ts`**

Trocar o import do topo por:

```ts
import type {
  AvatarShape,
  ButtonHover,
  ButtonShape,
  ButtonSize,
  ButtonStyle,
  FontPair,
  GroupLayout,
  LinkAppearance,
  PageBackground,
  PageCover,
  PageTheme,
  StemStyle,
  ThemePreset,
} from './page';
```

Substituir o `ThemeInput` inteiro por (espelha `UpdatePageRequest.ThemeInput` do backend — set-only para enums/booleans; `''` limpa os livres e `namedTheme`; `null` limpa `background`/`cover`):

```ts
/**
 * Payload do PATCH de tema — espelha UpdatePageRequest.ThemeInput (Java).
 * Semânticas: campo ausente (undefined, omitido do JSON) = "não mexe";
 * '' limpa os escalares livres e namedTheme; null limpa background/cover
 * (JsonNullable). Enums/booleans/accentColor não têm sinal de limpeza.
 */
export interface ThemeInput {
  preset?: ThemePreset;
  accentColor?: string;
  buttonShape?: ButtonShape;
  fontPair?: FontPair;
  showStem?: boolean;
  livingTheme?: boolean;
  stemStyle?: StemStyle | '';
  buttonStyle?: ButtonStyle;
  buttonHover?: ButtonHover;
  buttonSize?: ButtonSize;
  accentColor2?: string;
  cardColor?: string;
  cardTextColor?: string;
  textColor?: string;
  avatarShape?: AvatarShape;
  avatarFrame?: boolean;
  namedTheme?: string;
  background?: PageBackground | null;
  cover?: PageCover | null;
}
```

Em `MyPageResponse`, trocar o objeto inline de `theme` por:

```ts
  /** Modelo completo do tema — nulos do backend em campos opcionais são
   * tolerados em runtime (renderer e toThemeInput usam `?? …`). */
  theme: PageTheme;
```

Em `GroupResponse`: `layout: GroupLayout | null;` (substituir a união inline).
Em `LinkResponse`: `appearance: LinkAppearance | null;` (substituir a união inline).

Em `CreateGroupRequest` e `UpdateGroupRequest`, adicionar:

```ts
  layout?: GroupLayout | null;
```

Em `CreateLinkRequest` e `UpdateLinkRequest`, adicionar:

```ts
  imageUrl?: string | null;
  appearance?: LinkAppearance | null;
```

- [ ] **Step 3: Type-check**

Run (em `frontend/`): `npm run build`
Expected: sucesso. (O `EditorPage` atual continua compilando: `ThemeSlice` é um subconjunto estrutural de `PageTheme`, e `{ theme: { ...v } }` é aceito pelo novo `ThemeInput`.)

- [ ] **Step 4: Commit**

```bash
git add frontend/src/types/page.ts frontend/src/types/admin.ts
git commit -m "feat: sincroniza tipos do painel com o contrato completo de tema"
```

---

### Task 3: Vitest + `toThemeInput` (TDD)

**Files:**
- Modify: `frontend/package.json` (devDep `vitest`, script `test`)
- Create: `frontend/vitest.config.ts`
- Create: `frontend/src/utils/themeInput.test.ts`
- Create: `frontend/src/utils/themeInput.ts`

**Interfaces:**
- Consumes: `PageTheme` de `types/page`, `ThemeInput` de `types/admin` (Task 2).
- Produces: `export function toThemeInput(t: PageTheme): ThemeInput` em `frontend/src/utils/themeInput.ts` — usado pelo `EditorPage` (Task 4). Script `npm test` (vitest run).

- [ ] **Step 1: Instalar e configurar o Vitest**

Run (em `frontend/`): `npm install --save-dev vitest`

Adicionar em `package.json` → `scripts`:

```json
    "test": "vitest run"
```

Criar `frontend/vitest.config.ts` (config standalone — não mexe no `vite.config.ts` do app; só lógica pura em Node, sem DOM):

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
```

- [ ] **Step 2: Escrever o teste que falha**

Criar `frontend/src/utils/themeInput.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { PageTheme } from '../types/page';
import { toThemeInput } from './themeInput';

const BASE: PageTheme = {
  preset: 'mata',
  accentColor: '#d8517e',
  buttonShape: 'arredondado',
  fontPair: 'organico',
  showStem: true,
  livingTheme: false,
};

describe('toThemeInput', () => {
  it('converte background e cover ausentes em null (sinal de limpar no PATCH)', () => {
    const input = toThemeInput(BASE);
    expect(input.background).toBeNull();
    expect(input.cover).toBeNull();
  });

  it('repassa background e cover presentes por inteiro (substituição total, sem merge)', () => {
    const theme: PageTheme = {
      ...BASE,
      background: { type: 'degrade', estilo: 'ipe-ao-sol' },
      cover: { type: 'cor', cor: '#e2557b' },
    };
    const input = toThemeInput(theme);
    expect(input.background).toEqual({ type: 'degrade', estilo: 'ipe-ao-sol' });
    expect(input.cover).toEqual({ type: 'cor', cor: '#e2557b' });
  });

  it('converte escalares livres e namedTheme ausentes em "" (o backend limpa)', () => {
    const input = toThemeInput(BASE);
    expect(input.stemStyle).toBe('');
    expect(input.accentColor2).toBe('');
    expect(input.cardColor).toBe('');
    expect(input.cardTextColor).toBe('');
    expect(input.textColor).toBe('');
    expect(input.namedTheme).toBe('');
  });

  it('repassa escalares livres e namedTheme presentes', () => {
    const theme: PageTheme = {
      ...BASE,
      stemStyle: 'bambu',
      accentColor2: '#112233',
      cardColor: '#445566',
      cardTextColor: '#778899',
      textColor: '#aabbcc',
      namedTheme: 'vitrine',
    };
    const input = toThemeInput(theme);
    expect(input.stemStyle).toBe('bambu');
    expect(input.accentColor2).toBe('#112233');
    expect(input.cardColor).toBe('#445566');
    expect(input.cardTextColor).toBe('#778899');
    expect(input.textColor).toBe('#aabbcc');
    expect(input.namedTheme).toBe('vitrine');
  });

  it('enums, cor primária e booleans passam direto; ausentes ficam undefined (omitidos do JSON)', () => {
    const theme: PageTheme = {
      ...BASE,
      buttonStyle: 'vidro',
      buttonHover: 'brilho',
      buttonSize: 'compacto',
      avatarShape: 'folha',
      avatarFrame: true,
    };
    const input = toThemeInput(theme);
    expect(input.preset).toBe('mata');
    expect(input.accentColor).toBe('#d8517e');
    expect(input.showStem).toBe(true);
    expect(input.livingTheme).toBe(false);
    expect(input.buttonStyle).toBe('vidro');
    expect(input.buttonHover).toBe('brilho');
    expect(input.buttonSize).toBe('compacto');
    expect(input.avatarShape).toBe('folha');
    expect(input.avatarFrame).toBe(true);
    // set-only no backend: ausente = undefined = "não mexe"
    expect(toThemeInput(BASE).buttonStyle).toBeUndefined();
    expect(toThemeInput(BASE).avatarShape).toBeUndefined();
  });
});
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL — `Cannot find module './themeInput'` (ou equivalente).

- [ ] **Step 4: Implementar `toThemeInput`**

Criar `frontend/src/utils/themeInput.ts`:

```ts
import type { PageTheme } from '../types/page';
import type { ThemeInput } from '../types/admin';

/**
 * Converte o tema do editor (PageTheme) no payload do PATCH /my/page.
 *
 * Semânticas do backend (PageService.applyTheme):
 * - enums/booleans/accentColor são set-only: `undefined` é omitido do JSON
 *   e significa "não mexe";
 * - os escalares livres (stemStyle, accentColor2, cardColor, cardTextColor,
 *   textColor) e namedTheme aceitam '' como "limpar" — ausente no editor
 *   vira '' para a troca de tema curado não deixar resíduo do combo anterior;
 * - background/cover são JsonNullable: `null` limpa, objeto substitui por
 *   inteiro (sem merge) — ausente no editor vira null.
 */
export function toThemeInput(t: PageTheme): ThemeInput {
  return {
    preset: t.preset,
    accentColor: t.accentColor,
    buttonShape: t.buttonShape,
    fontPair: t.fontPair,
    showStem: t.showStem,
    livingTheme: t.livingTheme,
    buttonStyle: t.buttonStyle,
    buttonHover: t.buttonHover,
    buttonSize: t.buttonSize,
    avatarShape: t.avatarShape,
    avatarFrame: t.avatarFrame,
    stemStyle: t.stemStyle ?? '',
    accentColor2: t.accentColor2 ?? '',
    cardColor: t.cardColor ?? '',
    cardTextColor: t.cardTextColor ?? '',
    textColor: t.textColor ?? '',
    namedTheme: t.namedTheme ?? '',
    background: t.background ?? null,
    cover: t.cover ?? null,
  };
}
```

- [ ] **Step 5: Rodar e ver passar**

Run: `npm test`
Expected: 5 testes PASS.

Run: `npm run build`
Expected: sucesso (o teste também é type-checkado pelo `tsc -b`, pois vive em `src/`).

- [ ] **Step 6: Commit**

```bash
git add frontend/package.json frontend/package-lock.json frontend/vitest.config.ts frontend/src/utils/themeInput.ts frontend/src/utils/themeInput.test.ts
git commit -m "feat: adiciona Vitest e o normalizador toThemeInput do PATCH de tema"
```

---

### Task 4: EditorPage + contrato novo da AppearanceSection (Forma 4, Tipografia 8)

**Files:**
- Create: `frontend/src/components/admin/sections/appearance/presetColors.ts`
- Modify: `frontend/src/components/admin/sections/AppearanceSection.tsx`
- Modify: `frontend/src/pages/admin/EditorPage.tsx`

**Interfaces:**
- Consumes: `toThemeInput` (Task 3); `PageTheme` (types/page); `aplicarTemaCurado`, `TemaCurado` (data/themeCatalog); `api.patchMyPage`.
- Produces (usadas pelas tasks 5–7 e 10):
  - `AppearanceSectionProps`: `{ value: PageTheme; onChange: (patch: Partial<PageTheme>) => void; onApplyCurated: (curado: TemaCurado) => void; status: SaveStatus; onRetry: () => void }`.
  - `presetColors.ts`: `export const PRESET_BG: Record<ThemePreset, string>`; `export const PRESET_OPTIONS: { value: ThemePreset; label: string; bg: string; accent: string }[]`; `export function baseBackgroundColor(theme: PageTheme): string`.
  - O tipo `ThemeSlice` deixa de existir (era o subconjunto antigo do tema).

- [ ] **Step 1: Criar `appearance/presetColors.ts`**

Criar a pasta `frontend/src/components/admin/sections/appearance/` com `presetColors.ts`:

```ts
import { DEGRADES_PRONTOS } from '../../../../data/themeCatalog';
import type { PageTheme, ThemePreset } from '../../../../types/page';

/** Cor de fundo de cada preset — espelha os temas em src/styles/themes.css. */
export const PRESET_BG: Record<ThemePreset, string> = {
  mata: '#F1F4EC',
  noite: '#111C15',
  areia: '#F5F1E8',
  ipe: '#FBF0F4',
};

export const PRESET_OPTIONS: { value: ThemePreset; label: string; bg: string; accent: string }[] = [
  { value: 'mata', label: 'Mata (claro)', bg: PRESET_BG.mata, accent: '#D8517E' },
  { value: 'noite', label: 'Noite (escuro)', bg: PRESET_BG.noite, accent: '#E46E93' },
  { value: 'areia', label: 'Areia', bg: PRESET_BG.areia, accent: '#C4502F' },
  { value: 'ipe', label: 'Ipê', bg: PRESET_BG.ipe, accent: '#A93A63' },
];

/** Cor base do fundo efetivo da página — alimenta o aviso de contraste do acento. */
export function baseBackgroundColor(theme: PageTheme): string {
  const bg = theme.background;
  if (!bg) return PRESET_BG[theme.preset];
  if (bg.type === 'degrade') {
    return DEGRADES_PRONTOS.find((d) => d.id === bg.estilo)?.base ?? PRESET_BG[theme.preset];
  }
  if (bg.type === 'degrade-custom') return bg.cores?.[0] ?? PRESET_BG[theme.preset];
  return bg.cor ?? PRESET_BG[theme.preset];
}
```

- [ ] **Step 2: Reescrever `AppearanceSection.tsx` (estado intermediário desta task)**

Substituir o arquivo inteiro por (remove `ThemeSlice`, aceita `PageTheme`, expande Forma para 4 e Tipografia para 8, usa `baseBackgroundColor` no aviso de contraste; `onApplyCurated` entra no contrato mas só será consumido quando a galeria existir — por isso **não** é desestruturado ainda, para não disparar noUnusedLocals):

```tsx
import type { PageTheme, ButtonShape, FontPair } from '../../../types/page';
import type { TemaCurado } from '../../../data/themeCatalog';
import type { SaveStatus } from '../../../hooks/useAutosave';
import { contrastRatio, meetsAA } from '../../../utils/contrast';
import { SaveIndicator } from '../SaveIndicator/SaveIndicator';
import { PRESET_OPTIONS, baseBackgroundColor } from './appearance/presetColors';
import './sections.css';

const SHAPES: { value: ButtonShape; label: string }[] = [
  { value: 'arredondado', label: 'Arredondado' },
  { value: 'folha', label: 'Folha' },
  { value: 'reto', label: 'Reto' },
  { value: 'pilula', label: 'Pílula' },
];

const FONTS: { value: FontPair; label: string }[] = [
  { value: 'organico', label: 'Orgânico' },
  { value: 'classico', label: 'Clássico' },
  { value: 'moderno', label: 'Moderno' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'amigavel', label: 'Amigável' },
  { value: 'impacto', label: 'Impacto' },
  { value: 'tecnico', label: 'Técnico' },
  { value: 'elegante', label: 'Elegante' },
];

export interface AppearanceSectionProps {
  value: PageTheme;
  onChange: (patch: Partial<PageTheme>) => void;
  onApplyCurated: (curado: TemaCurado) => void;
  status: SaveStatus;
  onRetry: () => void;
}

/** Seção Aparência: galeria de temas, fundo, capa, botões, tipografia, Caule e Tema Vivo. */
export function AppearanceSection(props: AppearanceSectionProps) {
  const { value, onChange, status, onRetry } = props;
  const baseBg = baseBackgroundColor(value);
  const ratio = contrastRatio(value.accentColor, baseBg);
  const lowContrast = ratio !== null && !meetsAA(ratio);
  const validHex = /^#[0-9a-fA-F]{6}$/.test(value.accentColor);

  return (
    <div className="adm-card adm-panel">
      <div className="section-header">
        <div>
          <h2 className="adm-section-title">Aparência</h2>
          <p className="adm-section-help">Toda mudança aparece na hora na prévia ao lado.</p>
        </div>
        <SaveIndicator status={status} onRetry={onRetry} />
      </div>

      <div className="adm-field">
        <span className="adm-label">Preset de tema</span>
        <div className="choice-grid" role="radiogroup" aria-label="Preset de tema">
          {PRESET_OPTIONS.map((p) => (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={value.preset === p.value}
              className={`choice-chip${value.preset === p.value ? ' is-selected' : ''}`}
              onClick={() => onChange({ preset: p.value })}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="adm-field">
        <span className="adm-label">Cor de acento</span>
        <div className="field-row" style={{ alignItems: 'center' }}>
          <input
            type="color"
            aria-label="Selecionar cor de acento"
            value={validHex ? value.accentColor : '#D8517E'}
            onChange={(e) => onChange({ accentColor: e.target.value })}
            style={{ width: 44, height: 38, padding: 2, flex: '0 0 auto' }}
          />
          <input
            className="adm-input adm-input--mono"
            value={value.accentColor}
            onChange={(e) => onChange({ accentColor: e.target.value })}
            aria-invalid={!validHex}
            aria-label="Cor de acento em hexadecimal"
            placeholder="#D8517E"
          />
        </div>
        {!validHex ? <p className="adm-error-text">Use um hex de 6 dígitos, por exemplo #D8517E.</p> : null}
        {validHex && lowContrast ? (
          <p className="contrast-warning">Esse tom pode ficar difícil de ler sobre o fundo escolhido.</p>
        ) : null}
      </div>

      <div className="adm-field">
        <span className="adm-label">Forma do botão</span>
        <div className="choice-grid" role="radiogroup" aria-label="Forma do botão">
          {SHAPES.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={value.buttonShape === s.value}
              className={`choice-chip${value.buttonShape === s.value ? ' is-selected' : ''}`}
              onClick={() => onChange({ buttonShape: s.value })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="adm-field">
        <span className="adm-label">Par tipográfico</span>
        <div className="choice-grid" role="radiogroup" aria-label="Par tipográfico">
          {FONTS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={value.fontPair === f.value}
              className={`choice-chip${value.fontPair === f.value ? ' is-selected' : ''}`}
              onClick={() => onChange({ fontPair: f.value })}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <hr className="adm-divider" />

      <label className="adm-toggle">
        <input type="checkbox" checked={value.showStem} onChange={(e) => onChange({ showStem: e.target.checked })} />
        <span>
          <strong>Caule</strong> — a linha que conecta seus links
        </span>
      </label>

      <label className="adm-toggle">
        <input
          type="checkbox"
          checked={value.livingTheme}
          onChange={(e) => onChange({ livingTheme: e.target.checked })}
        />
        <span>
          <strong>Tema Vivo</strong> — clima muda sutilmente com a hora do visitante
        </span>
      </label>
    </div>
  );
}
```

- [ ] **Step 3: Reconectar o `EditorPage`**

Em `frontend/src/pages/admin/EditorPage.tsx`:

Imports — remover `import type { ThemeSlice } ...` e adicionar:

```tsx
import type { PageTheme } from '../../types/page';
import { aplicarTemaCurado } from '../../data/themeCatalog';
import type { TemaCurado } from '../../data/themeCatalog';
import { toThemeInput } from '../../utils/themeInput';
```

Trocar a constante `DEFAULT_THEME` por:

```tsx
const DEFAULT_THEME: PageTheme = {
  preset: 'mata',
  accentColor: '#D8517E',
  buttonShape: 'arredondado',
  fontPair: 'organico',
  showStem: true,
  livingTheme: true,
};
```

Trocar o bloco `// ---- Aparência ----` inteiro por:

```tsx
  // ---- Aparência ----
  const themeSlice: PageTheme = page ? { ...page.theme } : DEFAULT_THEME;

  const themeSave = useAutosave(
    themeSlice,
    async (v) => {
      // Não sobrescrever page.theme com o eco do servidor: o tema local já é a
      // verdade (o backend não transforma valores de tema) e o eco trocaria
      // undefined↔null, disparando um autosave redundante.
      await api.patchMyPage({ theme: toThemeInput(v) });
    },
    { enabled: ready },
  );

  function updateTheme(patch: Partial<PageTheme>) {
    if (!page) return;
    // Qualquer ajuste manual desfaz o rastreio do tema curado aplicado.
    setPage({ ...page, theme: { ...page.theme, ...patch, namedTheme: undefined } });
  }

  function applyCurated(curado: TemaCurado) {
    if (!page) return;
    // Substituição total: zera os opcionais e aplica o combo (preserva
    // showStem/livingTheme, grava namedTheme) — ver aplicarTemaCurado.
    setPage({ ...page, theme: aplicarTemaCurado(page.theme, curado) });
  }
```

E na render, passar a nova prop:

```tsx
          {tab === 'aparencia' ? (
            <AppearanceSection
              value={themeSlice}
              onChange={updateTheme}
              onApplyCurated={applyCurated}
              status={themeSave.status}
              onRetry={themeSave.retry}
            />
          ) : null}
```

- [ ] **Step 4: Verificar**

Run (em `frontend/`): `npm run build && npm run lint && npm test`
Expected: tudo verde. Conferir com `Grep ThemeSlice frontend/src` que não sobrou nenhuma referência.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/admin/sections/appearance/presetColors.ts frontend/src/components/admin/sections/AppearanceSection.tsx frontend/src/pages/admin/EditorPage.tsx
git commit -m "feat: editor de tema opera o PageTheme completo (forma 4, tipografia 8, tema curado)"
```

---

### Task 5: ThemeGallery — galeria de temas prontos (+ integração)

**Files:**
- Create: `frontend/src/components/admin/sections/appearance/ThemeGallery.tsx`
- Create: `frontend/src/components/admin/sections/appearance/ThemeGallery.css`
- Modify: `frontend/src/components/admin/sections/AppearanceSection.tsx` (integrar no topo)

**Interfaces:**
- Consumes: `TEMAS_CURADOS`, `DEGRADES_PRONTOS`, `TemaCurado` (data/themeCatalog); `PRESET_BG` (Task 4); prop `onApplyCurated` do contrato da Task 4.
- Produces: `export function ThemeGallery({ value, onApplyCurated }: { value: PageTheme; onApplyCurated: (curado: TemaCurado) => void })`.

- [ ] **Step 1: Criar `ThemeGallery.tsx`**

```tsx
import { DEGRADES_PRONTOS, TEMAS_CURADOS } from '../../../../data/themeCatalog';
import type { TemaCurado } from '../../../../data/themeCatalog';
import type { PageTheme } from '../../../../types/page';
import { PRESET_BG } from './presetColors';
import './ThemeGallery.css';

/** CSS de fundo do cartão-preview, derivado do próprio combo curado. */
function previewBackground(t: TemaCurado['theme']): string {
  const bg = t.background;
  if (!bg) return PRESET_BG[t.preset ?? 'mata'];
  if (bg.type === 'degrade') {
    return DEGRADES_PRONTOS.find((d) => d.id === bg.estilo)?.css ?? PRESET_BG.mata;
  }
  return bg.cor ?? PRESET_BG.mata;
}

interface ThemeGalleryProps {
  value: PageTheme;
  onApplyCurated: (curado: TemaCurado) => void;
}

/** Galeria "Temas prontos": um clique aplica o combo inteiro e grava namedTheme. */
export function ThemeGallery({ value, onApplyCurated }: ThemeGalleryProps) {
  return (
    <div className="adm-field">
      <span className="adm-label">Temas prontos</span>
      <p className="adm-help">Um clique aplica o combo inteiro — fundo, botões e tipografia. Depois ajuste o que quiser.</p>
      <div className="theme-gallery" role="radiogroup" aria-label="Temas prontos">
        {TEMAS_CURADOS.map((c) => {
          const selected = value.namedTheme === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`theme-gallery__card${selected ? ' is-selected' : ''}`}
              onClick={() => onApplyCurated(c)}
            >
              <span className="theme-gallery__preview" style={{ background: previewBackground(c.theme) }} aria-hidden="true">
                <span className="theme-gallery__dot" style={{ background: c.theme.accentColor }} />
                <span className="theme-gallery__bar" style={{ background: c.theme.cardColor ?? '#ffffff' }} />
              </span>
              <span className="theme-gallery__name">{c.nome}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Criar `ThemeGallery.css`**

```css
.theme-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 10px;
}

.theme-gallery__card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px 6px 8px;
  border: 1px solid var(--adm-border);
  border-radius: 12px;
  background: var(--adm-surface-sunken);
  color: var(--adm-text);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
  text-align: center;
}

.theme-gallery__card.is-selected {
  border-color: var(--adm-accent);
  box-shadow: 0 0 0 1px var(--adm-accent);
}

.theme-gallery__card:focus-visible {
  outline: 2px solid var(--adm-accent);
  outline-offset: 2px;
}

.theme-gallery__preview {
  position: relative;
  display: block;
  height: 56px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--adm-border) 60%, transparent);
}

.theme-gallery__dot {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  width: 14px;
  height: 14px;
  border-radius: 50%;
}

.theme-gallery__bar {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 10px;
  height: 8px;
  border-radius: 4px;
  opacity: 0.92;
}

.theme-gallery__name {
  font-weight: 500;
}
```

- [ ] **Step 3: Integrar na `AppearanceSection`**

Em `AppearanceSection.tsx`: adicionar o import e desestruturar `onApplyCurated` (agora usado):

```tsx
import { ThemeGallery } from './appearance/ThemeGallery';
```
```tsx
  const { value, onChange, onApplyCurated, status, onRetry } = props;
```

E inserir logo após o `</div>` do `section-header` (antes do campo "Preset de tema"):

```tsx
      <ThemeGallery value={value} onApplyCurated={onApplyCurated} />

      <hr className="adm-divider" />
```

- [ ] **Step 4: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: verde.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/admin/sections/appearance/ThemeGallery.tsx frontend/src/components/admin/sections/appearance/ThemeGallery.css frontend/src/components/admin/sections/AppearanceSection.tsx
git commit -m "feat: galeria de temas prontos na aba Aparência"
```

---

### Task 6: BackgroundControls — controles de fundo (standalone)

**Files:**
- Create: `frontend/src/components/admin/sections/appearance/BackgroundControls.tsx`
- Create: `frontend/src/components/admin/sections/appearance/BackgroundControls.css`

**Interfaces:**
- Consumes: catálogo (`DEGRADES_PRONTOS`, `SUGESTOES_SOLIDOS`, `TEXTURAS`, `BOTANICOS`, `ANIMADOS`, `DIRECOES_DEGRADE`), `PRESET_OPTIONS` (Task 4), tipos `PageBackground`/`BackgroundKind`/`PageTheme`.
- Produces: `export function BackgroundControls({ value, onChange }: { value: PageTheme; onChange: (patch: Partial<PageTheme>) => void })`. Emite `onChange({ background: PageBackground | undefined })` (undefined = voltar ao preset; o `toThemeInput` converte em `null` no PATCH) e `onChange({ preset })` quando no modo preset. **Nesta task o componente não é renderizado em lugar nenhum** — a integração é a Task 10; o deliverable é compilar com este contrato.

- [ ] **Step 1: Criar `BackgroundControls.tsx`**

```tsx
import { useId } from 'react';
import {
  ANIMADOS,
  BOTANICOS,
  DEGRADES_PRONTOS,
  DIRECOES_DEGRADE,
  SUGESTOES_SOLIDOS,
  TEXTURAS,
} from '../../../../data/themeCatalog';
import type { BackgroundKind, PageBackground, PageTheme } from '../../../../types/page';
import { PRESET_OPTIONS } from './presetColors';
import './BackgroundControls.css';

type TipoFundo = BackgroundKind | 'preset';

const TIPOS: { value: TipoFundo; label: string }[] = [
  { value: 'preset', label: 'Preset' },
  { value: 'solido', label: 'Cor sólida' },
  { value: 'degrade', label: 'Degradê' },
  { value: 'degrade-custom', label: 'Degradê próprio' },
  { value: 'textura', label: 'Textura' },
  { value: 'botanico', label: 'Botânico' },
  { value: 'animado', label: 'Animado' },
  { value: 'imagem', label: 'Imagem' },
];

const TEXTURA_LABELS: Record<string, string> = {
  pontinhos: 'Pontinhos', grade: 'Grade', listras: 'Listras', ondas: 'Ondas', papel: 'Papel',
};
const BOTANICO_LABELS: Record<string, string> = { folhas: 'Folhas', raminhos: 'Raminhos', flores: 'Flores' };
const ANIMADO_LABELS: Record<string, string> = { aurora: 'Aurora', respira: 'Respira' };

/** 0deg = para cima (semântica do linear-gradient), seguindo o motor de tema. */
const SETAS: Record<string, string> = {
  '0': '↑', '45': '↗', '90': '→', '135': '↘', '180': '↓', '225': '↙', '270': '←', '315': '↖', radial: '◎',
};

/** Defaults sensatos ao trocar de tipo — preserva a cor base quando faz sentido. */
function defaultsFor(kind: BackgroundKind, prev?: PageBackground): PageBackground {
  switch (kind) {
    case 'solido':
      return { type: 'solido', cor: prev?.cor ?? '#f1f4ec' };
    case 'degrade':
      return { type: 'degrade', estilo: 'ipe-ao-sol' };
    case 'degrade-custom':
      return { type: 'degrade-custom', cores: ['#ffe9a7', '#e2557b'], direcao: 180 };
    case 'textura':
      return { type: 'textura', estilo: 'pontinhos', cor: prev?.cor ?? '#f1f4ec' };
    case 'botanico':
      return { type: 'botanico', estilo: 'folhas', cor: prev?.cor ?? '#1f3327' };
    case 'animado':
      return { type: 'animado', estilo: 'aurora', cor: prev?.cor ?? '#0f1b33' };
    case 'imagem':
      return { type: 'imagem', imagemUrl: prev?.imagemUrl ?? '', veu: 50 };
  }
}

interface BackgroundControlsProps {
  value: PageTheme;
  onChange: (patch: Partial<PageTheme>) => void;
}

/** Controles de fundo da página: tipo + subcontroles condicionais por tipo. */
export function BackgroundControls({ value, onChange }: BackgroundControlsProps) {
  const bg = value.background;
  const active: TipoFundo = bg?.type ?? 'preset';
  const bgUrlId = useId();
  const veuId = useId();

  function patchBg(patch: Partial<PageBackground>) {
    if (!bg) return;
    onChange({ background: { ...bg, ...patch } });
  }

  function switchType(kind: TipoFundo) {
    if (kind === 'preset') {
      onChange({ background: undefined });
      return;
    }
    if (bg?.type === kind) return;
    onChange({ background: defaultsFor(kind, bg) });
  }

  const imagemUrl = bg?.type === 'imagem' ? (bg.imagemUrl ?? '') : '';
  const urlInvalida = imagemUrl.trim() !== '' && !/^https?:\/\//i.test(imagemUrl.trim());

  return (
    <div className="adm-field">
      <span className="adm-label">Fundo</span>
      <div className="choice-grid" role="radiogroup" aria-label="Tipo de fundo">
        {TIPOS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={active === t.value}
            className={`choice-chip${active === t.value ? ' is-selected' : ''}`}
            onClick={() => switchType(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-subcontrols">
        {active === 'preset' ? (
          <>
            <div className="choice-grid" role="radiogroup" aria-label="Preset de tema">
              {PRESET_OPTIONS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  role="radio"
                  aria-checked={value.preset === p.value}
                  className={`choice-chip${value.preset === p.value ? ' is-selected' : ''}`}
                  onClick={() => onChange({ preset: p.value, background: undefined })}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <p className="adm-help">As cores base da página seguem o preset.</p>
          </>
        ) : null}

        {bg?.type === 'solido' ? (
          <div className="bg-row">
            <input
              type="color"
              className="bg-color-input"
              aria-label="Cor do fundo"
              value={bg.cor ?? '#f1f4ec'}
              onChange={(e) => patchBg({ cor: e.target.value })}
            />
            <div className="swatch-grid">
              {SUGESTOES_SOLIDOS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`swatch${bg.cor === c ? ' is-selected' : ''}`}
                  style={{ background: c }}
                  aria-label={`Cor ${c}`}
                  aria-pressed={bg.cor === c}
                  onClick={() => patchBg({ cor: c })}
                />
              ))}
            </div>
          </div>
        ) : null}

        {bg?.type === 'degrade' ? (
          <div className="bg-swatch-grid" role="radiogroup" aria-label="Degradê pronto">
            {DEGRADES_PRONTOS.map((d) => (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={bg.estilo === d.id}
                className={`bg-gradient-swatch${bg.estilo === d.id ? ' is-selected' : ''}`}
                style={{ background: d.css }}
                title={d.nome}
                aria-label={d.nome}
                onClick={() => patchBg({ estilo: d.id })}
              />
            ))}
          </div>
        ) : null}

        {bg?.type === 'degrade-custom' ? (
          <>
            <div className="bg-row">
              {(bg.cores ?? []).map((c, i) => (
                <input
                  key={i}
                  type="color"
                  className="bg-color-input"
                  aria-label={`Cor ${i + 1} do degradê`}
                  value={c}
                  onChange={(e) => {
                    const next = (bg.cores ?? []).slice();
                    next[i] = e.target.value;
                    patchBg({ cores: next });
                  }}
                />
              ))}
              {(bg.cores ?? []).length < 3 ? (
                <button
                  type="button"
                  className="adm-btn adm-btn--ghost adm-btn--sm"
                  onClick={() => patchBg({ cores: [...(bg.cores ?? []), '#2a9d8f'] })}
                >
                  + 3ª cor
                </button>
              ) : (
                <button
                  type="button"
                  className="adm-btn adm-btn--ghost adm-btn--sm"
                  onClick={() => patchBg({ cores: (bg.cores ?? []).slice(0, 2) })}
                >
                  Remover 3ª cor
                </button>
              )}
            </div>
            <span className="adm-label">Direção</span>
            <div className="choice-grid" role="radiogroup" aria-label="Direção do degradê">
              {DIRECOES_DEGRADE.map((d) => (
                <button
                  key={String(d)}
                  type="button"
                  role="radio"
                  aria-checked={(bg.direcao ?? 180) === d}
                  className={`choice-chip choice-chip--icon${(bg.direcao ?? 180) === d ? ' is-selected' : ''}`}
                  aria-label={d === 'radial' ? 'Radial' : `${d} graus`}
                  onClick={() => patchBg({ direcao: d })}
                >
                  {SETAS[String(d)]}
                </button>
              ))}
            </div>
          </>
        ) : null}

        {bg?.type === 'textura' || bg?.type === 'botanico' ? (
          <div className="bg-row">
            <input
              type="color"
              className="bg-color-input"
              aria-label="Cor base"
              value={bg.cor ?? '#f1f4ec'}
              onChange={(e) => patchBg({ cor: e.target.value })}
            />
            <div className="choice-grid" role="radiogroup" aria-label="Estilo">
              {/* espalhar para string[]: .map numa união de tuplas readonly não compila */}
              {(bg.type === 'textura' ? [...TEXTURAS] : [...BOTANICOS]).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={bg.estilo === s}
                  className={`choice-chip${bg.estilo === s ? ' is-selected' : ''}`}
                  onClick={() => patchBg({ estilo: s })}
                >
                  {bg.type === 'textura' ? TEXTURA_LABELS[s] : BOTANICO_LABELS[s]}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {bg?.type === 'animado' ? (
          <>
            <div className="choice-grid" role="radiogroup" aria-label="Estilo animado">
              {ANIMADOS.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={bg.estilo === s}
                  className={`choice-chip${bg.estilo === s ? ' is-selected' : ''}`}
                  onClick={() =>
                    s === 'aurora'
                      ? patchBg({ estilo: 'aurora', cor: bg.cor ?? '#0f1b33', cores: undefined })
                      : patchBg({ estilo: 'respira', cores: bg.cores ?? ['#14281e', '#3e6b4f'] })
                  }
                >
                  {ANIMADO_LABELS[s]}
                </button>
              ))}
            </div>
            {bg.estilo === 'aurora' ? (
              <div className="bg-row">
                <input
                  type="color"
                  className="bg-color-input"
                  aria-label="Cor base da aurora"
                  value={bg.cor ?? '#0f1b33'}
                  onChange={(e) => patchBg({ cor: e.target.value })}
                />
              </div>
            ) : (
              <div className="bg-row">
                {(bg.cores ?? ['#14281e', '#3e6b4f']).map((c, i) => (
                  <input
                    key={i}
                    type="color"
                    className="bg-color-input"
                    aria-label={`Cor ${i + 1} do respira`}
                    value={c}
                    onChange={(e) => {
                      const next = (bg.cores ?? ['#14281e', '#3e6b4f']).slice();
                      next[i] = e.target.value;
                      patchBg({ cores: next });
                    }}
                  />
                ))}
              </div>
            )}
            <p className="adm-help">Animações respeitam quem prefere menos movimento no aparelho.</p>
          </>
        ) : null}

        {bg?.type === 'imagem' ? (
          <>
            <div className="adm-field">
              <label className="adm-label" htmlFor={bgUrlId}>
                URL da imagem
              </label>
              <input
                id={bgUrlId}
                type="url"
                className="adm-input adm-input--mono"
                placeholder="https://…/fundo.jpg"
                maxLength={2048}
                value={imagemUrl}
                onChange={(e) => patchBg({ imagemUrl: e.target.value })}
              />
              {urlInvalida ? (
                <p className="adm-error-text">A URL deve começar com http:// ou https://.</p>
              ) : (
                <p className="adm-help">Um véu escuro por cima garante a leitura do texto.</p>
              )}
            </div>
            <div className="adm-field">
              <label className="adm-label" htmlFor={veuId}>
                Véu escuro — {bg.veu ?? 50}%
              </label>
              <input
                id={veuId}
                type="range"
                min={45}
                max={70}
                step={1}
                value={bg.veu ?? 50}
                onChange={(e) => patchBg({ veu: Number(e.target.value) })}
              />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Criar `BackgroundControls.css`**

```css
.bg-subcontrols {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-top: var(--space-2);
}

.bg-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.bg-color-input {
  width: 44px;
  height: 38px;
  padding: 2px;
  flex: 0 0 auto;
}

.bg-swatch-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.bg-gradient-swatch {
  width: 56px;
  height: 34px;
  border-radius: 8px;
  border: 2px solid var(--adm-border);
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
}

.bg-gradient-swatch.is-selected {
  border-color: var(--adm-text);
  box-shadow: 0 0 0 2px var(--adm-bg), 0 0 0 4px var(--adm-accent);
}

.bg-gradient-swatch:focus-visible {
  outline: 2px solid var(--adm-accent);
  outline-offset: 2px;
}

.choice-chip--icon {
  min-width: 40px;
  text-align: center;
  font-size: 1rem;
  padding: 6px 10px;
}
```

- [ ] **Step 3: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: verde (componente compila; ainda não é renderizado — a integração é a Task 10).

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/admin/sections/appearance/BackgroundControls.tsx frontend/src/components/admin/sections/appearance/BackgroundControls.css
git commit -m "feat: controles de fundo da pagina (8 tipos) para a aba Aparência"
```

---

### Task 7: CoverControls — controles de capa (standalone)

**Files:**
- Create: `frontend/src/components/admin/sections/appearance/CoverControls.tsx`
- Create: `frontend/src/components/admin/sections/appearance/CoverControls.css`

**Interfaces:**
- Consumes: tipos `PageCover`/`PageTheme`.
- Produces: `export function CoverControls({ value, onChange }: { value: PageTheme; onChange: (patch: Partial<PageTheme>) => void })`. Emite `onChange({ cover: PageCover | undefined })`. Não renderizado até a Task 10.

- [ ] **Step 1: Criar `CoverControls.tsx`**

```tsx
import { useId } from 'react';
import type { PageCover, PageTheme } from '../../../../types/page';
import './CoverControls.css';

type TipoCapa = PageCover['type'] | 'nenhuma';

const TIPOS: { value: TipoCapa; label: string }[] = [
  { value: 'nenhuma', label: 'Sem capa' },
  { value: 'cor', label: 'Cor' },
  { value: 'degrade', label: 'Degradê' },
  { value: 'imagem', label: 'Imagem' },
];

interface CoverControlsProps {
  value: PageTheme;
  onChange: (patch: Partial<PageTheme>) => void;
}

/** Controles da capa (faixa de 120px atrás do cabeçalho). */
export function CoverControls({ value, onChange }: CoverControlsProps) {
  const cover = value.cover;
  const active: TipoCapa = cover?.type ?? 'nenhuma';
  const urlId = useId();

  function patchCover(patch: Partial<PageCover>) {
    if (!cover) return;
    onChange({ cover: { ...cover, ...patch } });
  }

  function switchType(kind: TipoCapa) {
    if (kind === 'nenhuma') {
      onChange({ cover: undefined });
      return;
    }
    if (cover?.type === kind) return;
    if (kind === 'cor') {
      onChange({ cover: { type: 'cor', cor: cover?.cor ?? value.accentColor } });
    } else if (kind === 'degrade') {
      onChange({ cover: { type: 'degrade', cores: ['#5b2a86', '#d64570'] } });
    } else {
      // fallback de cor por baixo enquanto a imagem carrega/falha
      onChange({ cover: { type: 'imagem', imagemUrl: cover?.imagemUrl ?? '', cor: cover?.cor ?? value.accentColor } });
    }
  }

  const imagemUrl = cover?.type === 'imagem' ? (cover.imagemUrl ?? '') : '';
  const urlInvalida = imagemUrl.trim() !== '' && !/^https?:\/\//i.test(imagemUrl.trim());

  return (
    <div className="adm-field">
      <span className="adm-label">Capa</span>
      <p className="adm-help">Uma faixa no topo da página, atrás do seu avatar.</p>
      <div className="choice-grid" role="radiogroup" aria-label="Tipo de capa">
        {TIPOS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={active === t.value}
            className={`choice-chip${active === t.value ? ' is-selected' : ''}`}
            onClick={() => switchType(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="cover-subcontrols">
        {cover?.type === 'cor' ? (
          <div className="cover-row">
            <input
              type="color"
              className="cover-color-input"
              aria-label="Cor da capa"
              value={cover.cor ?? value.accentColor}
              onChange={(e) => patchCover({ cor: e.target.value })}
            />
          </div>
        ) : null}

        {cover?.type === 'degrade' ? (
          <div className="cover-row">
            {(cover.cores ?? ['#5b2a86', '#d64570']).map((c, i) => (
              <input
                key={i}
                type="color"
                className="cover-color-input"
                aria-label={`Cor ${i + 1} da capa`}
                value={c}
                onChange={(e) => {
                  const next = (cover.cores ?? ['#5b2a86', '#d64570']).slice();
                  next[i] = e.target.value;
                  patchCover({ cores: next });
                }}
              />
            ))}
          </div>
        ) : null}

        {cover?.type === 'imagem' ? (
          <div className="adm-field">
            <label className="adm-label" htmlFor={urlId}>
              URL da imagem
            </label>
            <input
              id={urlId}
              type="url"
              className="adm-input adm-input--mono"
              placeholder="https://…/capa.jpg"
              maxLength={2048}
              value={imagemUrl}
              onChange={(e) => patchCover({ imagemUrl: e.target.value })}
            />
            {urlInvalida ? (
              <p className="adm-error-text">A URL deve começar com http:// ou https://.</p>
            ) : (
              <p className="adm-help">A capa recebe um véu fixo de 25% para manter o texto legível.</p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Criar `CoverControls.css`**

```css
.cover-subcontrols {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-top: var(--space-2);
}

.cover-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.cover-color-input {
  width: 44px;
  height: 38px;
  padding: 2px;
  flex: 0 0 auto;
}
```

- [ ] **Step 3: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: verde.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/admin/sections/appearance/CoverControls.tsx frontend/src/components/admin/sections/appearance/CoverControls.css
git commit -m "feat: controles de capa para a aba Aparência"
```

---

### Task 8: LinkEditorCard — imagem do link + apresentação

**Files:**
- Modify: `frontend/src/components/admin/sections/LinkEditorCard.tsx`

**Interfaces:**
- Consumes: `LinkResponse.imageUrl`/`appearance` e `UpdateLinkRequest` (Task 2); `api.updateLink`; padrão `onChangeLocal`/`onSaved` existente.
- Produces: campo "Imagem do link" + seletor "Apresentação" dentro de "Mais opções". Payload do autosave passa a incluir `imageUrl` (trim; `''` limpa) e `appearance` (sempre um valor válido, nunca `''`).

- [ ] **Step 1: Adicionar imports e constantes**

No topo do arquivo:

```tsx
import type { LinkAppearance } from '../../../types/page';
```

Após `localInputToIso`:

```tsx
const APPEARANCES: { value: LinkAppearance; label: string; hint: string }[] = [
  { value: 'padrao', label: 'Padrão', hint: 'cartão simples, sem imagem' },
  { value: 'miniatura', label: 'Miniatura', hint: 'imagem pequena ao lado do título' },
  { value: 'post', label: 'Post', hint: 'imagem larga acima do título' },
  { value: 'destaque', label: 'Destaque', hint: 'imagem de fundo com texto por cima' },
];
```

- [ ] **Step 2: Ampliar o slice e o payload do autosave**

No `slice`, adicionar:

```tsx
    imageUrl: link.imageUrl ?? '',
    appearance: link.appearance ?? 'padrao',
```

No corpo do `useAutosave`, adicionar ao payload de `api.updateLink`:

```tsx
      imageUrl: v.imageUrl.trim(),
      appearance: v.appearance,
```

(`''` limpa a imagem no backend; `appearance` sempre vai com valor válido — nunca `''`.)

- [ ] **Step 3: UI em "Mais opções"**

Adicionar id junto aos outros `useId()`:

```tsx
  const imageUrlId = useId();
```

Antes do `return`, os derivados:

```tsx
  const imageUrlValue = link.imageUrl ?? '';
  const hasImage = imageUrlValue.trim() !== '';
  const imageUrlInvalid = hasImage && !/^https?:\/\//i.test(imageUrlValue.trim());
```

Dentro de `link-editor-card__advanced`, após o `field-row` de Publicar/Expirar e antes do campo "Mover para o grupo":

```tsx
              <div className="adm-field">
                <label className="adm-label" htmlFor={imageUrlId}>
                  Imagem do link
                </label>
                <input
                  id={imageUrlId}
                  type="url"
                  className="adm-input adm-input--mono"
                  placeholder="https://…/foto.jpg"
                  maxLength={2048}
                  value={imageUrlValue}
                  onChange={(e) => onChangeLocal({ imageUrl: e.target.value })}
                />
                {imageUrlInvalid ? (
                  <p className="adm-error-text">A URL da imagem deve começar com http:// ou https://.</p>
                ) : (
                  <p className="adm-help">Cole a URL de uma imagem. Deixe em branco para não usar.</p>
                )}
              </div>
              <div className="adm-field">
                <span className="adm-label">Apresentação</span>
                <div className="choice-grid" role="radiogroup" aria-label="Apresentação do link">
                  {APPEARANCES.map((a) => (
                    <button
                      key={a.value}
                      type="button"
                      role="radio"
                      aria-checked={(link.appearance ?? 'padrao') === a.value}
                      disabled={!hasImage && a.value !== 'padrao'}
                      title={a.hint}
                      className={`choice-chip${(link.appearance ?? 'padrao') === a.value ? ' is-selected' : ''}`}
                      onClick={() => onChangeLocal({ appearance: a.value })}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
                {!hasImage ? (
                  <p className="adm-help">Adicione uma imagem para escolher a apresentação.</p>
                ) : null}
              </div>
```

- [ ] **Step 4: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: verde.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/admin/sections/LinkEditorCard.tsx
git commit -m "feat: imagem e apresentação por link no editor"
```

---

### Task 9: GroupHeader — seletor de layout do grupo

**Files:**
- Modify: `frontend/src/components/admin/sections/LinksSection.tsx` (componente `GroupHeader`, no fim do arquivo)
- Modify: `frontend/src/components/admin/sections/sections.css` (linha de layout)

**Interfaces:**
- Consumes: `GroupResponse.layout` e `UpdateGroupRequest.layout` (Task 2); `api.updateGroup`; padrão `onSaved` existente.
- Produces: seletor Lista/Grade 2/Grade 3 abaixo do cabeçalho do grupo; autosave passa a enviar `layout` (sempre valor válido, default `'lista'`, nunca `''`).

- [ ] **Step 1: Import do tipo**

No topo de `LinksSection.tsx`:

```tsx
import type { ReactElement } from 'react';
import type { GroupLayout } from '../../../types/page';
```

(`LinksSection.tsx` não importa o namespace `React` — com `react-jsx` isso não existe; por isso o tipo `ReactElement` entra por `import type`.)

- [ ] **Step 2: Constante de opções com ícones**

Antes da função `GroupHeader`:

```tsx
const LAYOUTS: { value: GroupLayout; label: string; icon: ReactElement }[] = [
  {
    value: 'lista',
    label: 'Lista',
    icon: (
      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
        <rect x="1" y="2" width="12" height="2.5" rx="1" />
        <rect x="1" y="5.75" width="12" height="2.5" rx="1" />
        <rect x="1" y="9.5" width="12" height="2.5" rx="1" />
      </svg>
    ),
  },
  {
    value: 'grade-2',
    label: 'Grade 2',
    icon: (
      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
        <rect x="1" y="1" width="5.5" height="5.5" rx="1" />
        <rect x="7.5" y="1" width="5.5" height="5.5" rx="1" />
        <rect x="1" y="7.5" width="5.5" height="5.5" rx="1" />
        <rect x="7.5" y="7.5" width="5.5" height="5.5" rx="1" />
      </svg>
    ),
  },
  {
    value: 'grade-3',
    label: 'Grade 3',
    icon: (
      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
        <rect x="1" y="2.5" width="3.4" height="3.4" rx="0.8" />
        <rect x="5.3" y="2.5" width="3.4" height="3.4" rx="0.8" />
        <rect x="9.6" y="2.5" width="3.4" height="3.4" rx="0.8" />
        <rect x="1" y="8.1" width="3.4" height="3.4" rx="0.8" />
        <rect x="5.3" y="8.1" width="3.4" height="3.4" rx="0.8" />
        <rect x="9.6" y="8.1" width="3.4" height="3.4" rx="0.8" />
      </svg>
    ),
  },
];
```

- [ ] **Step 3: Ampliar o slice/payload do `GroupHeader` e a UI**

No `GroupHeader`, trocar o slice e o autosave por:

```tsx
  const slice = { title: group.title ?? '', collapsible: group.collapsible, layout: group.layout ?? 'lista' };

  const { status, retry } = useAutosave(slice, async (v) => {
    const updated = await api.updateGroup(group.id, { title: v.title, collapsible: v.collapsible, layout: v.layout });
    onSaved(updated);
  });
```

Envolver o retorno num fragment e adicionar a linha de layout após o `</div>` do header:

```tsx
  return (
    <>
      <div className="link-editor-group__header">
        {/* ...conteúdo existente inalterado... */}
      </div>
      <div className="link-editor-group__layout">
        <span className="adm-label">Layout</span>
        <div className="choice-grid" role="radiogroup" aria-label="Layout do grupo">
          {LAYOUTS.map((l) => (
            <button
              key={l.value}
              type="button"
              role="radio"
              aria-checked={(group.layout ?? 'lista') === l.value}
              className={`choice-chip${(group.layout ?? 'lista') === l.value ? ' is-selected' : ''}`}
              onClick={() => onSaved({ ...group, layout: l.value })}
            >
              {l.icon}
              {l.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
```

- [ ] **Step 4: CSS**

Adicionar em `sections.css`, após o bloco `.link-editor-group__header .adm-input`:

```css
.link-editor-group__layout {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 6px 0 var(--space-3);
}

.link-editor-group__layout .choice-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
```

- [ ] **Step 5: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: verde.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/admin/sections/LinksSection.tsx frontend/src/components/admin/sections/sections.css
git commit -m "feat: seletor de layout (lista/grade) por grupo no editor"
```

---

### Task 10: Integrar Fundo + Capa na AppearanceSection

**Files:**
- Modify: `frontend/src/components/admin/sections/AppearanceSection.tsx`

**Interfaces:**
- Consumes: `BackgroundControls` (Task 6), `CoverControls` (Task 7).
- Produces: aba Aparência final na ordem do spec: **Galeria → Fundo → Capa → Botões (Forma + Acento) → Tipografia → Caule + Tema Vivo**. O campo "Preset de tema" avulso sai (vive dentro de `BackgroundControls` como o tipo "Preset").

- [ ] **Step 1: Integrar**

Em `AppearanceSection.tsx`:

1. Adicionar imports:

```tsx
import { BackgroundControls } from './appearance/BackgroundControls';
import { CoverControls } from './appearance/CoverControls';
```

2. Remover o `<div className="adm-field">` inteiro do "Preset de tema" e o import de `PRESET_OPTIONS` (manter `baseBackgroundColor`).

3. Logo após `<ThemeGallery … />` + `<hr className="adm-divider" />`, inserir:

```tsx
      <BackgroundControls value={value} onChange={onChange} />

      <CoverControls value={value} onChange={onChange} />

      <hr className="adm-divider" />
```

4. Garantir a ordem final dos blocos: header → ThemeGallery → divider → BackgroundControls → CoverControls → divider → Forma do botão → Cor de acento → Par tipográfico → divider → toggles Caule/Tema Vivo. (Mover o campo "Cor de acento" para depois de "Forma do botão".)

- [ ] **Step 2: Verificar**

Run (em `frontend/`): `npm run build && npm run lint && npm test`
Expected: tudo verde.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/admin/sections/AppearanceSection.tsx
git commit -m "feat: aba Aparência completa — galeria, fundo e capa integrados"
```

---

### Task 11: Verificação integrada (backend + frontend + navegador)

**Files:** nenhum (só verificação; correções pontuais se algo falhar).

- [ ] **Step 1: Suítes completas**

Run (em `backend/`): `.\mvnw.cmd verify` → Expected: BUILD SUCCESS.
Run (em `frontend/`): `npm run build && npm run lint && npm test` → Expected: tudo verde.

- [ ] **Step 2: Verificação no navegador (fluxo real)**

1. Subir backend (`.\mvnw.cmd spring-boot:run`, profile dev) e frontend (`npm run dev`).
2. Entrar em `http://localhost:5173/entrar` com `demo@cafejardim.com.br` / `cafejardim123`.
3. Aba **Aparência**: aplicar um tema da galeria (ex.: "Vitrine") → prévia muda inteira, indicador "Salvo"; ajustar a cor de acento → cartão da galeria desmarca (namedTheme limpo); trocar tipos de fundo (sólido → degradê → imagem com véu) e conferir a prévia; definir e remover capa; recarregar a página → tudo persistiu (inclusive: aplicar "Serrado" e depois "Jardim" **não** deixa a cor de cartão do Serrado — a limpeza da Task 1 funcionando de ponta a ponta).
4. Aba **Links**: em um link, "Mais opções" → colar URL de imagem, escolher apresentação "Post" → prévia reflete; apagar a URL → apresentação desabilita e a prévia degrada para padrão.
5. Grupo: alternar layout para "Grade 2" → prévia em grade, indicador "Salvo".
6. Conferir a página pública real em `http://localhost:5173/cafejardim`.

- [ ] **Step 3: Encerramento**

Sem commit (nada muda). Reportar o resultado da verificação. Follow-ups conhecidos (fora de escopo, spec §11): upload real de imagem, controles manuais de `buttonStyle`/cores livres/avatar/`stemStyle`, atualização de `docs/api-painel.md`.
