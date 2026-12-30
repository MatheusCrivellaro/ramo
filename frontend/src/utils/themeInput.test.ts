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
