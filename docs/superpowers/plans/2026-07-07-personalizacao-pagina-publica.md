# Personalização expandida da página pública — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expandir radicalmente a personalização da página pública do Ramo (fundos, botões, fontes, links com imagem, perfil, temas curados) só no frontend, com mocks + playground dev e um documento-guia para backend/painel.

**Architecture:** Evolução do motor atual "classes CSS + custom properties inline": cada item de catálogo vira classe (`bg-*`, `btn-*`, `hover-*`, `size-*`, `font-*`, `avatar-*`) em arquivos novos sob `src/styles/page-theme/`; valores livres do dono (cores, degradês, URLs, véu) viram custom properties inline montadas por `themeStyle()` em `src/utils/theme.ts`. Todos os campos novos são opcionais com default = comportamento atual (regressão zero).

**Tech Stack:** React 19 + Vite + TypeScript, CSS puro com tokens (sem UI framework, sem CSS-in-JS), Google Fonts. **Zero dependências novas.**

**Spec:** `docs/superpowers/specs/2026-07-07-personalizacao-pagina-publica-design.md` — fonte de verdade para valores exatos.

## Global Constraints

- **Só a página pública**: pode tocar `PageRenderer` e filhos (`LinkCard`, `LinkGroup`, `LinksColumn`, `ProfileHeader`), `src/utils/theme.ts`, `src/types/page.ts`, `src/api/client.ts` (fallback de mock), `src/data/`, `src/styles/page-theme/` (novo), `index.css`, `index.html` (fontes), `App.tsx` (só a rota dev), `themes.css` (só adições). **Proibido**: `src/styles/admin.css`, `src/styles/marketing.css`, `src/styles/mkt-tokens.css`, componentes do painel (`src/components/admin/`, `src/pages/admin/`), site de marketing (`src/components/marketing/`, `src/pages/marketing/`), `backend/`. Nenhum token ou classe existente muda de valor.
- Todos os campos novos de tema/link/grupo são **opcionais**; ausentes ⇒ página renderiza idêntica a hoje.
- Zero dependências novas (`package.json` não muda).
- Copy/comentários/nomes de UI em **pt-BR**; commits convencionais em pt-BR.
- Contraste AA (≥ 4.5:1) automático via `src/utils/contrast.ts` — nunca hardcodar cores de texto sobre cor livre do dono.
- URLs de imagem: só `http/https` (helper `urlSegura`); imagem quebrada degrada sem quebrar layout (`onError`).
- `prefers-reduced-motion: reduce`: fundos animados congelam (`animation: none` explícito em loops infinitos); a regra global de `tokens.css` já zera durações.
- **Verificação = `npm run build` + `npm run lint`** (em `frontend/`; não há test runner). `npm run build` roda `tsc -b` — é também o type check.
- Rota `/dev/temas` só existe em dev (`import.meta.env.DEV`); o bundle de produção não pode conter o playground.

## Estrutura de arquivos

| Arquivo | Papel | Task |
|---|---|---|
| `frontend/src/types/page.ts` | Tipos novos (modifica) | 1 |
| `frontend/src/utils/contrast.ts` | Utilitários WCAG (cria) | 1 |
| `frontend/src/utils/svgPatterns.ts` | Data-URIs SVG parametrizados (cria) | 2 |
| `frontend/src/data/themeCatalog.ts` | Catálogo: degradês, sólidos, temas curados (cria) | 2 |
| `frontend/src/utils/theme.ts` | `themeClassName` + `themeStyle` (reescreve) | 3 |
| `frontend/src/styles/page-theme/backgrounds.css` | Fundos (cria) | 3 |
| `frontend/src/components/PageRenderer/PageRenderer.tsx` | Camadas de fundo/capa (modifica) | 3 |
| `frontend/src/index.css` | @imports novos (modifica) | 3–8 |
| `frontend/src/styles/page-theme/buttons.css` | Botões (cria) | 4 |
| `frontend/src/styles/themes.css` | `.shape-pilula` (adição) | 4 |
| `frontend/src/components/LinkCard/LinkCard.css` | `--card-text` (modifica) | 4 |
| `frontend/index.html` | Famílias novas no link Google Fonts (modifica) | 5 |
| `frontend/src/styles/page-theme/fonts.css` | 5 pares novos (cria) | 5 |
| `frontend/src/components/LinkCard/LinkCard.tsx` | Apresentações com imagem (reescreve) | 6 |
| `frontend/src/styles/page-theme/link-media.css` | Miniatura/post/imagem-cheia (cria) | 6 |
| `frontend/src/components/GradeLinks/GradeLinks.tsx` + `.css` | Grade de grupo (cria) | 7 |
| `frontend/src/components/LinkGroup/LinkGroup.tsx` | Delegação p/ grade (modifica) | 7 |
| `frontend/src/components/LinksColumn/LinksColumn.tsx` | Caule ignora grades (modifica) | 7 |
| `frontend/src/styles/page-theme/profile.css` | Avatar/moldura/capa (cria) | 8 |
| `frontend/src/data/mocks/` (`mockSolar.ts`, `mockDoceAmanha.ts`, `mockAtelie.ts`, `index.ts`) | Mocks novos (cria) | 9 |
| `frontend/src/api/client.ts` | Fallback por slug (modifica) | 9 |

> **Nota de pré-voo (2026-07-07):** `mockCafeJardim` **não é modificado** — ele é consumido por `src/components/marketing/PhoneMockup.tsx` (site de marketing), então alterá-lo mudaria o marketing, o que a restrição proíbe. As apresentações de link com imagem são demonstradas só nos mocks novos + playground.
| `frontend/src/pages/dev/ThemePlayground.tsx` + `.css` | Playground (cria) | 10 |
| `frontend/src/App.tsx` | Rota dev condicional (modifica) | 10 |
| `docs/personalizacao-pagina.md` | Guia backend/painel (cria) | 11 |
| `docs/proximos-passos.md` | Item de roadmap (modifica) | 11 |

---

### Task 1: Tipos novos + utilitários de contraste

**Files:**
- Modify: `frontend/src/types/page.ts`
- Create: `frontend/src/utils/contrast.ts`

**Interfaces:**
- Consumes: nada (fundação).
- Produces: tipos `ButtonStyle`, `ButtonHover`, `ButtonSize`, `AvatarShape`, `BackgroundKind`, `PageBackground`, `PageCover`, `PageTheme` estendido, `LinkItem.imageUrl/appearance`, `LinkGroupData.layout`; funções `hexToRgb(hex): [number,number,number] | null`, `isHex(hex): boolean`, `luminance(hex): number`, `contrastRatio(a, b): number`, `readableTextColor(bg): string`, `mixHex(a, b, t): string`, `ensureReadable(fg, bg, min?): string`, constantes `TINTA_ESCURA = '#1f2a22'`, `TINTA_CLARA = '#f4f6f1'`.

- [ ] **Step 1: Estender `frontend/src/types/page.ts`**

Substituir o bloco do topo (linhas 3–14, dos type aliases até `PageTheme`) por:

```ts
export type ThemePreset = 'mata' | 'noite' | 'areia' | 'ipe';
export type ButtonShape = 'arredondado' | 'folha' | 'reto' | 'pilula';
export type FontPair =
  | 'organico'
  | 'classico'
  | 'moderno'
  | 'editorial'
  | 'amigavel'
  | 'impacto'
  | 'tecnico'
  | 'elegante';
export type ButtonStyle =
  | 'cartao'
  | 'cheio'
  | 'contorno'
  | 'sombra-dura'
  | 'vidro'
  | 'flutuante'
  | 'degrade';
export type ButtonHover = 'elevar' | 'encher' | 'brilho' | 'pressionar';
export type ButtonSize = 'compacto' | 'medio' | 'confortavel';
export type AvatarShape = 'circulo' | 'quadrado' | 'folha';

export type BackgroundKind =
  | 'solido'
  | 'degrade'
  | 'degrade-custom'
  | 'textura'
  | 'botanico'
  | 'animado'
  | 'imagem';

export interface PageBackground {
  type: BackgroundKind;
  /** Cor base: o sólido em si; a base tingida de texturas/botânicos; o fallback sob imagem/animado. */
  cor?: string;
  /** Id de catálogo: degradê pronto, textura, botânico ou animado (ver themeCatalog.ts). */
  estilo?: string;
  /** Degradê custom / respira: 2 ou 3 cores hex. */
  cores?: string[];
  /** Degradê custom: ângulo em graus (0|45|90|135|180|225|270|315) ou 'radial'. */
  direcao?: number | 'radial';
  /** Fundo de imagem (http/https). */
  imagemUrl?: string;
  /** Opacidade do véu escuro sobre a imagem, 0–70 (%). Default 30. */
  veu?: number;
}

export interface PageCover {
  type: 'cor' | 'degrade' | 'imagem';
  cor?: string;
  /** 2 cores, degradê 135°. */
  cores?: string[];
  imagemUrl?: string;
}

export interface PageTheme {
  // ——— existentes, semântica inalterada ———
  preset: ThemePreset;
  accentColor: string;
  buttonShape: ButtonShape;
  fontPair: FontPair;
  showStem: boolean;
  livingTheme: boolean;
  // ——— novos, todos opcionais (ausentes = página de hoje) ———
  background?: PageBackground;
  buttonStyle?: ButtonStyle;
  buttonHover?: ButtonHover;
  buttonSize?: ButtonSize;
  /** 2ª cor do estilo de botão 'degrade'. Default: accentColor clareada 30%. */
  accentColor2?: string;
  cardColor?: string;
  cardTextColor?: string;
  textColor?: string;
  avatarShape?: AvatarShape;
  avatarFrame?: boolean;
  cover?: PageCover;
  /** Id do tema curado aplicado — rastreio para o painel futuro; o renderer ignora. */
  namedTheme?: string;
}
```

Em `LinkItem`, adicionar após `badge?: string | null;`:

```ts
  /** Imagem do link (http/https). */
  imageUrl?: string | null;
  /** Apresentação do link. Default 'padrao' (cartão atual). */
  appearance?: 'padrao' | 'miniatura' | 'post' | 'destaque';
```

Em `LinkGroupData`, adicionar após `collapsible: boolean;`:

```ts
  /** Default 'lista'. Grades ignoram o appearance individual dos links e ficam fora do Caule. */
  layout?: 'lista' | 'grade-2' | 'grade-3';
```

- [ ] **Step 2: Criar `frontend/src/utils/contrast.ts`**

```ts
/*
 * Utilitários de contraste WCAG 2.x — funções puras, sem dependências.
 * Garantem o AA automático da página pública: texto calculado para qualquer
 * cor livre do dono, e correção mínima de cores ilegíveis.
 */

/** Tinta escura padrão do produto (quase-mata) — par da TINTA_CLARA. */
export const TINTA_ESCURA = '#1f2a22';
/** Tinta clara padrão (quase-névoa). Uma das duas sempre passa AA sobre qualquer cor. */
export const TINTA_CLARA = '#f4f6f1';

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = hex.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function isHex(hex: string): boolean {
  return hexToRgb(hex) !== null;
}

function canal(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** Luminância relativa WCAG (0 = preto, 1 = branco). Hex inválido conta como preto. */
export function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return 0.2126 * canal(rgb[0]) + 0.7152 * canal(rgb[1]) + 0.0722 * canal(rgb[2]);
}

/** Razão de contraste WCAG entre duas cores (1–21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/** A tinta (escura ou clara) mais legível sobre o fundo dado. */
export function readableTextColor(bg: string): string {
  return contrastRatio(TINTA_ESCURA, bg) >= contrastRatio(TINTA_CLARA, bg)
    ? TINTA_ESCURA
    : TINTA_CLARA;
}

/** Mistura linear em RGB: t=0 → a, t=1 → b. */
export function mixHex(a: string, b: string, t: number): string {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  if (!ra || !rb) return a;
  const mix = ra.map((c, i) => Math.round(c + (rb[i] - c) * t));
  return `#${mix.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Devolve `fg` se já for legível sobre `bg`; senão aproxima `fg` do preto ou
 * do branco (o que ajudar) em passos de 15% até passar. Último recurso: a
 * tinta padrão legível — nunca devolve cor reprovada.
 */
export function ensureReadable(fg: string, bg: string, min = 4.5): string {
  if (!isHex(fg) || !isHex(bg)) return readableTextColor(bg);
  const alvo = luminance(bg) > 0.35 ? '#000000' : '#ffffff';
  let c = fg;
  for (let i = 0; i < 12; i++) {
    if (contrastRatio(c, bg) >= min) return c;
    c = mixHex(c, alvo, 0.15);
  }
  return readableTextColor(bg);
}
```

- [ ] **Step 3: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: build OK (tsc não reclama — campos novos são opcionais), lint sem erros novos.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/types/page.ts frontend/src/utils/contrast.ts
git commit -m "feat(frontend): tipos do tema expandido e utilitários de contraste WCAG"
```

### Task 2: Padrões SVG + catálogo de tema

**Files:**
- Create: `frontend/src/utils/svgPatterns.ts`
- Create: `frontend/src/data/themeCatalog.ts`

**Interfaces:**
- Consumes: `PageTheme` (Task 1).
- Produces: `papelPattern(): string`, `folhasPattern(tinta: string): string`, `raminhosPattern(tinta: string, acento: string): string`, `floresPattern(acento: string): string` (todas devolvem `url("data:image/svg+xml,…")`); `DEGRADES_PRONTOS: GradientePronto[]` (`{ id, nome, css, base, tinta }`), `SUGESTOES_SOLIDOS: string[]` (24), `TEXTURAS`, `BOTANICOS`, `ANIMADOS`, `DIRECOES_DEGRADE`, `TEMAS_CURADOS: TemaCurado[]` (`{ id, nome, theme: Partial<PageTheme> }`), `aplicarTemaCurado(base: PageTheme, curado: TemaCurado): PageTheme`.

