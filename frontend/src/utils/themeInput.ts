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
 * - background/cover/details são JsonNullable: `null` limpa, objeto substitui por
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
    details: t.details ?? null,
  };
}
