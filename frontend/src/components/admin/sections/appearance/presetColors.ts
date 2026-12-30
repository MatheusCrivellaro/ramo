import { DEGRADES_PRONTOS } from '../../../../data/themeCatalog';
import type { PageTheme, ThemePreset } from '../../../../types/page';

/** Cor de fundo de cada preset — espelha os temas em src/styles/themes.css. */
export const PRESET_BG: Record<ThemePreset, string> = {
  vitrine: '#FFFFFF',
  lousa: '#20322D',
  bala: '#FFE1EA',
  mata: '#F1F4EC',
  noite: '#111C15',
  areia: '#F5F1E8',
  ipe: '#FBF0F4',
};

export const PRESET_OPTIONS: { value: ThemePreset; label: string; bg: string; accent: string }[] = [
  { value: 'vitrine', label: 'Vitrine', bg: PRESET_BG.vitrine, accent: '#2340E0' },
  { value: 'lousa', label: 'Lousa', bg: PRESET_BG.lousa, accent: '#FFD166' },
  { value: 'bala', label: 'Bala', bg: PRESET_BG.bala, accent: '#C2185B' },
  { value: 'mata', label: 'Mata', bg: PRESET_BG.mata, accent: '#D8517E' },
  { value: 'noite', label: 'Noite', bg: PRESET_BG.noite, accent: '#E46E93' },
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