- [ ] **Step 1: Criar `frontend/src/utils/svgPatterns.ts`**

```ts
/*
 * Padrões de fundo em SVG data-URI, com as cores do tema interpoladas.
 * Gerados em TS (e não em CSS) porque data-URIs não aceitam custom properties.
 */

function svgUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Ruído de papel — neutro, funciona sobre qualquer cor base. */
export function papelPattern(): string {
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='120' height='120' filter='url(#n)' opacity='0.06'/></svg>`,
  );
}

/** Folhas-amêndoa espalhadas (o shape do galho v5), tingidas pela tinta legível. */
export function folhasPattern(tinta: string): string {
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><g fill='${tinta}' opacity='0.30'><path d='M20 22 Q28 10 36 22 Q28 34 20 22z' transform='rotate(28 28 22)'/><path d='M64 66 Q72 54 80 66 Q72 78 64 66z' transform='rotate(-40 72 66)'/><path d='M70 14 Q76 5 82 14 Q76 23 70 14z' transform='rotate(75 76 14)'/><path d='M14 72 Q20 63 26 72 Q20 81 14 72z' transform='rotate(-15 20 72)'/></g></svg>`,
  );
}

/** Caules finos curvos + flores-ponto no acento. */
export function raminhosPattern(tinta: string, acento: string): string {
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='110' height='110'><g stroke='${tinta}' stroke-width='1.4' fill='none' opacity='0.20'><path d='M18 90 Q26 66 22 46 Q20 34 26 24'/><path d='M22 58 Q32 54 36 44'/><path d='M78 100 Q88 80 84 62'/></g><g fill='${acento}' opacity='0.35'><circle cx='26' cy='22' r='2.4'/><circle cx='37' cy='43' r='1.8'/><circle cx='84' cy='60' r='2.2'/></g></svg>`,
  );
}

