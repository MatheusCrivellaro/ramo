import type { PageTheme } from '../types/page';

export const FUNDOS_PRO = ['imagem', 'animado', 'botanico', 'degrade-custom'];
export const BOTOES_PRO = ['vidro', 'degrade'];
export const CAPAS_PRO = ['imagem'];

/** Usa visual do Pro? Espelha ThemeCatalog.isPremium, do backend, que é quem decide de verdade. */
export function usesProLook(t: Partial<PageTheme>): boolean {
  return (
    FUNDOS_PRO.includes(t.background?.type ?? '') ||
    BOTOES_PRO.includes(t.buttonStyle ?? '') ||
    CAPAS_PRO.includes(t.cover?.type ?? '')
  );
}
