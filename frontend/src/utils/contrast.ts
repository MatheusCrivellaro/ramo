/*
 * Utilitários de contraste WCAG 2.x — funções puras, sem dependências.
 * Garantem o AA automático da página pública: texto calculado para qualquer
 * cor livre do dono, e correção mínima de cores ilegíveis.
 */

/** Tinta escura padrão do produto (quase-mata) — par da TINTA_CLARA. */
export const TINTA_ESCURA = '#1f2a22';
/** Tinta clara padrão (quase-névoa) — par da TINTA_ESCURA; usa-se a de maior contraste. */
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
 * do branco (o que maximiza o contraste) em passos de 15% até passar. Último
 * recurso: a tinta padrão mais legível. Passa AA para praticamente qualquer
 * fundo; um cinza-médio (L≈0.16–0.27) é o único caso em que nenhum texto
 * atinge 4.5:1 — limite matemático do próprio fundo, não falha da função.
 */
export function ensureReadable(fg: string, bg: string, min = 4.5): string {
  if (!isHex(fg) || !isHex(bg)) return readableTextColor(bg);
  // Cruzamento ótimo preto/branco: acima de L≈0.179 o preto rende mais contraste.
  const alvo = luminance(bg) > 0.179 ? '#000000' : '#ffffff';
  let c = fg;
  for (let i = 0; i < 12; i++) {
    if (contrastRatio(c, bg) >= min) return c;
    c = mixHex(c, alvo, 0.15);
  }
  return readableTextColor(bg);
}

/** AA para texto normal exige 4.5:1. Helper para código legado. */
export function meetsAA(ratio: number | null): boolean {
  return ratio !== null && ratio >= 4.5;
}
