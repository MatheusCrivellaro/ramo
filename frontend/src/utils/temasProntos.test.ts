import { describe, expect, it } from 'vitest';
import { TEMAS_CURADOS, aplicarTemaCurado, DEGRADES_PRONTOS } from '../data/themeCatalog';
import type { PageTheme } from '../types/page';
import { contrastRatio, mixHex } from './contrast';
import { themeStyle } from './theme';

const BASE: PageTheme = { preset: 'vitrine', accentColor: '#2340e0', buttonShape: 'arredondado', fontPair: 'popular', showStem: false, livingTheme: false };

describe('contraste dos temas prontos', () => {
  it.each(TEMAS_CURADOS.map((t) => [t.nome, t] as const))('%s: texto dos botões e da página', (_, tema) => {
    const completo = aplicarTemaCurado(BASE, tema);
    const v = themeStyle(completo) as Record<string, string>;
    expect(contrastRatio(v['--color-accent-contrast'], v['--color-accent'])).toBeGreaterThanOrEqual(4.5);
    if (completo.background?.type !== 'degrade') return;
    const estilo = completo.background.estilo;
    const [, r, g, b, a] = v['--page-reforco']?.match(/(\d+), (\d+), (\d+), ([\d.]+)/) ?? [];
    const veu = a ? `#${[r, g, b].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}` : '#000000';
    for (const parada of DEGRADES_PRONTOS.find((d) => d.id === estilo)!.css.match(/#[0-9a-f]{6}/gi)!) {
      const fundo = mixHex(parada, veu, Number(a ?? 0));
      expect(contrastRatio(v['--color-text'], fundo)).toBeGreaterThanOrEqual(4.45);
      expect(contrastRatio(v['--color-text-muted'], fundo)).toBeGreaterThanOrEqual(4.4);
    }
  });
});