/** Constelação de flores-ponto no acento. */
export function floresPattern(acento: string): string {
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><g fill='${acento}' opacity='0.30'><circle cx='20' cy='24' r='3'/><circle cx='30' cy='18' r='1.8'/><circle cx='26' cy='30' r='1.4'/><circle cx='86' cy='78' r='3'/><circle cx='95' cy='72' r='1.7'/><circle cx='92' cy='86' r='1.4'/><circle cx='60' cy='45' r='1.6'/></g></svg>`,
  );
}
```

- [ ] **Step 2: Criar `frontend/src/data/themeCatalog.ts`**

```ts
import type { PageTheme } from '../types/page';

/*
 * Catálogo de personalização da página pública — fonte única dos ids e valores
 * que o painel (futuro) e o backend (futuro) vão validar/exibir.
 * Ver docs/personalizacao-pagina.md.
 */

export interface GradientePronto {
  id: string;
  nome: string;
  css: string;
  /** Primeira parada — usada como --color-bg de fallback. */
  base: string;
  /** Tinta legível pré-verificada AA contra as duas paradas. */
  tinta: 'clara' | 'escura';
}

export const DEGRADES_PRONTOS: GradientePronto[] = [
  { id: 'ipe-ao-sol', nome: 'Ipê ao sol', css: 'linear-gradient(165deg, #ffe9a7, #e2557b)', base: '#ffe9a7', tinta: 'escura' },
  { id: 'mata-funda', nome: 'Mata funda', css: 'linear-gradient(180deg, #14281e, #3e6b4f)', base: '#14281e', tinta: 'clara' },
  { id: 'madrugada', nome: 'Madrugada', css: 'linear-gradient(160deg, #0f1b33, #4a3b78)', base: '#0f1b33', tinta: 'clara' },
  { id: 'cerrado', nome: 'Cerrado', css: 'linear-gradient(150deg, #e8734a, #f3c862)', base: '#e8734a', tinta: 'escura' },
  { id: 'praia', nome: 'Praia', css: 'linear-gradient(175deg, #a7d8d0, #f5efd9)', base: '#a7d8d0', tinta: 'escura' },
  { id: 'orquidea', nome: 'Orquídea', css: 'linear-gradient(140deg, #5b2a86, #d64570)', base: '#5b2a86', tinta: 'clara' },
  { id: 'ceu-limpo', nome: 'Céu limpo', css: 'linear-gradient(180deg, #7fc8f8, #f9f7f3)', base: '#7fc8f8', tinta: 'escura' },
  { id: 'brasa', nome: 'Brasa', css: 'linear-gradient(160deg, #1c0f0f, #8c2f39)', base: '#1c0f0f', tinta: 'clara' },
];

/** 24 sugestões de cor sólida (o dono também pode escolher qualquer cor livre). */
export const SUGESTOES_SOLIDOS: string[] = [
  // claros
  '#ffffff', '#f1f4ec', '#f5f1e8', '#fbf0f4', '#ffe9ec', '#fdf3d8', '#e4f0e8', '#dceef7', '#ece5f9', '#fde8d7',
  // vivos
  '#e63946', '#f4a261', '#f3c862', '#2a9d8f', '#2bb673', '#457b9d', '#7b2cbf', '#d8517e',
  // escuros
  '#1f3327', '#111c15', '#0f1b33', '#2d1420', '#1a1a2e', '#101010',
];

export const TEXTURAS = ['pontinhos', 'grade', 'listras', 'ondas', 'papel'] as const;
export const BOTANICOS = ['folhas', 'raminhos', 'flores'] as const;
export const ANIMADOS = ['aurora', 'respira'] as const;
export const DIRECOES_DEGRADE = [0, 45, 90, 135, 180, 225, 270, 315, 'radial'] as const;

export interface TemaCurado {
  id: string;
  nome: string;
  theme: Partial<PageTheme>;
}

/** 10 combos completos — porta de entrada da personalização no painel futuro. */
export const TEMAS_CURADOS: TemaCurado[] = [
  {
    id: 'jardim',
    nome: 'Jardim',
    theme: {
      namedTheme: 'jardim',
      preset: 'mata',
      accentColor: '#d8517e',
      buttonShape: 'arredondado',
      fontPair: 'organico',
      buttonStyle: 'cartao',
      buttonHover: 'elevar',
    },
  },
  {
    id: 'serrado',
    nome: 'Serrado',
    theme: {
      namedTheme: 'serrado',
      background: { type: 'degrade', estilo: 'cerrado' },
      buttonStyle: 'sombra-dura',
      buttonShape: 'reto',
      buttonHover: 'pressionar',
      fontPair: 'impacto',
      accentColor: '#1f3327',
      cardColor: '#fdfbf3',
    },
  },
  {
    id: 'vitrine',
    nome: 'Vitrine',
    theme: {
      namedTheme: 'vitrine',
      background: { type: 'degrade', estilo: 'ipe-ao-sol' },
      buttonStyle: 'vidro',
      buttonShape: 'pilula',
      buttonHover: 'elevar',
      fontPair: 'moderno',
      accentColor: '#e2557b',
    },
  },
  {
    id: 'neon-tropical',
    nome: 'Neon Tropical',
    theme: {
      namedTheme: 'neon-tropical',
      background: { type: 'solido', cor: '#101010' },
      buttonStyle: 'degrade',
      buttonShape: 'pilula',
      buttonHover: 'brilho',
      fontPair: 'moderno',
      accentColor: '#2bb673',
      accentColor2: '#d8517e',
    },
  },
  {
    id: 'papelaria',
    nome: 'Papelaria',
    theme: {
      namedTheme: 'papelaria',
      background: { type: 'textura', estilo: 'papel', cor: '#f3f0e1' },
      buttonStyle: 'sombra-dura',
      buttonShape: 'folha',
      buttonHover: 'pressionar',
      fontPair: 'organico',
      accentColor: '#d8517e',
      cardColor: '#ffffff',
    },
  },
  {
    id: 'madrugada',
    nome: 'Madrugada',
    theme: {
      namedTheme: 'madrugada',
      background: { type: 'degrade', estilo: 'madrugada' },
      buttonStyle: 'vidro',
      buttonShape: 'arredondado',
      buttonHover: 'elevar',
      fontPair: 'editorial',
      accentColor: '#c9b8f0',
    },
  },
  {
    id: 'picnic',
    nome: 'Picnic',
    theme: {
      namedTheme: 'picnic',
      background: { type: 'textura', estilo: 'listras', cor: '#fdf3d8' },
      buttonStyle: 'flutuante',
      buttonShape: 'arredondado',
      buttonHover: 'elevar',
      fontPair: 'amigavel',
      accentColor: '#e8734a',
    },
  },
  {
    id: 'orquidea',
    nome: 'Orquídea',
    theme: {
      namedTheme: 'orquidea',
      background: { type: 'degrade', estilo: 'orquidea' },
      buttonStyle: 'contorno',
      buttonShape: 'pilula',
      buttonHover: 'encher',
      fontPair: 'elegante',
      accentColor: '#ffd9e8',
    },
  },
  {
    id: 'caderno',
    nome: 'Caderno',
    theme: {
      namedTheme: 'caderno',
      background: { type: 'textura', estilo: 'grade', cor: '#eef4fb' },
      buttonStyle: 'contorno',
      buttonShape: 'reto',
      buttonHover: 'encher',
      fontPair: 'tecnico',
      accentColor: '#0f1b33',
    },
  },
  {
    id: 'mata-alta',
    nome: 'Mata Alta',
    theme: {
      namedTheme: 'mata-alta',
      background: { type: 'botanico', estilo: 'raminhos', cor: '#1f3327' },
      buttonStyle: 'cheio',
      buttonShape: 'folha',
      buttonHover: 'brilho',
      fontPair: 'organico',
      accentColor: '#d8517e',
    },
  },
];

/**
 * Aplica um tema curado sobre o tema atual: zera os campos opcionais (para o
 * combo valer por inteiro) e preserva o que é do dono (stem, tema vivo).
 */
export function aplicarTemaCurado(base: PageTheme, curado: TemaCurado): PageTheme {
  return {
    preset: base.preset,
    accentColor: base.accentColor,
    buttonShape: 'arredondado',
    fontPair: 'organico',
    showStem: base.showStem,
    livingTheme: base.livingTheme,
    buttonStyle: 'cartao',
    buttonHover: 'elevar',
    buttonSize: 'medio',
    ...curado.theme,
  };
}
```

- [ ] **Step 3: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: OK. (`themeCatalog`/`svgPatterns` ainda não são importados — se o lint reclamar de export não usado, ignore: são consumidos na Task 3.)

- [ ] **Step 4: Commit**

```bash
git add frontend/src/utils/svgPatterns.ts frontend/src/data/themeCatalog.ts
git commit -m "feat(frontend): catálogo de temas e padrões SVG da página pública"
```

### Task 3: Motor de tema — `theme.ts`, `backgrounds.css`, camadas no `PageRenderer`

**Files:**
- Rewrite: `frontend/src/utils/theme.ts`
- Create: `frontend/src/styles/page-theme/backgrounds.css`
- Modify: `frontend/src/components/PageRenderer/PageRenderer.tsx`
- Modify: `frontend/src/index.css`

**Interfaces:**
- Consumes: tipos da Task 1; `contrast.ts`; `svgPatterns.ts`; `DEGRADES_PRONTOS` da Task 2.
- Produces: `themeClassName(theme: PageTheme): string` (agora emite também `btn-*`, `hover-*`, `size-*`, `bg-*`, `bg-estilo-*`, `avatar-*`, `avatar-moldura`, `ramo-page--com-capa`) e `themeStyle(theme: PageTheme): CSSProperties` (**substitui** `themeAccentStyle` — o único consumidor é o `PageRenderer`, atualizado nesta task). Custom properties emitidas: `--color-accent`, `--color-accent-2`, `--color-bg`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-focus-ring`, `--color-bg-elevated`, `--card-text`, `--page-bg-image`, `--page-tinta`, `--page-listra`, `--page-reforco`, `--page-bg-media`, `--page-veu`, `--btn-vidro-text`, `--btn-grad-0`, `--btn-grad-1`, `--cover-cor`, `--cover-media`.

- [ ] **Step 1: Reescrever `frontend/src/utils/theme.ts`**

```ts
import type { CSSProperties } from 'react';
import type { PageBackground, PageCover, PageTheme } from '../types/page';
import {
  contrastRatio,
  ensureReadable,
  isHex,
  mixHex,
  readableTextColor,
  TINTA_CLARA,
  TINTA_ESCURA,
} from './contrast';
import { DEGRADES_PRONTOS } from '../data/themeCatalog';
import { floresPattern, folhasPattern, papelPattern, raminhosPattern } from './svgPatterns';

/** Cor de fundo efetiva de cada preset (themes.css) — base dos cálculos de contraste. */
const PRESET_BASE: Record<PageTheme['preset'], string> = {
  mata: '#f1f4ec',
  noite: '#111c15',
  areia: '#f5f1e8',
  ipe: '#fbf0f4',
};

const DEGRADE_FALLBACK = ['#ffe9a7', '#e2557b'];

/** Só http/https vira estilo — qualquer outro esquema é ignorado. */
function urlSegura(url: string | undefined): string | null {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  return url.replace(/"/g, '%22');
}

function corValida(cor: string | undefined, fallback: string): string {
  return cor && isHex(cor) ? cor : fallback;
}

/** Monta as classes do motor de tema a partir das preferências do dono da página. */
export function themeClassName(theme: PageTheme): string {
  const classes = [
    'ramo-page',
    `theme-${theme.preset}`,
    `shape-${theme.buttonShape}`,
    `font-${theme.fontPair}`,
    `btn-${theme.buttonStyle ?? 'cartao'}`,
    `hover-${theme.buttonHover ?? 'elevar'}`,
    `size-${theme.buttonSize ?? 'medio'}`,
  ];
  const bg = theme.background;
  if (bg) {
    classes.push(`bg-${bg.type}`);
    if (bg.estilo && (bg.type === 'textura' || bg.type === 'botanico' || bg.type === 'animado')) {
      classes.push(`bg-estilo-${bg.estilo}`);
    }
  }
  if (theme.avatarShape && theme.avatarShape !== 'circulo') classes.push(`avatar-${theme.avatarShape}`);
  if (theme.avatarFrame) classes.push('avatar-moldura');
  if (theme.cover) classes.push('ramo-page--com-capa');
  return classes.join(' ');
}

function aplicarTexto(texto: string, vars: Record<string, string>) {
  vars['--color-text'] = texto;
  vars['--color-text-muted'] = `color-mix(in srgb, ${texto} 62%, transparent)`;
  vars['--color-border'] = `color-mix(in srgb, ${texto} 25%, transparent)`;
  vars['--color-focus-ring'] = texto;
}

/** Devolve a base sólida representativa e a cor de texto calculada (ou null p/ manter o preset). */
function aplicarFundo(
  bg: PageBackground,
  acento: string,
  vars: Record<string, string>,
): { base: string; texto: string | null } {
  switch (bg.type) {
    case 'solido': {
      const cor = corValida(bg.cor, '#f1f4ec');
      vars['--color-bg'] = cor;
      return { base: cor, texto: readableTextColor(cor) };
    }
    case 'degrade': {
      const preset = DEGRADES_PRONTOS.find((g) => g.id === bg.estilo) ?? DEGRADES_PRONTOS[0];
      vars['--page-bg-image'] = preset.css;
      vars['--color-bg'] = preset.base;
      return { base: preset.base, texto: preset.tinta === 'clara' ? TINTA_CLARA : TINTA_ESCURA };
    }
    case 'degrade-custom': {
      const cores = (bg.cores ?? []).filter(isHex).slice(0, 3);
      const paradas = cores.length >= 2 ? cores : DEGRADE_FALLBACK;
      const dir = bg.direcao ?? 180;
      vars['--page-bg-image'] =
        dir === 'radial'
          ? `radial-gradient(circle at 50% 20%, ${paradas.join(', ')})`
          : `linear-gradient(${dir}deg, ${paradas.join(', ')})`;
      vars['--color-bg'] = paradas[0];
      const media = paradas.reduce((acc, c) => mixHex(acc, c, 0.5));
      const texto = readableTextColor(media);
      // Reforço de legibilidade: se alguma parada reprovar AA, um véu de 18% cobre o degradê.
      if (paradas.some((c) => contrastRatio(texto, c) < 4.5)) {
        vars['--page-reforco'] =
          texto === TINTA_CLARA ? 'rgba(10, 14, 12, 0.18)' : 'rgba(255, 255, 255, 0.18)';
      }
      return { base: media, texto };
    }
    case 'textura': {
      const cor = corValida(bg.cor, '#f1f4ec');
      const tinta = readableTextColor(cor);
      vars['--color-bg'] = cor;
      vars['--page-tinta'] = tinta;
      if (bg.estilo === 'papel') vars['--page-bg-image'] = papelPattern();
      if (bg.estilo === 'listras') vars['--page-listra'] = mixHex(cor, tinta, 0.08);
      return { base: cor, texto: tinta };
    }
    case 'botanico': {
      const cor = corValida(bg.cor, '#e4f0e8');
      const tinta = readableTextColor(cor);
      vars['--color-bg'] = cor;
      vars['--page-bg-image'] =
        bg.estilo === 'raminhos'
          ? raminhosPattern(tinta, acento)
          : bg.estilo === 'flores'
            ? floresPattern(acento)
            : folhasPattern(tinta);
      return { base: cor, texto: tinta };
    }
    case 'animado': {
      if (bg.estilo === 'respira') {
        const cores = (bg.cores ?? []).filter(isHex).slice(0, 3);
        const paradas = cores.length >= 2 ? cores : DEGRADE_FALLBACK;
        vars['--page-bg-image'] = `linear-gradient(130deg, ${paradas.join(', ')})`;
        vars['--color-bg'] = paradas[0];
        const media = paradas.reduce((acc, c) => mixHex(acc, c, 0.5));
        return { base: media, texto: readableTextColor(media) };
      }
      // aurora
      const cor = corValida(bg.cor, '#101c2e');
      vars['--color-bg'] = cor;
      return { base: cor, texto: readableTextColor(cor) };
    }
    case 'imagem': {
      const cor = corValida(bg.cor, '#1a1a1a');
      vars['--color-bg'] = cor;
      const url = urlSegura(bg.imagemUrl);
      if (url) {
        vars['--page-bg-media'] = `url("${url}")`;
        const veu = Math.min(Math.max(bg.veu ?? 30, 0), 70);
        vars['--page-veu'] = String(veu / 100);
      }
      // Com véu escuro obrigatório (e fallback escuro), o texto é sempre claro.
      return { base: '#1a1a1a', texto: TINTA_CLARA };
    }
  }
}

/** Escurece uma cor até o texto branco passar AA sobre ela (botão degradê). */
function ajustarParaTextoBranco(cor: string): string {
  let c = cor;
  for (let i = 0; i < 10 && contrastRatio('#ffffff', c) < 4.5; i++) {
    c = mixHex(c, '#000000', 0.12);
  }
  return c;
}

function aplicarCapa(cover: PageCover, acento: string, vars: Record<string, string>) {
  if (cover.type === 'imagem') {
    const url = urlSegura(cover.imagemUrl);
    if (url) vars['--cover-media'] = `url("${url}")`;
    vars['--cover-cor'] = corValida(cover.cor, acento);
  } else if (cover.type === 'degrade') {
    const cores = (cover.cores ?? []).filter(isHex);
    const [c0, c1] =
      cores.length >= 2 ? [cores[0], cores[1]] : [acento, mixHex(acento, '#ffffff', 0.35)];
    vars['--cover-cor'] = `linear-gradient(135deg, ${c0}, ${c1})`;
  } else {
    vars['--cover-cor'] = corValida(cover.cor, acento);
  }
}

/** Estilo inline com todas as custom properties livres do tema do dono. */
export function themeStyle(theme: PageTheme): CSSProperties {
  const vars: Record<string, string> = {};
  const acento = corValida(theme.accentColor, '#d8517e');
  if (theme.accentColor) vars['--color-accent'] = acento;
  const acento2 = corValida(theme.accentColor2, mixHex(acento, '#ffffff', 0.3));
  vars['--color-accent-2'] = acento2;

  let basePagina = PRESET_BASE[theme.preset] ?? PRESET_BASE.mata;
  let textoPagina: string | null = null;

  if (theme.background) {
    const r = aplicarFundo(theme.background, acento, vars);
    basePagina = r.base;
    textoPagina = r.texto;
  }
  if (theme.textColor && isHex(theme.textColor)) {
    textoPagina = ensureReadable(theme.textColor, basePagina);
  }
  if (textoPagina) aplicarTexto(textoPagina, vars);

  // Cartão de link: cor livre + texto sempre legível sobre ela.
  if (theme.cardColor && isHex(theme.cardColor)) {
    vars['--color-bg-elevated'] = theme.cardColor;
    vars['--card-text'] =
      theme.cardTextColor && isHex(theme.cardTextColor)
        ? ensureReadable(theme.cardTextColor, theme.cardColor)
        : readableTextColor(theme.cardColor);
  } else if (theme.cardTextColor && isHex(theme.cardTextColor)) {
    // Cartão do preset é claro (#fff / próximo) — corrige contra branco.
    vars['--card-text'] = ensureReadable(theme.cardTextColor, '#ffffff');
  }

  // Botão vidro: tinta legível do fundo por trás do blur.
  if (theme.buttonStyle === 'vidro') {
    vars['--btn-vidro-text'] =
      theme.background?.type === 'imagem' ? TINTA_CLARA : readableTextColor(basePagina);
  }

  // Botão degradê: as duas paradas precisam segurar texto branco.
  if (theme.buttonStyle === 'degrade') {
    vars['--btn-grad-0'] = ajustarParaTextoBranco(acento);
    vars['--btn-grad-1'] = ajustarParaTextoBranco(acento2);
  }

  if (theme.cover) aplicarCapa(theme.cover, acento, vars);

  return vars as CSSProperties;
}
```

- [ ] **Step 2: Criar `frontend/src/styles/page-theme/backgrounds.css`**

```css
/*
 * Ramo — Fundos da página pública.
 * Classes bg-* aplicadas no .ramo-page pelo themeClassName(); os valores
 * livres (cores, degradês, imagem, véu) chegam por custom properties inline
 * montadas em themeStyle(). Sem fundo escolhido, vale o preset (themes.css).
 */

.bg-solido {
  background-color: var(--color-bg);
}

.bg-degrade,
.bg-degrade-custom {
  background-color: var(--color-bg);
  background-image: var(--page-bg-image);
}

/* Reforço de legibilidade do degradê custom (véu fixo, decidido em themeStyle). */
.bg-degrade-custom::before {
  content: '';
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background: var(--page-reforco, transparent);
}

/* ——— Texturas (tinta = --page-tinta, calculada legível sobre --color-bg) ——— */

.bg-textura {
  background-color: var(--color-bg);
}

.bg-estilo-pontinhos {
  background-image: radial-gradient(
    color-mix(in srgb, var(--page-tinta) 22%, transparent) 1.3px,
    transparent 1.3px
  );
  background-size: 14px 14px;
}

.bg-estilo-grade {
  background-image:
    linear-gradient(color-mix(in srgb, var(--page-tinta) 12%, transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--page-tinta) 12%, transparent) 1px, transparent 1px);
  background-size: 22px 22px;
}

.bg-estilo-listras {
  background-image: repeating-linear-gradient(
    -45deg,
    transparent 0 12px,
    var(--page-listra) 12px 24px
  );
}

.bg-estilo-ondas {
  background-image: radial-gradient(
    circle at 50% 130%,
    transparent 58%,
    color-mix(in srgb, var(--page-tinta) 7%, transparent) 58% 62%,
    transparent 62% 72%,
    color-mix(in srgb, var(--page-tinta) 7%, transparent) 72% 76%,
    transparent 76%
  );
  background-size: 90px 60px;
}

.bg-estilo-papel,
.bg-botanico {
  background-color: var(--color-bg);
  background-image: var(--page-bg-image);
}

/* ——— Fundos com camada própria (imagem e aurora) ——— */

.ramo-bg-media {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}

.bg-imagem {
  background-color: var(--color-bg);
}

.bg-imagem .ramo-bg-media {
  background: var(--page-bg-media, none) center / cover no-repeat;
}

.bg-imagem .ramo-bg-media::after {
  content: '';
  position: absolute;
  inset: 0;
  background: rgb(10 14 12 / var(--page-veu, 0.3));
}

.bg-animado {
  background-color: var(--color-bg);
}

.bg-estilo-aurora .ramo-bg-media::before,
.bg-estilo-aurora .ramo-bg-media::after {
  content: '';
  position: absolute;
  inset: -30%;
  border-radius: 50%;
  filter: blur(28px);
}

.bg-estilo-aurora .ramo-bg-media::before {
  background: radial-gradient(
    circle at 35% 35%,
    color-mix(in srgb, var(--color-accent) 55%, transparent),
    transparent 60%
  );
  animation: ramo-aurora-1 9s ease-in-out infinite;
}

.bg-estilo-aurora .ramo-bg-media::after {
  background: radial-gradient(
    circle at 65% 60%,
    color-mix(in srgb, var(--color-secondary) 50%, transparent),
    transparent 60%
  );
  animation: ramo-aurora-2 11s ease-in-out infinite;
}

@keyframes ramo-aurora-1 {
  0%,
  100% {
    transform: translate(-18%, -12%) scale(1);
  }
  50% {
    transform: translate(6%, 10%) scale(1.25);
  }
}

@keyframes ramo-aurora-2 {
  0%,
  100% {
    transform: translate(20%, 16%) scale(1.1);
  }
  50% {
    transform: translate(-8%, -6%) scale(0.9);
  }
}

.bg-estilo-respira {
  background-image: var(--page-bg-image);
  background-size: 260% 260%;
  animation: ramo-respira 12s ease-in-out infinite;
}

@keyframes ramo-respira {
  0%,
  100% {
    background-position: 0% 30%;
  }
  50% {
    background-position: 100% 70%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bg-estilo-respira,
  .bg-estilo-aurora .ramo-bg-media::before,
  .bg-estilo-aurora .ramo-bg-media::after {
    animation: none;
  }
}
```

- [ ] **Step 3: Atualizar `frontend/src/components/PageRenderer/PageRenderer.tsx`**

Trocar o import de `themeAccentStyle` por `themeStyle`:

```ts
import { themeClassName, themeStyle } from '../../utils/theme';
```

E o JSX do contêiner raiz passa a ser (a capa `ramo-cover` ganha CSS na Task 8; sem CSS ela é um `div` vazio inofensivo):

```tsx
  const { theme } = data;
  const bg = theme.background;
  const temCamadaMedia = bg?.type === 'imagem' || (bg?.type === 'animado' && bg.estilo === 'aurora');

  function handleOpenLink(link: LinkItem) {
    onOpenLink?.(link);
  }

  return (
    <div
      className={themeClassName(theme)}
      style={themeStyle(theme)}
      data-living={livingEnabled ? (livingPeriod ?? undefined) : undefined}
    >
      {temCamadaMedia ? <div className="ramo-bg-media" aria-hidden="true" /> : null}
      <div className="ramo-bg-veil" aria-hidden="true" />
      {theme.cover ? (
        <div
          className={`ramo-cover${theme.cover.type === 'imagem' ? ' ramo-cover--imagem' : ''}`}
          aria-hidden="true"
        />
      ) : null}
      <div className="ramo-column">
```

(o restante do JSX — `ProfileHeader`, `OpenNowBadge`, `LinksColumn`, utilities, `SocialIcons`, `Footer` — não muda.)

- [ ] **Step 4: Registrar o CSS em `frontend/src/index.css`**

```css
@import './styles/tokens.css';
@import './styles/themes.css';
@import './styles/page-theme/backgrounds.css';
```

- [ ] **Step 5: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: OK. `themeAccentStyle` não existe mais e nenhum arquivo o referencia (único consumidor era o PageRenderer).

Regressão manual rápida: `npm run dev`, abrir `http://localhost:5173/cafejardim` — página idêntica a antes (mock não define campos novos).

- [ ] **Step 6: Commit**

```bash
git add frontend/src/utils/theme.ts frontend/src/styles/page-theme/backgrounds.css frontend/src/components/PageRenderer/PageRenderer.tsx frontend/src/index.css
git commit -m "feat(frontend): motor de tema expandido — fundos, contraste automático e camadas"
```

### Task 4: Botões — estilos, hovers, tamanhos, pílula

**Files:**
- Create: `frontend/src/styles/page-theme/buttons.css`
- Modify: `frontend/src/styles/themes.css` (adição no bloco "Forma do botão")
- Modify: `frontend/src/components/LinkCard/LinkCard.css` (linha `color: var(--color-text);`)
- Modify: `frontend/src/index.css`

**Interfaces:**
- Consumes: classes `btn-*`/`hover-*`/`size-*` e vars `--btn-vidro-text`, `--btn-grad-0/1`, `--card-text`, `--color-accent-2` (Task 3).
- Produces: aparência final dos cartões de link para todas as combinações; `.shape-pilula`.

- [ ] **Step 1: Adicionar em `frontend/src/styles/themes.css`**, após `.shape-reto`:

```css
.shape-pilula {
  --radius-link: 999px;
}
```

- [ ] **Step 2: Em `frontend/src/components/LinkCard/LinkCard.css`**, trocar a linha `color: var(--color-text);` do seletor `.link-card` por:

```css
  color: var(--card-text, var(--color-text));
```

- [ ] **Step 3: Criar `frontend/src/styles/page-theme/buttons.css`**

```css
/*
 * Ramo — Estilos de botão da página pública.
 * Duas dimensões independentes (btn-* = preenchimento, shape-* = contorno em
 * themes.css) + hover-* + size-*. btn-cartao e hover-elevar são os defaults e
 * coincidem com o comportamento base de LinkCard.css.
 */

/* ——— Estilos de preenchimento ——— */

.btn-cheio .link-card {
  background: var(--color-accent);
  border-color: transparent;
  color: var(--color-accent-contrast);
}

.btn-contorno .link-card {
  background: transparent;
  border: 1.8px solid var(--color-text);
  color: var(--color-text);
}

.btn-contorno .link-card:hover {
  background: var(--color-text);
  border-color: var(--color-text);
  color: var(--color-bg);
}

.btn-sombra-dura .link-card {
  border: 1.8px solid var(--color-text);
  box-shadow: 4px 4px 0 var(--color-accent);
}

.btn-vidro .link-card {
  background: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.45);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  color: var(--btn-vidro-text, var(--color-text));
}

.btn-vidro .link-card:hover {
  background: rgba(255, 255, 255, 0.34);
}

@supports not (backdrop-filter: blur(10px)) {
  .btn-vidro .link-card {
    background: rgba(255, 255, 255, 0.38);
  }
}

.btn-flutuante .link-card {
  border-color: transparent;
  box-shadow: 0 6px 18px color-mix(in srgb, var(--color-text) 16%, transparent);
}

.btn-flutuante .link-card:hover {
  box-shadow: 0 10px 24px color-mix(in srgb, var(--color-text) 22%, transparent);
}

.btn-degrade .link-card {
  background: linear-gradient(
    120deg,
    var(--btn-grad-0, var(--color-accent)),
    var(--btn-grad-1, var(--color-accent-2))
  );
  border-color: transparent;
  color: #ffffff;
}

.btn-degrade .link-card:hover {
  filter: saturate(1.15);
}

/* ——— Animações de hover/toque ——— */

.hover-elevar .link-card:hover,
.hover-elevar .link-card:active {
  transform: translateY(-2px);
}

.hover-encher .link-card {
  position: relative;
  z-index: 0;
  overflow: hidden;
}

.hover-encher .link-card::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: var(--color-accent);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 300ms var(--ease-out);
}

.hover-encher .link-card:hover::before,
.hover-encher .link-card:focus-visible::before,
.hover-encher .link-card:active::before {
  transform: scaleX(1);
}

.hover-encher .link-card:hover,
.hover-encher .link-card:focus-visible,
.hover-encher .link-card:active {
  color: var(--color-accent-contrast);
  border-color: var(--color-accent);
}

.hover-brilho .link-card {
  position: relative;
  overflow: hidden;
}

.hover-brilho .link-card::after {
  content: '';
  position: absolute;
  top: 0;
  left: -80%;
  width: 45%;
  height: 100%;
  background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.55), transparent);
  transform: skewX(-18deg);
  transition: left 500ms ease;
}

.hover-brilho .link-card:hover::after,
.hover-brilho .link-card:active::after {
  left: 130%;
}

.hover-pressionar .link-card:hover,
.hover-pressionar .link-card:active {
  transform: translate(2px, 2px);
  box-shadow: 2px 2px 0 var(--color-accent);
}

/* ——— Tamanhos ——— */

.size-compacto .link-card {
  padding: 12px 14px;
  font-size: 0.9rem;
}

.size-confortavel .link-card {
  padding: 20px;
  font-size: 1.0625rem;
}
```

Nota: `hover-elevar` sobrepõe o `translateY(-1px)` base de `LinkCard.css` (mesma propriedade, especificidade maior). `hover-pressionar` idem — o `transform` único substitui o base. Com reduced-motion, a regra global de `tokens.css` zera as transições — os hovers viram mudança instantânea de cor, sem loop.

- [ ] **Step 4: Registrar em `frontend/src/index.css`** (após backgrounds.css):

```css
@import './styles/page-theme/buttons.css';
```

- [ ] **Step 5: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: OK. `npm run dev` + `/cafejardim`: visual inalterado (defaults `btn-cartao`/`hover-elevar`/`size-medio` reproduzem o comportamento atual — hover sobe 2px em vez de 1px, único delta aceito pelo spec §5.3).

- [ ] **Step 6: Commit**

```bash
git add frontend/src/styles/page-theme/buttons.css frontend/src/styles/themes.css frontend/src/components/LinkCard/LinkCard.css frontend/src/index.css
git commit -m "feat(frontend): estilos, hovers e tamanhos de botão + forma pílula"
```

---

### Task 5: Tipografia — 5 pares novos

**Files:**
- Modify: `frontend/index.html` (linha 17, URL do Google Fonts)
- Create: `frontend/src/styles/page-theme/fonts.css`
- Modify: `frontend/src/index.css`

**Interfaces:**
- Consumes: classes `font-*` emitidas por `themeClassName` (nomes da Task 1: `editorial`, `amigavel`, `impacto`, `tecnico`, `elegante`).
- Produces: os 5 pares renderizáveis (os 3 atuais seguem em `themes.css`).

- [ ] **Step 1: Trocar o `href` do Google Fonts em `frontend/index.html`** pelo valor abaixo (famílias atuais + `Playfair Display`, `Lora`, `Baloo 2`, `Nunito`, `IBM Plex Sans`, `Cormorant Garamond`, `Jost`; `Archivo`/`Archivo Black`/`Space Mono` já estavam):

```html
    <link
      href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=Instrument+Sans:wght@400;500&family=Spline+Sans+Mono:wght@400;500&family=Fraunces:wght@400;600&family=Inter:wght@400;500&family=Space+Grotesk:wght@500;700&family=Archivo+Black&family=Archivo:wght@400;600;700&family=Instrument+Serif:ital@1&family=Space+Mono:wght@400;700&family=Playfair+Display:wght@600&family=Lora:wght@400&family=Baloo+2:wght@600&family=Nunito:wght@400;600&family=IBM+Plex+Sans:wght@400&family=Cormorant+Garamond:wght@600&family=Jost:wght@400&display=swap"
      rel="stylesheet"
    />
```

- [ ] **Step 2: Criar `frontend/src/styles/page-theme/fonts.css`**

```css
/*
 * Ramo — Pares tipográficos novos da página pública.
 * Os três pares originais (organico, classico, moderno) seguem em themes.css.
 */

.font-editorial {
  --font-display: 'Playfair Display', Georgia, serif;
  --font-body: 'Lora', Georgia, serif;
}

.font-amigavel {
  --font-display: 'Baloo 2', system-ui, sans-serif;
  --font-body: 'Nunito', system-ui, sans-serif;
}

.font-impacto {
  --font-display: 'Archivo Black', system-ui, sans-serif;
  --font-body: 'Archivo', system-ui, sans-serif;
}

/* Impacto grita: o nome vai para caixa alta (Archivo Black não tem pesos além do 400). */
.font-impacto .profile-header__name {
  font-weight: 400;
  text-transform: uppercase;
  letter-spacing: -0.01em;
}

.font-tecnico {
  --font-display: 'Space Mono', ui-monospace, Consolas, monospace;
  --font-body: 'IBM Plex Sans', system-ui, sans-serif;
}

.font-elegante {
  --font-display: 'Cormorant Garamond', Georgia, serif;
  --font-body: 'Jost', system-ui, sans-serif;
}
```

- [ ] **Step 3: Registrar em `frontend/src/index.css`** (após buttons.css):

```css
@import './styles/page-theme/fonts.css';
```

- [ ] **Step 4: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: OK.

- [ ] **Step 5: Commit**

```bash
git add frontend/index.html frontend/src/styles/page-theme/fonts.css frontend/src/index.css
git commit -m "feat(frontend): cinco pares tipográficos novos na página pública"
```

### Task 6: Links com imagem — miniatura, post, imagem cheia

**Files:**
- Rewrite: `frontend/src/components/LinkCard/LinkCard.tsx`
- Create: `frontend/src/styles/page-theme/link-media.css`
- Modify: `frontend/src/index.css`

**Interfaces:**
- Consumes: `LinkItem.imageUrl`/`appearance` (Task 1).
- Produces: as apresentações `padrao` (inalterada), `miniatura`, `post`, `destaque` (classe `link-card--imagem-cheia`; o nome evita colisão com `link-card--destaque`, que é o highlight existente). Props e `ref` do `LinkCard` **não mudam** — `LinkGroup`/`LinksColumn` continuam funcionando.

- [ ] **Step 1: Reescrever `frontend/src/components/LinkCard/LinkCard.tsx`**

```tsx
import { forwardRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { LinkItem } from '../../types/page';
import './LinkCard.css';

interface LinkCardProps {
  link: LinkItem;
  isOpenNow: boolean;
  index: number;
  onOpen: (link: LinkItem) => void;
}

/** Um cartão de link — o "nó" que o Caule conecta. */
export const LinkCard = forwardRef<HTMLDivElement, LinkCardProps>(function LinkCard(
  { link, isOpenNow, index, onOpen },
  ref,
) {
  // Imagem quebrada: qualquer apresentação degrada para o cartão padrão.
  const [imagemFalhou, setImagemFalhou] = useState(false);
  const highlightActive = link.highlighted && (!link.highlightOnlyWhenOpen || isOpenNow);
  const style = { '--stagger-i': index } as CSSProperties;
  const temImagem = Boolean(link.imageUrl) && !imagemFalhou;
  const apresentacao = temImagem ? (link.appearance ?? 'padrao') : 'padrao';
  const classeBase = `link-card${highlightActive ? ' link-card--destaque' : ''}`;

  if (apresentacao === 'post') {
    return (
      <div ref={ref} className="link-card-slot" style={style}>
        <a
          className={`${classeBase} link-card--post`}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOpen(link)}
        >
          <img
            className="link-card__capa"
            src={link.imageUrl!}
            alt=""
            loading="lazy"
            onError={() => setImagemFalhou(true)}
          />
          <span className="link-card__rodape">
            <span className="link-card__title">{link.title}</span>
            {link.badge ? <span className="link-card__badge">{link.badge}</span> : null}
          </span>
        </a>
      </div>
    );
  }

  if (apresentacao === 'destaque') {
    return (
      <div ref={ref} className="link-card-slot" style={style}>
        <a
          className={`${classeBase} link-card--imagem-cheia`}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOpen(link)}
        >
          <img
            className="link-card__fundo"
            src={link.imageUrl!}
            alt=""
            loading="lazy"
            onError={() => setImagemFalhou(true)}
          />
          <span className="link-card__veu-imagem" aria-hidden="true" />
          <span className="link-card__title">{link.title}</span>
          {link.badge ? <span className="link-card__badge">{link.badge}</span> : null}
        </a>
      </div>
    );
  }

  return (
    <div ref={ref} className="link-card-slot" style={style}>
      <a
        className={classeBase}
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => onOpen(link)}
      >
        {apresentacao === 'miniatura' ? (
          <img
            className="link-card__thumb"
            src={link.imageUrl!}
            alt=""
            loading="lazy"
            onError={() => setImagemFalhou(true)}
          />
        ) : link.emoji ? (
          <span className="link-card__emoji" aria-hidden="true">
            {link.emoji}
          </span>
        ) : null}
        <span className="link-card__title">{link.title}</span>
        {link.badge ? <span className="link-card__badge">{link.badge}</span> : null}
      </a>
    </div>
  );
});
```

- [ ] **Step 2: Criar `frontend/src/styles/page-theme/link-media.css`**

```css
/*
 * Ramo — Links com imagem: miniatura no cartão, cartão-post e imagem cheia.
 * A classe link-card--imagem-cheia corresponde ao appearance 'destaque'
 * (link-card--destaque já é o highlight histórico).
 */

/* ——— Miniatura ——— */

.link-card__thumb {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  object-fit: cover;
  flex-shrink: 0;
}

.size-compacto .link-card__thumb {
  width: 36px;
  height: 36px;
}

/* ——— Cartão-post ——— */

.link-card--post {
  flex-direction: column;
  align-items: stretch;
  padding: 0;
  overflow: hidden;
}

.link-card--post .link-card__capa {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}

.link-card--post .link-card__rodape {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 12px 16px;
}

.link-card--post .link-card__title {
  white-space: normal;
}

/* ——— Imagem cheia (appearance 'destaque') ——— */

.link-card--imagem-cheia {
  position: relative;
  min-height: 92px;
  align-items: flex-end;
  overflow: hidden;
  padding: 12px 16px;
}

.link-card--imagem-cheia .link-card__fundo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.link-card--imagem-cheia .link-card__veu-imagem {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 30%, rgba(0, 0, 0, 0.62));
}

.link-card--imagem-cheia .link-card__title {
  position: relative;
  flex: none;
  max-width: 100%;
  white-space: normal;
  color: #ffffff;
  font-weight: 700;
}

.link-card--imagem-cheia .link-card__badge {
  position: relative;
}
```

- [ ] **Step 3: Registrar em `frontend/src/index.css`** (após fonts.css):

```css
@import './styles/page-theme/link-media.css';
```

- [ ] **Step 4: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: OK. `/cafejardim` inalterado (mock ainda sem `imageUrl`).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/LinkCard/LinkCard.tsx frontend/src/styles/page-theme/link-media.css frontend/src/index.css
git commit -m "feat(frontend): links com imagem — miniatura, cartão-post e imagem cheia"
```

---

### Task 7: Grade de grupo + Caule ignora grades

**Files:**
- Create: `frontend/src/components/GradeLinks/GradeLinks.tsx`
- Create: `frontend/src/components/GradeLinks/GradeLinks.css`
- Modify: `frontend/src/components/LinkGroup/LinkGroup.tsx`
- Modify: `frontend/src/components/LinksColumn/LinksColumn.tsx`

**Interfaces:**
- Consumes: `LinkGroupData.layout` (Task 1); `onOpenLink: (link: LinkItem) => void`.
- Produces: `GradeLinks({ links: LinkItem[]; colunas: 2 | 3; onOpenLink })`. Grupos `grade-*` não registram nós no Caule.

- [ ] **Step 1: Criar `frontend/src/components/GradeLinks/GradeLinks.tsx`**

```tsx
import { useState } from 'react';
import type { LinkItem } from '../../types/page';
import './GradeLinks.css';

interface GradeLinksProps {
  links: LinkItem[];
  colunas: 2 | 3;
  onOpenLink: (link: LinkItem) => void;
}

function Celula({ link, onOpen }: { link: LinkItem; onOpen: (l: LinkItem) => void }) {
  const [falhou, setFalhou] = useState(false);
  const temImagem = Boolean(link.imageUrl) && !falhou;

  return (
    <a
      className={`grade-links__celula${temImagem ? '' : ' grade-links__celula--sem-imagem'}`}
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => onOpen(link)}
    >
      {temImagem ? (
        <img src={link.imageUrl!} alt="" loading="lazy" onError={() => setFalhou(true)} />
      ) : link.emoji ? (
        <span className="grade-links__emoji" aria-hidden="true">
          {link.emoji}
        </span>
      ) : null}
      <span className="grade-links__titulo">{link.title}</span>
    </a>
  );
}

/** Grupo em grade de imagens (layout 'grade-2'/'grade-3') — mini-feed. Fica fora do Caule. */
export function GradeLinks({ links, colunas, onOpenLink }: GradeLinksProps) {
  return (
    <div className={`grade-links grade-links--${colunas}`}>
      {links.map((link) => (
        <Celula key={link.id} link={link} onOpen={onOpenLink} />
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Criar `frontend/src/components/GradeLinks/GradeLinks.css`**

```css
.grade-links {
  display: grid;
  gap: 8px;
  /* alinha com os cartões, que vivem em slots com padding-left --space-6 */
  padding-left: var(--space-6);
}

.grade-links--2 {
  grid-template-columns: repeat(2, 1fr);
}

.grade-links--3 {
  grid-template-columns: repeat(3, 1fr);
}

.grade-links__celula {
  position: relative;
  display: flex;
  align-items: flex-end;
  aspect-ratio: 1;
  padding: 8px;
  border-radius: var(--radius-link);
  overflow: hidden;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  text-decoration: none;
}

.grade-links__celula img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform var(--dur-base) var(--ease-out);
}

.grade-links__celula:hover img {
  transform: scale(1.06);
}

.grade-links__celula:focus-visible {
  outline: 2px solid var(--color-focus-ring);
  outline-offset: 2px;
}

.grade-links__titulo {
  position: relative;
  width: 100%;
  font-size: 0.75rem;
  font-weight: 600;
  color: #ffffff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.grade-links__celula--sem-imagem {
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.grade-links__celula--sem-imagem .grade-links__titulo {
  color: var(--card-text, var(--color-text));
  text-shadow: none;
  text-align: center;
  white-space: normal;
}

.grade-links__emoji {
  position: relative;
  font-size: 1.4rem;
}

@media (prefers-reduced-motion: reduce) {
  .grade-links__celula:hover img {
    transform: none;
  }
}
```

- [ ] **Step 3: Em `frontend/src/components/LinkGroup/LinkGroup.tsx`**, importar a grade e delegar o corpo. Adicionar o import:

```ts
import { GradeLinks } from '../GradeLinks/GradeLinks';
```

Dentro do componente, antes do `return`, adicionar:

```ts
  const layout = group.layout ?? 'lista';
```

E trocar o `<div className="link-group__list">…</div>` por:

```tsx
          {layout === 'lista' ? (
            <div className="link-group__list">
              {group.links.map((link, i) => (
                <LinkCard
                  key={link.id}
                  link={link}
                  isOpenNow={isOpenNow}
                  index={startIndex + i}
                  onOpen={onOpenLink}
                  ref={(el) => registerNode(link.id, el)}
                />
              ))}
            </div>
          ) : (
            <GradeLinks
              links={group.links}
              colunas={layout === 'grade-2' ? 2 : 3}
              onOpenLink={onOpenLink}
            />
          )}
```

- [ ] **Step 4: Em `frontend/src/components/LinksColumn/LinksColumn.tsx`**, o Caule só considera grupos em lista. Trocar a linha do `orderedIds` por:

```ts
  // Grupos em grade ficam fora do Caule — só cartões em lista são medidos/conectados.
  const orderedIds = groups
    .filter((g) => (g.layout ?? 'lista') === 'lista')
    .flatMap((g) => g.links.map((l) => l.id));
```

- [ ] **Step 5: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: OK. `/cafejardim` inalterado (nenhum grupo do mock define `layout`).

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/GradeLinks frontend/src/components/LinkGroup/LinkGroup.tsx frontend/src/components/LinksColumn/LinksColumn.tsx
git commit -m "feat(frontend): grupos em grade de imagens fora do Caule"
```

---

### Task 8: Perfil — avatar, moldura e capa

**Files:**
- Create: `frontend/src/styles/page-theme/profile.css`
- Modify: `frontend/src/index.css`

**Interfaces:**
- Consumes: classes `avatar-quadrado`, `avatar-folha`, `avatar-moldura`, `ramo-page--com-capa`, `ramo-cover`, `ramo-cover--imagem` e vars `--cover-cor`, `--cover-media` (tudo já emitido pela Task 3).
- Produces: CSS das formas de avatar, moldura e capa. Nenhum TSX muda nesta task.

- [ ] **Step 1: Criar `frontend/src/styles/page-theme/profile.css`**

```css
/*
 * Ramo — Perfil: formas de avatar, moldura e capa.
 * As classes vêm de themeClassName(); --cover-* de themeStyle().
 */

.avatar-quadrado .profile-header__avatar {
  border-radius: 20px;
}

/* Eco da forma-folha dos botões. */
.avatar-folha .profile-header__avatar {
  border-radius: 36% 10% 36% 10%;
}

/* Anel de 3px no acento, afastado 3px (o vão usa a cor do fundo da página). */
.avatar-moldura .profile-header__avatar {
  border: none;
  box-shadow:
    0 0 0 3px var(--color-bg),
    0 0 0 6px var(--color-accent);
}

/* ——— Capa ——— */

.ramo-cover {
  position: relative;
  z-index: 1;
  height: 120px;
  width: 100%;
  background: var(--cover-cor, var(--color-accent));
}

.ramo-cover--imagem::before {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--cover-media, none) center / cover no-repeat;
}

.ramo-cover--imagem::after {
  content: '';
  position: absolute;
  inset: 0;
  background: rgb(10 14 12 / 0.25);
}

/* O avatar (88px) sobrepõe a metade inferior da capa. */
.ramo-page--com-capa .ramo-column {
  margin-top: -44px;
}

.ramo-page--com-capa .profile-header {
  padding-top: 0;
}
```

- [ ] **Step 2: Registrar em `frontend/src/index.css`** (após link-media.css):

```css
@import './styles/page-theme/profile.css';
```

- [ ] **Step 3: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: OK. `/cafejardim` inalterado (sem `cover`/`avatarShape` no mock).

- [ ] **Step 4: Commit**

```bash
git add frontend/src/styles/page-theme/profile.css frontend/src/index.css
git commit -m "feat(frontend): formas de avatar, moldura e capa na página pública"
```

### Task 9: Mocks de demonstração + fallback por slug

**Files:**
- Create: `frontend/src/data/mocks/mockSolar.ts`, `frontend/src/data/mocks/mockDoceAmanha.ts`, `frontend/src/data/mocks/mockAtelie.ts`, `frontend/src/data/mocks/index.ts`
- Modify: `frontend/src/api/client.ts`

**Interfaces:**
- Consumes: `PublicPageData` completo (Tasks 1–8).
- Produces: `MOCKS: Record<string, PublicPageData>` com os slugs `cafejardim`, `solar`, `doceamanha`, `atelie`; `fetchPublicPage` cai no mock do slug pedido (ou no Café Jardim).

- [ ] **Step 1: NÃO modificar `frontend/src/data/mockCafeJardim.ts` — mantê-lo intocado**

`mockCafeJardim` é consumido também por `src/components/marketing/PhoneMockup.tsx`, que renderiza os grupos do mock via `PageRenderer` no site de marketing (a home mostra 4 desses mockups). Adicionar `imageUrl`/`appearance` ao mock mudaria os mockups de celular do marketing — proibido pela restrição "apenas a página pública, nada mais". Portanto o mock permanece **intocado**: é a régua de regressão (layout clássico) e a fonte do PhoneMockup. As apresentações de link com imagem (miniatura, post, destaque) e as grades são demonstradas apenas nos mocks novos (`solar`, `doceamanha`, `atelie`) e no playground `/dev/temas`. Nenhuma edição neste passo — seguir para o Step 2.

- [ ] **Step 2: Criar `frontend/src/data/mocks/mockSolar.ts`**

```ts
import type { PublicPageData } from '../../types/page';

/** Banda de indie tropical — demonstra o tema Neon Tropical, grade 3 colunas e capa em degradê. */
export const mockSolar: PublicPageData = {
  slug: 'solar',
  displayName: 'Solar',
  bio: 'Indie tropical de Recife. Novo single "Maré Alta" em todas as plataformas.',
  avatarUrl: null,
  theme: {
    preset: 'noite',
    accentColor: '#2bb673',
    accentColor2: '#d8517e',
    buttonShape: 'pilula',
    fontPair: 'moderno',
    showStem: false,
    livingTheme: false,
    namedTheme: 'neon-tropical',
    background: { type: 'solido', cor: '#101010' },
    buttonStyle: 'degrade',
    buttonHover: 'brilho',
    cover: { type: 'degrade', cores: ['#2bb673', '#d8517e'] },
  },
  openNow: { enabled: false, open: false, label: '', timezone: 'America/Recife' },
  pix: { enabled: false, keyType: '', key: '', merchantName: '' },
  vcard: { enabled: false, phone: '', email: '' },
  social: [
    { platform: 'instagram', url: 'https://instagram.com/solarbanda' },
    { platform: 'youtube', url: 'https://youtube.com/@solarbanda' },
    { platform: 'tiktok', url: 'https://tiktok.com/@solarbanda' },
  ],
  groups: [
    {
      id: 'grupo-agora',
      title: null,
      collapsible: false,
      links: [
        {
          id: 'link-single',
          title: 'Ouça "Maré Alta"',
          url: 'https://open.spotify.com/artist/solar',
          emoji: '🌊',
          highlighted: true,
          highlightOnlyWhenOpen: false,
          badge: 'novo',
          imageUrl: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=800&q=60',
          appearance: 'post',
        },
        {
          id: 'link-ingressos',
          title: 'Ingressos — turnê Maré Alta',
          url: 'https://solarbanda.com.br/turne',
          emoji: '🎫',
          highlighted: false,
          highlightOnlyWhenOpen: false,
          badge: null,
        },
      ],
    },
    {
      id: 'grupo-clipes',
      title: 'Clipes',
      collapsible: false,
      layout: 'grade-3',
      links: [
        {
          id: 'clipe-1',
          title: 'Maré Alta',
          url: 'https://youtube.com/watch?v=solar1',
          emoji: null,
          highlighted: false,
          highlightOnlyWhenOpen: false,
          badge: null,
          imageUrl: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400&q=60',
        },
        {
          id: 'clipe-2',
          title: 'Quintal',
          url: 'https://youtube.com/watch?v=solar2',
          emoji: null,
          highlighted: false,
          highlightOnlyWhenOpen: false,
          badge: null,
          imageUrl: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=400&q=60',
        },
        {
          id: 'clipe-3',
          title: 'Vento Sul',
          url: 'https://youtube.com/watch?v=solar3',
          emoji: null,
          highlighted: false,
          highlightOnlyWhenOpen: false,
          badge: null,
          imageUrl: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=400&q=60',
        },
        {
          id: 'clipe-4',
          title: 'Ao vivo no Marco Zero',
          url: 'https://youtube.com/watch?v=solar4',
          emoji: null,
          highlighted: false,
          highlightOnlyWhenOpen: false,
          badge: null,
          imageUrl: 'https://images.unsplash.com/photo-1429962714451-bb934ecdc4ec?w=400&q=60',
        },
        {
          id: 'clipe-5',
          title: 'Acústico',
          url: 'https://youtube.com/watch?v=solar5',
          emoji: null,
          highlighted: false,
          highlightOnlyWhenOpen: false,
          badge: null,
          imageUrl: 'https://images.unsplash.com/photo-1524368535928-5b5e00ddc76b?w=400&q=60',
        },
        {
          id: 'clipe-6',
          title: 'Bastidores',
          url: 'https://youtube.com/watch?v=solar6',
          emoji: '🎬',
          highlighted: false,
          highlightOnlyWhenOpen: false,
          badge: null,
        },
      ],
    },
  ],
};
```

- [ ] **Step 3: Criar `frontend/src/data/mocks/mockDoceAmanha.ts`**

```ts
import type { PublicPageData } from '../../types/page';

/** Confeitaria — demonstra o tema Vitrine (vidro sobre degradê), destaque, miniaturas e capa de imagem. */
export const mockDoceAmanha: PublicPageData = {
  slug: 'doceamanha',
  displayName: 'Doce Amanhã',
  bio: 'Confeitaria artesanal em Curitiba. Bolos de festa, doces finos e café.',
  avatarUrl: null,
  theme: {
    preset: 'ipe',
    accentColor: '#e2557b',
    buttonShape: 'pilula',
    fontPair: 'moderno',
    showStem: false,
    livingTheme: false,
    namedTheme: 'vitrine',
    background: { type: 'degrade', estilo: 'ipe-ao-sol' },
    buttonStyle: 'vidro',
    buttonHover: 'elevar',
    avatarFrame: true,
    cover: {
      type: 'imagem',
      imagemUrl: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=1200&q=60',
      cor: '#e2557b',
    },
  },
  openNow: {
    enabled: true,
    open: true,
    label: 'Aberto · fecha às 19h',
    timezone: 'America/Sao_Paulo',
  },
  pix: {
    enabled: true,
    keyType: 'EMAIL',
    key: 'pix@doceamanha.com.br',
    merchantName: 'Doce Amanhã Confeitaria',
  },
  vcard: { enabled: true, phone: '+5541988887777', email: 'oi@doceamanha.com.br' },
  social: [
    { platform: 'instagram', url: 'https://instagram.com/doceamanha' },
    { platform: 'whatsapp', url: 'https://wa.me/5541988887777' },
  ],
  groups: [
    {
      id: 'grupo-vitrine',
      title: null,
      collapsible: false,
      links: [
        {
          id: 'link-encomendas',
          title: 'Encomendas de festas ✿',
          url: 'https://doceamanha.com.br/encomendas',
          emoji: null,
          highlighted: true,
          highlightOnlyWhenOpen: false,
          badge: 'agenda aberta',
          imageUrl: 'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=800&q=60',
          appearance: 'destaque',
        },
        {
          id: 'link-cardapio',
          title: 'Cardápio da vitrine',
          url: 'https://doceamanha.com.br/cardapio',
          emoji: null,
          highlighted: false,
          highlightOnlyWhenOpen: true,
          badge: null,
          imageUrl: 'https://images.unsplash.com/photo-1486427944299-d1955d23e34d?w=200&q=60',
          appearance: 'miniatura',
        },
        {
          id: 'link-whatsapp',
          title: 'Pedir pelo WhatsApp',
          url: 'https://wa.me/5541988887777',
          emoji: '💬',
          highlighted: false,
          highlightOnlyWhenOpen: false,
          badge: null,
        },
      ],
    },
  ],
};
```

- [ ] **Step 4: Criar `frontend/src/data/mocks/mockAtelie.ts`**

```ts
import type { PublicPageData } from '../../types/page';

/** Estúdio de design — demonstra o tema Caderno (textura grade + contorno + técnico) e avatar quadrado. */
export const mockAtelie: PublicPageData = {
  slug: 'atelie',
  displayName: 'Ateliê Traço',
  bio: 'Estúdio de identidade visual e ilustração. Projetos abertos para 2026.',
  avatarUrl: null,
  theme: {
    preset: 'mata',
    accentColor: '#0f1b33',
    buttonShape: 'reto',
    fontPair: 'tecnico',
    showStem: true,
    livingTheme: false,
    namedTheme: 'caderno',
    background: { type: 'textura', estilo: 'grade', cor: '#eef4fb' },
    buttonStyle: 'contorno',
    buttonHover: 'encher',
    avatarShape: 'quadrado',
  },
  openNow: { enabled: false, open: false, label: '', timezone: 'America/Sao_Paulo' },
  pix: { enabled: false, keyType: '', key: '', merchantName: '' },
  vcard: { enabled: true, phone: '+5511977776666', email: 'contato@atelietraco.com.br' },
  social: [
    { platform: 'instagram', url: 'https://instagram.com/atelietraco' },
    { platform: 'site', url: 'https://atelietraco.com.br' },
  ],
  groups: [
    {
      id: 'grupo-trabalho',
      title: null,
      collapsible: false,
      links: [
        {
          id: 'link-portfolio',
          title: 'Últimos projetos',
          url: 'https://atelietraco.com.br/projetos',
          emoji: null,
          highlighted: true,
          highlightOnlyWhenOpen: false,
          badge: null,
          imageUrl: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?w=800&q=60',
          appearance: 'post',
        },
        {
          id: 'link-orcamento',
          title: 'Pedir um orçamento',
          url: 'https://atelietraco.com.br/orcamento',
          emoji: '✏️',
          highlighted: false,
          highlightOnlyWhenOpen: false,
          badge: null,
        },
        {
          id: 'link-processo',
          title: 'Como trabalhamos',
          url: 'https://atelietraco.com.br/processo',
          emoji: '🗂️',
          highlighted: false,
          highlightOnlyWhenOpen: false,
          badge: null,
        },
      ],
    },
  ],
};
```

- [ ] **Step 5: Criar `frontend/src/data/mocks/index.ts`**

```ts
import type { PublicPageData } from '../../types/page';
import { mockCafeJardim } from '../mockCafeJardim';
import { mockSolar } from './mockSolar';
import { mockDoceAmanha } from './mockDoceAmanha';
import { mockAtelie } from './mockAtelie';

/** Perfis de demonstração por slug — usados quando a API está fora do ar. */
export const MOCKS: Record<string, PublicPageData> = {
  [mockCafeJardim.slug]: mockCafeJardim,
  [mockSolar.slug]: mockSolar,
  [mockDoceAmanha.slug]: mockDoceAmanha,
  [mockAtelie.slug]: mockAtelie,
};
```

- [ ] **Step 6: Em `frontend/src/api/client.ts`**, trocar o import do mock e o bloco `catch`:

```ts
import { mockCafeJardim } from '../data/mockCafeJardim';
import { MOCKS } from '../data/mocks';
```

```ts
  } catch {
    // Rede indisponível, API fora do ar, JSON inválido etc. — modo demonstração.
    // Cada slug de demo tem seu perfil; desconhecidos caem no exemplo oficial.
    return { status: 'ok', data: MOCKS[slug] ?? mockCafeJardim, isMock: true };
  }
```

- [ ] **Step 7: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: OK. Com a API parada e `npm run dev`: `/cafejardim` (miniatura + post), `/solar` (fundo preto, botões degradê, grade 3, capa degradê), `/doceamanha` (degradê + vidro + destaque + capa imagem), `/atelie` (grade caderno + contorno + avatar quadrado).

- [ ] **Step 8: Commit**

```bash
git add frontend/src/data frontend/src/api/client.ts
git commit -m "feat(frontend): mocks de demonstração solar, doceamanha e atelie + fallback por slug"
```

### Task 10: Playground `/dev/temas`

**Files:**
- Create: `frontend/src/pages/dev/ThemePlayground.tsx`
- Create: `frontend/src/pages/dev/ThemePlayground.css`
- Modify: `frontend/src/App.tsx`

**Interfaces:**
- Consumes: `PageRenderer`, `MOCKS` (Task 9), `themeCatalog` (Task 2), tipos (Task 1).
- Produces: rota `/dev/temas` só em dev. `ThemePlayground` é **export default** (exigência do `lazy()`).

- [ ] **Step 1: Criar `frontend/src/pages/dev/ThemePlayground.tsx`**

```tsx
import { useState } from 'react';
import type { ReactNode } from 'react';
import type {
  AvatarShape,
  BackgroundKind,
  ButtonHover,
  ButtonShape,
  ButtonSize,
  ButtonStyle,
  FontPair,
  PageTheme,
  ThemePreset,
} from '../../types/page';
import { MOCKS } from '../../data/mocks';
import {
  ANIMADOS,
  aplicarTemaCurado,
  BOTANICOS,
  DEGRADES_PRONTOS,
  DIRECOES_DEGRADE,
  SUGESTOES_SOLIDOS,
  TEMAS_CURADOS,
  TEXTURAS,
} from '../../data/themeCatalog';
import { PageRenderer } from '../../components/PageRenderer/PageRenderer';
import './ThemePlayground.css';

/*
 * Playground de desenvolvimento (/dev/temas) — só existe em dev
 * (import.meta.env.DEV, ver App.tsx). Manipula um PageTheme completo ao vivo
 * sobre qualquer mock. Não entra no bundle de produção.
 */

const SLUGS = Object.keys(MOCKS);

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="tp-campo">
      <span>{rotulo}</span>
      {children}
    </label>
  );
}

function SelectEnum<T extends string>({
  rotulo,
  valor,
  opcoes,
  onChange,
}: {
  rotulo: string;
  valor: T;
  opcoes: readonly T[];
  onChange: (v: T) => void;
}) {
  return (
    <Campo rotulo={rotulo}>
      <select value={valor} onChange={(e) => onChange(e.target.value as T)}>
        {opcoes.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </Campo>
  );
}

export default function ThemePlayground() {
  const [slug, setSlug] = useState(SLUGS[0]);
  const [theme, setTheme] = useState<PageTheme>(MOCKS[SLUGS[0]].theme);

  const mock = MOCKS[slug];
  const bg = theme.background;

  function set<K extends keyof PageTheme>(key: K, value: PageTheme[K]) {
    setTheme((t) => ({ ...t, [key]: value }));
  }

  function setBg(patch: Partial<NonNullable<PageTheme['background']>>) {
    setTheme((t) => ({
      ...t,
      background: { type: 'solido', ...t.background, ...patch },
    }));
  }

  function trocarMock(novo: string) {
    setSlug(novo);
    setTheme(MOCKS[novo].theme);
  }

  function trocarTipoFundo(tipo: BackgroundKind | 'preset') {
    if (tipo === 'preset') {
      set('background', undefined);
      return;
    }
    const defaults: Record<BackgroundKind, PageTheme['background']> = {
      solido: { type: 'solido', cor: '#f1f4ec' },
      degrade: { type: 'degrade', estilo: 'ipe-ao-sol' },
      'degrade-custom': { type: 'degrade-custom', cores: ['#ff0080', '#7928ca'], direcao: 45 },
      textura: { type: 'textura', estilo: 'pontinhos', cor: '#f5f1e8' },
      botanico: { type: 'botanico', estilo: 'folhas', cor: '#e4f0e8' },
      animado: { type: 'animado', estilo: 'aurora', cor: '#101c2e' },
      imagem: {
        type: 'imagem',
        imagemUrl: 'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?w=1200&q=60',
        veu: 30,
      },
    };
    set('background', defaults[tipo]);
  }

  return (
    <div className="tp">
      <aside className="tp-controles">
        <h1>Playground de temas</h1>

        <section>
          <h2>Base</h2>
          <Campo rotulo="Mock">
            <select value={slug} onChange={(e) => trocarMock(e.target.value)}>
              {SLUGS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Campo>
          <div className="tp-temas">
            {TEMAS_CURADOS.map((tc) => (
              <button key={tc.id} type="button" onClick={() => setTheme(aplicarTemaCurado(theme, tc))}>
                {tc.nome}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2>Fundo</h2>
          <SelectEnum
            rotulo="Tipo"
            valor={(bg?.type ?? 'preset') as BackgroundKind | 'preset'}
            opcoes={['preset', 'solido', 'degrade', 'degrade-custom', 'textura', 'botanico', 'animado', 'imagem'] as const}
            onChange={trocarTipoFundo}
          />
          {bg?.type === 'solido' || bg?.type === 'textura' || bg?.type === 'botanico' || bg?.type === 'animado' ? (
            <Campo rotulo="Cor base">
              <input type="color" value={bg.cor ?? '#f1f4ec'} onChange={(e) => setBg({ cor: e.target.value })} />
            </Campo>
          ) : null}
          {bg?.type === 'solido' ? (
            <div className="tp-swatches">
              {SUGESTOES_SOLIDOS.map((c) => (
                <button key={c} type="button" style={{ background: c }} aria-label={c} onClick={() => setBg({ cor: c })} />
              ))}
            </div>
          ) : null}
          {bg?.type === 'degrade' ? (
            <SelectEnum
              rotulo="Degradê"
              valor={bg.estilo ?? 'ipe-ao-sol'}
              opcoes={DEGRADES_PRONTOS.map((g) => g.id)}
              onChange={(v) => setBg({ estilo: v })}
            />
          ) : null}
          {bg?.type === 'degrade-custom' || (bg?.type === 'animado' && bg.estilo === 'respira') ? (
            <>
              {(bg.cores ?? ['#ff0080', '#7928ca']).map((c, i) => (
                <Campo key={i} rotulo={`Cor ${i + 1}`}>
                  <input
                    type="color"
                    value={c}
                    onChange={(e) => {
                      const cores = [...(bg.cores ?? ['#ff0080', '#7928ca'])];
                      cores[i] = e.target.value;
                      setBg({ cores });
                    }}
                  />
                </Campo>
              ))}
              <div className="tp-temas">
                <button
                  type="button"
                  onClick={() => {
                    const cores = [...(bg.cores ?? ['#ff0080', '#7928ca'])];
                    if (cores.length < 3) cores.push('#f3c862');
                    else cores.pop();
                    setBg({ cores });
                  }}
                >
                  {(bg.cores ?? []).length < 3 ? '+ 3ª cor' : '− 3ª cor'}
                </button>
              </div>
            </>
          ) : null}
          {bg?.type === 'degrade-custom' ? (
            <SelectEnum
              rotulo="Direção"
              valor={String(bg.direcao ?? 180)}
              opcoes={DIRECOES_DEGRADE.map(String)}
              onChange={(v) => setBg({ direcao: v === 'radial' ? 'radial' : Number(v) })}
            />
          ) : null}
          {bg?.type === 'textura' ? (
            <SelectEnum rotulo="Textura" valor={bg.estilo ?? 'pontinhos'} opcoes={TEXTURAS} onChange={(v) => setBg({ estilo: v })} />
          ) : null}
          {bg?.type === 'botanico' ? (
            <SelectEnum rotulo="Padrão" valor={bg.estilo ?? 'folhas'} opcoes={BOTANICOS} onChange={(v) => setBg({ estilo: v })} />
          ) : null}
          {bg?.type === 'animado' ? (
            <SelectEnum rotulo="Animação" valor={bg.estilo ?? 'aurora'} opcoes={ANIMADOS} onChange={(v) => setBg({ estilo: v })} />
          ) : null}
          {bg?.type === 'imagem' ? (
            <>
              <Campo rotulo="URL da imagem">
                <input type="url" value={bg.imagemUrl ?? ''} onChange={(e) => setBg({ imagemUrl: e.target.value })} />
              </Campo>
              <Campo rotulo={`Véu ${bg.veu ?? 30}%`}>
                <input
                  type="range"
                  min={0}
                  max={70}
                  value={bg.veu ?? 30}
                  onChange={(e) => setBg({ veu: Number(e.target.value) })}
                />
              </Campo>
            </>
          ) : null}
        </section>

        <section>
          <h2>Botões</h2>
          <SelectEnum rotulo="Preset de cor" valor={theme.preset} opcoes={['mata', 'noite', 'areia', 'ipe'] as const satisfies readonly ThemePreset[]} onChange={(v) => set('preset', v)} />
          <SelectEnum rotulo="Forma" valor={theme.buttonShape} opcoes={['arredondado', 'pilula', 'reto', 'folha'] as const satisfies readonly ButtonShape[]} onChange={(v) => set('buttonShape', v)} />
          <SelectEnum rotulo="Estilo" valor={theme.buttonStyle ?? 'cartao'} opcoes={['cartao', 'cheio', 'contorno', 'sombra-dura', 'vidro', 'flutuante', 'degrade'] as const satisfies readonly ButtonStyle[]} onChange={(v) => set('buttonStyle', v)} />
          <SelectEnum rotulo="Hover" valor={theme.buttonHover ?? 'elevar'} opcoes={['elevar', 'encher', 'brilho', 'pressionar'] as const satisfies readonly ButtonHover[]} onChange={(v) => set('buttonHover', v)} />
          <SelectEnum rotulo="Tamanho" valor={theme.buttonSize ?? 'medio'} opcoes={['compacto', 'medio', 'confortavel'] as const satisfies readonly ButtonSize[]} onChange={(v) => set('buttonSize', v)} />
          <Campo rotulo="Acento">
            <input type="color" value={theme.accentColor || '#d8517e'} onChange={(e) => set('accentColor', e.target.value)} />
          </Campo>
          <Campo rotulo="Acento 2 (degradê)">
            <input type="color" value={theme.accentColor2 ?? '#f3c862'} onChange={(e) => set('accentColor2', e.target.value)} />
          </Campo>
        </section>

        <section>
          <h2>Fonte e cores</h2>
          <SelectEnum rotulo="Par tipográfico" valor={theme.fontPair} opcoes={['organico', 'classico', 'moderno', 'editorial', 'amigavel', 'impacto', 'tecnico', 'elegante'] as const satisfies readonly FontPair[]} onChange={(v) => set('fontPair', v)} />
          <Campo rotulo="Cor do cartão">
            <input type="color" value={theme.cardColor ?? '#ffffff'} onChange={(e) => set('cardColor', e.target.value)} />
          </Campo>
          <Campo rotulo="Texto do cartão">
            <input type="color" value={theme.cardTextColor ?? '#1f2a22'} onChange={(e) => set('cardTextColor', e.target.value)} />
          </Campo>
          <Campo rotulo="Texto da página">
            <input type="color" value={theme.textColor ?? '#1f2a22'} onChange={(e) => set('textColor', e.target.value)} />
          </Campo>
          <div className="tp-temas">
            <button type="button" onClick={() => setTheme((t) => ({ ...t, cardColor: undefined, cardTextColor: undefined, textColor: undefined }))}>
              Limpar cores livres
            </button>
          </div>
        </section>

        <section>
          <h2>Perfil</h2>
          <SelectEnum rotulo="Avatar" valor={theme.avatarShape ?? 'circulo'} opcoes={['circulo', 'quadrado', 'folha'] as const satisfies readonly AvatarShape[]} onChange={(v) => set('avatarShape', v)} />
          <Campo rotulo="Moldura">
            <input type="checkbox" checked={theme.avatarFrame ?? false} onChange={(e) => set('avatarFrame', e.target.checked)} />
          </Campo>
          <Campo rotulo="Caule">
            <input type="checkbox" checked={theme.showStem} onChange={(e) => set('showStem', e.target.checked)} />
          </Campo>
          <SelectEnum
            rotulo="Capa"
            valor={theme.cover?.type ?? 'nenhuma'}
            opcoes={['nenhuma', 'cor', 'degrade', 'imagem'] as const}
            onChange={(v) =>
              set(
                'cover',
                v === 'nenhuma'
                  ? undefined
                  : v === 'imagem'
                    ? { type: 'imagem', imagemUrl: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=1200&q=60' }
                    : v === 'degrade'
                      ? { type: 'degrade', cores: ['#2bb673', '#d8517e'] }
                      : { type: 'cor', cor: theme.accentColor || '#d8517e' },
              )
            }
          />
        </section>
      </aside>

      <main className="tp-palco">
        <PageRenderer data={{ ...mock, theme }} isMock />
      </main>
    </div>
  );
}
```

- [ ] **Step 2: Criar `frontend/src/pages/dev/ThemePlayground.css`**

```css
.tp {
  display: grid;
  grid-template-columns: 320px 1fr;
  min-height: 100vh;
}

.tp-controles {
  padding: 16px;
  border-right: 1px solid #d0d5cf;
  background: #fafbf8;
  color: #1f2a22;
  font-family: system-ui, sans-serif;
  font-size: 13px;
  overflow-y: auto;
  max-height: 100vh;
  position: sticky;
  top: 0;
}

.tp-controles h1 {
  font-size: 16px;
  margin: 0 0 12px;
}

.tp-controles h2 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  opacity: 0.6;
  margin: 18px 0 8px;
}

.tp-campo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.tp-campo select,
.tp-campo input[type='url'] {
  max-width: 180px;
  flex: 1;
}

.tp-temas {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.tp-temas button {
  font-size: 12px;
  padding: 4px 10px;
  border: 1px solid #1f2a22;
  border-radius: 999px;
  background: #fff;
  cursor: pointer;
}

.tp-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 6px 0;
}

.tp-swatches button {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: 1px solid rgba(0, 0, 0, 0.2);
  cursor: pointer;
}

.tp-palco {
  overflow-y: auto;
  max-height: 100vh;
}
```

- [ ] **Step 3: Registrar a rota em `frontend/src/App.tsx`**

Adicionar aos imports do topo:

```ts
import { lazy, Suspense } from 'react';
```

Após os imports, adicionar (o guard estático garante que o Vite elimina o chunk no build de produção):

```ts
// Playground de temas — só em desenvolvimento; não entra no bundle de produção.
const ThemePlayground = import.meta.env.DEV
  ? lazy(() => import('./pages/dev/ThemePlayground'))
  : null;
```

E antes da rota catch-all `/:slug`, adicionar:

```tsx
        {ThemePlayground ? (
          <Route
            path="/dev/temas"
            element={
              <Suspense fallback={null}>
                <ThemePlayground />
              </Suspense>
            }
          />
        ) : null}
```

- [ ] **Step 4: Verificar**

Run (em `frontend/`): `npm run build && npm run lint`
Expected: OK.

Run: `grep -ril "playground" frontend/dist/assets/ | wc -l` (Git Bash) — Expected: `0` (nada do playground no bundle).

Run: `npm run dev` e abrir `http://localhost:5173/dev/temas` — controles funcionam, temas curados aplicam, mocks trocam.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/dev frontend/src/App.tsx
git commit -m "feat(frontend): playground de temas /dev/temas (só em desenvolvimento)"
```

### Task 11: Documento-guia para backend + painel

**Files:**
- Create: `docs/personalizacao-pagina.md`
- Modify: `docs/proximos-passos.md` (um item novo na seção de próximos passos/fases)

**Interfaces:**
- Consumes: tudo (documenta o modelo final).
- Produces: o guia que a fase backend/painel vai seguir.

- [ ] **Step 1: Criar `docs/personalizacao-pagina.md`** com o conteúdo integral abaixo:

````markdown
# Personalização da página pública — guia para backend e painel

> Fase 1 (concluída): o frontend público (`PageRenderer` + motor de tema) suporta todo
> o modelo abaixo; mocks e o playground `/dev/temas` demonstram tudo. **Este documento
> orienta as fases 2 (backend) e 3 (painel).** Fonte de verdade do frontend:
> `frontend/src/types/page.ts`, `frontend/src/data/themeCatalog.ts`,
> `frontend/src/utils/theme.ts` e `frontend/src/utils/contrast.ts`.

## 1. Modelo de dados

Todos os campos novos são **opcionais**; ausentes ⇒ comportamento anterior. O backend
deve tratá-los como nullable e omiti-los (ou enviar `null`) quando não configurados.

### `theme` (PageTheme)

| Campo | Tipo | Default | Descrição |
|---|---|---|---|
| `preset` | enum `mata\|noite\|areia\|ipe` | `mata` | Existente — paleta base quando não há `background` |
| `accentColor` | hex | `#d8517e` | Existente — cor de acento |
| `buttonShape` | enum `arredondado\|folha\|reto\|pilula` | `arredondado` | **`pilula` é novo** |
| `fontPair` | enum (8 valores, ver §2) | `organico` | **5 valores novos** |
| `showStem` / `livingTheme` | boolean | — | Existentes, inalterados |
| `background` | objeto (abaixo) | ausente | Fundo da página |
| `buttonStyle` | enum `cartao\|cheio\|contorno\|sombra-dura\|vidro\|flutuante\|degrade` | `cartao` | Preenchimento do cartão de link |
| `buttonHover` | enum `elevar\|encher\|brilho\|pressionar` | `elevar` | Animação de hover/toque |
| `buttonSize` | enum `compacto\|medio\|confortavel` | `medio` | Densidade do cartão |
| `accentColor2` | hex | acento clareado 30% | 2ª cor do botão `degrade` |
| `cardColor` | hex | do preset | Fundo do cartão de link |
| `cardTextColor` | hex | calculado | Texto do cartão (corrigido p/ AA) |
| `textColor` | hex | calculado | Texto da página (corrigido p/ AA) |
| `avatarShape` | enum `circulo\|quadrado\|folha` | `circulo` | Forma do avatar |
| `avatarFrame` | boolean | `false` | Anel duplo no acento |
| `cover` | objeto (abaixo) | ausente | Capa atrás do cabeçalho |
| `namedTheme` | string (id de §3) | ausente | Tema curado aplicado — só rastreio; o renderer ignora |

### `theme.background` (PageBackground)

| Campo | Tipo | Quando se aplica |
|---|---|---|
| `type` | enum `solido\|degrade\|degrade-custom\|textura\|botanico\|animado\|imagem` | sempre |
| `cor` | hex | `solido` (a cor), `textura`/`botanico` (base tingida), `animado`/`imagem` (fallback) |
| `estilo` | id de catálogo (§2) | `degrade`, `textura`, `botanico`, `animado` |
| `cores` | array de 2–3 hex | `degrade-custom` e `animado/respira` |
| `direcao` | `0\|45\|90\|135\|180\|225\|270\|315` ou `'radial'` | `degrade-custom` (default 180) |
| `imagemUrl` | URL http/https | `imagem` |
| `veu` | inteiro 0–70 | `imagem` (default 30) — % do véu escuro |

### `theme.cover` (PageCover)

| Campo | Tipo | Descrição |
|---|---|---|
| `type` | enum `cor\|degrade\|imagem` | Tipo da capa (faixa de 120px) |
| `cor` | hex | `cor` (e fallback de `imagem`) |
| `cores` | array de 2 hex | `degrade` (135°) |
| `imagemUrl` | URL http/https | `imagem` (véu fixo de 25%) |

### `links[]` (LinkItem) e `groups[]` (LinkGroupData)

| Campo | Tipo | Default | Descrição |
|---|---|---|---|
| `link.imageUrl` | URL http/https, nullable | `null` | Imagem do link |
| `link.appearance` | enum `padrao\|miniatura\|post\|destaque` | `padrao` | Ignorado sem `imageUrl` (e quando a imagem falha, o frontend degrada p/ `padrao`) |
| `group.layout` | enum `lista\|grade-2\|grade-3` | `lista` | Grade ignora `appearance` dos links e fica fora do Caule |

## 2. Ids de catálogo (congelados — validar contra estas listas)

- **Degradês prontos** (`background.estilo` com `type: 'degrade'`): `ipe-ao-sol`,
  `mata-funda`, `madrugada`, `cerrado`, `praia`, `orquidea`, `ceu-limpo`, `brasa`.
- **Texturas**: `pontinhos`, `grade`, `listras`, `ondas`, `papel`.
- **Botânicos**: `folhas`, `raminhos`, `flores`.
- **Animados**: `aurora`, `respira`.
- **Pares tipográficos** (`fontPair`): `organico`, `classico`, `moderno`, `editorial`
  (Playfair Display + Lora), `amigavel` (Baloo 2 + Nunito), `impacto` (Archivo Black +
  Archivo), `tecnico` (Space Mono + IBM Plex Sans), `elegante` (Cormorant Garamond + Jost).
- **Sugestões de sólidos** (não é validação — o dono pode usar qualquer hex): ver
  `SUGESTOES_SOLIDOS` em `themeCatalog.ts` (24 cores).

## 3. Temas curados

Ids: `jardim`, `serrado`, `vitrine`, `neon-tropical`, `papelaria`, `madrugada`,
`picnic`, `orquidea`, `caderno`, `mata-alta`. Valores completos em `TEMAS_CURADOS`
(`frontend/src/data/themeCatalog.ts`). **Aplicar um tema curado é uma operação do
painel** (preenche os campos do `theme` de uma vez via `aplicarTemaCurado` e grava
`namedTheme`); o backend só persiste o resultado — não precisa conhecer os combos.
Se o dono ajustar qualquer campo depois, o painel deve limpar `namedTheme`.

## 4. Proposta de contrato JSON

Extensão de `GET /api/v1/public/pages/{slug}` (e do espelho no painel,
`GET/PATCH /api/v1/me/page` — mesmos nomes). Exemplo completo:

```json
{
  "theme": {
    "preset": "ipe",
    "accentColor": "#e2557b",
    "accentColor2": null,
    "buttonShape": "pilula",
    "fontPair": "moderno",
    "showStem": false,
    "livingTheme": false,
    "buttonStyle": "vidro",
    "buttonHover": "elevar",
    "buttonSize": "medio",
    "cardColor": null,
    "cardTextColor": null,
    "textColor": null,
    "avatarShape": "circulo",
    "avatarFrame": true,
    "namedTheme": "vitrine",
    "background": { "type": "degrade", "estilo": "ipe-ao-sol" },
    "cover": { "type": "imagem", "imagemUrl": "https://…", "cor": "#e2557b" }
  },
  "groups": [
    {
      "id": "…", "title": "Clipes", "collapsible": false, "layout": "grade-3",
      "links": [
        { "id": "…", "title": "Maré Alta", "url": "https://…",
          "imageUrl": "https://…", "appearance": "padrao" }
      ]
    }
  ]
}
```

No PATCH do painel, `background` e `cover` são substituídos por inteiro (objeto
completo ou `null`) — sem merge parcial de sub-objetos.

## 5. Esboço de migração de banco

**Recomendação: colunas JSONB para os objetos, colunas simples para os enums.**

```sql
-- V<N>__personalizacao_expandida.sql (PostgreSQL; H2 roda em MODE=PostgreSQL)
ALTER TABLE page_theme
  ADD COLUMN button_style   VARCHAR(16),
  ADD COLUMN button_hover   VARCHAR(16),
  ADD COLUMN button_size    VARCHAR(16),
  ADD COLUMN accent_color_2 VARCHAR(9),
  ADD COLUMN card_color     VARCHAR(9),
  ADD COLUMN card_text_color VARCHAR(9),
  ADD COLUMN text_color     VARCHAR(9),
  ADD COLUMN avatar_shape   VARCHAR(16),
  ADD COLUMN avatar_frame   BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN named_theme    VARCHAR(32),
  ADD COLUMN background     JSON,
  ADD COLUMN cover          JSON;

ALTER TABLE links
  ADD COLUMN image_url  VARCHAR(2048),
  ADD COLUMN appearance VARCHAR(16);

ALTER TABLE link_groups
  ADD COLUMN layout VARCHAR(16);
```

Trade-off considerado: colunas planas para tudo (mais fácil de indexar, porém
`background` tem forma variável por `type` — JSONB evita 7 colunas semi-vazias).
`buttonShape` ganha o valor novo `pilula` e `fontPair` os 5 novos — se houver CHECK
constraints/enums no banco ou Bean Validation com lista fechada, atualizá-los.

## 6. Mapa campo → controle do painel (seção Aparência)

| Controle | Campos | Observações |
|---|---|---|
| Galeria "Temas prontos" | todos de uma vez + `namedTheme` | Porta de entrada; cartões-preview com o nome; "ajustado" limpa `namedTheme` |
| Fundo → tipo (tabs) | `background.type` | preset/sólido/degradê/custom/textura/botânico/animado/imagem |
| Fundo → cor | `background.cor` | Color picker + 24 sugestões (`SUGESTOES_SOLIDOS`) |
| Fundo → degradê pronto | `background.estilo` | Swatches dos 8 |
| Fundo → degradê custom | `background.cores` (2–3) + `direcao` | 2 pickers + botão "3ª cor" + seletor de 8 setas/radial |
| Fundo → imagem | `background.imagemUrl` + `veu` | Input URL + slider 0–70 (upload real é fase posterior) |
| Botões | `buttonShape`, `buttonStyle`, `buttonHover`, `buttonSize`, `accentColor`, `accentColor2` | Preview ao vivo pelo `PageRenderer` já existente |
| Cores avançadas | `cardColor`, `cardTextColor`, `textColor` | Avisar que cores ilegíveis são corrigidas automaticamente |
| Tipografia | `fontPair` | 8 amostras renderizadas |
| Perfil | `avatarShape`, `avatarFrame`, `cover` | — |
| Por link | `imageUrl`, `appearance` | No editor de link existente |
| Por grupo | `layout` | No editor de grupo existente |

O preview ao vivo do painel já funciona: `adminPreviewMapper` repassa `page.theme`
inteiro; ao adicionar os campos em `MyPageResponse`, só o mapeamento explícito de
`links` (adicionar `imageUrl`/`appearance`) e `groups` (adicionar `layout`) precisa
de ajuste.

## 7. Validação (backend)

- Hex: `^#[0-9a-fA-F]{6}$` (o frontend também aceita 3 dígitos, mas o canônico é 6).
- `background.cores` / `cover.cores`: arrays de 2–3 (capa: exatamente 2) hex válidos.
- Enums: listas fechadas de §1/§2 — valor desconhecido = 400 (mensagem em pt-BR).
- `veu`: inteiro 0–70.
- `imagemUrl`/`imageUrl`: **mesma sanitização dupla dos links** (Bean Validation +
  camada de serviço, só `http`/`https`) — invariante de segurança existente do projeto.
- `direcao`: um dos 8 ângulos ou `radial`.

## 8. Segurança e LGPD

- URLs de imagem são **conteúdo do usuário** apontando para hosts arbitrários: o
  visitante faz hotlink direto (vaza IP/User-Agent para o host da imagem). Para a fase
  backend, avaliar proxy/cache de imagens (ou ao menos `img-src` explícito na CSP e
  `referrerpolicy="no-referrer"` nos `<img>` públicos).
- O Guardian (checador de links) pode ser estendido para verificar `imageUrl` com o
  **mesmo guard SSRF** existente.
- Nenhum dado novo de visitante é coletado — a personalização é toda do dono.
- Frontend já degrada imagem quebrada (`onError` → apresentação `padrao`) e ignora
  URLs de esquema não-http(s) (`urlSegura` em `theme.ts`).
````

- [ ] **Step 2: Adicionar em `docs/proximos-passos.md`**, na lista de próximos passos/fases (junto aos itens de fase 2 existentes):

```markdown
- **Personalização expandida — backend + painel**: persistir e editar o novo modelo de
  tema da página pública (fundos, botões, fontes, links com imagem, capa, temas
  curados). O contrato, a migração e o mapa de controles estão em
  `docs/personalizacao-pagina.md`; o frontend público já suporta tudo (mocks
  `/solar`, `/doceamanha`, `/atelie` e playground `/dev/temas`).
```

- [ ] **Step 3: Verificar**

Conferir que o doc cobre os 7 pontos do §12 do spec (modelo, ids, contrato JSON, migração, mapa do painel, validação, segurança/LGPD) — são as seções 1–8 acima.

- [ ] **Step 4: Commit**

```bash
git add docs/personalizacao-pagina.md docs/proximos-passos.md
git commit -m "docs: guia de personalização da página pública para backend e painel"
```

---

### Task 12: QA visual final e regressão

> Executada pelo controlador da sessão (usa o navegador via MCP chrome-devtools);
> se delegada, o subagente precisa das ferramentas de navegador.

**Files:** nenhum (só correções que a QA apontar).

- [ ] **Step 1:** `npm run build && npm run lint` em `frontend/` — passam.
- [ ] **Step 2:** Subir `npm run dev` (API desligada) e verificar em 1280×800 e 390×844:
  - `/cafejardim`: régua de regressão — layout clássico **intocado** (sem imagens nos links); Caule conectando os cartões em lista. Deve ficar pixel-idêntico ao estado pré-branch.
  - `/solar`: fundo `#101010`, botões degradê pílula com hover brilho, grade 3 colunas (célula sem imagem mostra emoji+título), capa degradê, sem Caule.
  - `/doceamanha`: degradê ipê-ao-sol, botões vidro, destaque com véu e título branco, miniatura, capa de imagem com véu, badge "agenda aberta".
  - `/atelie`: textura grade, contorno com hover encher, post, avatar quadrado, Caule presente.
  - Slug desconhecido com API fora: cai no Café Jardim (comportamento atual).
- [ ] **Step 3:** `/dev/temas`: aplicar os 10 temas curados um a um; varrer os 7 tipos de fundo, os 7 estilos × 4 formas × 4 hovers × 3 tamanhos (amostragem: cada valor ao menos uma vez), 8 fontes, avatar/moldura/capa, degradê custom com 2 e 3 cores + radial, imagem com véu 0/30/70, URL de imagem quebrada (degrada sem quebrar).
- [ ] **Step 4:** Contraste AA: no playground, para cada tema curado, medir com `getComputedStyle` (via `evaluate_script`) o par texto/fundo do nome da página e do texto do cartão e conferir razão ≥ 4.5 usando as próprias fórmulas de `contrast.ts`.
- [ ] **Step 5:** Emular `prefers-reduced-motion: reduce` (CDP) com fundo `aurora` e `respira`: sem animação, estado estático visível.
- [ ] **Step 6:** Produção: `npm run build` e conferir que `frontend/dist/` não contém o playground (`grep -ril playground frontend/dist/assets/` vazio) e que nenhum chunk novo é referenciado pela rota `/dev/temas`.
- [ ] **Step 7:** Corrigir o que falhar (commits `fix(frontend): …`) e re-verificar.

---

## Ordem e dependências

1 → 2 → 3 → 4 → 5 (5 só depende de 1) → 6 → 7 → 8 → 9 → 10 → 11 → 12.
Estritas: 3 requer 1–2; 4/6/7/8 requerem 3; 9 requer 6–8; 10 requer 9; 12 requer tudo.

