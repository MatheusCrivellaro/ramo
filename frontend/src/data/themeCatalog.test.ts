import { describe, expect, test } from 'vitest';
import type { PageTheme } from '../types/page';
import { contrastRatio } from '../utils/contrast';
import { aplicarPaleta, aplicarTemaCurado, LETRAS, paletaAtual, PALETAS, TEMAS_CURADOS } from './themeCatalog';
import { EXEMPLOS } from './exemplos';

const BASE: PageTheme = {
  preset: 'vitrine',
  accentColor: '#2340e0',
  buttonShape: 'reto',
  fontPair: 'retro',
  showStem: false,
  livingTheme: false,
};

describe('paletas', () => {
  test.each(PALETAS)('$nome passa AA em textos e botões', (p) => {
    expect(contrastRatio(p.texto, p.fundo)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.textoBotao, p.botao)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.principal, p.fundo)).toBeGreaterThanOrEqual(3);
  });

  test('trocam as cores e preservam textura, forma, letra e tipo de banner', () => {
    const theme: PageTheme = {
      ...BASE,
      background: { type: 'textura', estilo: 'xadrez', cor: '#ffffff' },
      cover: { type: 'toldo', cores: ['#111111', '#222222'] },
      details: { align: 'esquerda', nameColor: '#123456' },
    };
    const uva = PALETAS.find((p) => p.id === 'uva')!;
    const novo = { ...theme, ...aplicarPaleta(theme, uva) };
    expect(novo.background).toEqual({ type: 'textura', estilo: 'xadrez', cor: uva.fundo });
    expect(novo.cover).toMatchObject({ type: 'toldo', cores: [uva.principal, uva.segunda] });
    expect(novo.details).toEqual({ align: 'esquerda', nameColor: undefined });
    expect(novo.fontPair).toBe('retro');
    expect(paletaAtual(novo)).toBe(uva);
    expect(paletaAtual({ ...novo, textColor: '#000000' })).toBeUndefined();
  });

  test('não ligam banner em quem não tem', () => {
    expect(aplicarPaleta(BASE, PALETAS[0]).cover).toBeUndefined();
  });
});

test('o toldo não vem ligado em nenhuma fachada pronta nem nos exemplos', () => {
  const temas = [...TEMAS_CURADOS.map((t) => t.theme), ...EXEMPLOS.map((e) => e.theme)];
  expect(temas.filter((t) => t.cover?.type === 'toldo')).toEqual([]);
});

test('trocar de fachada pronta desfaz os detalhes da anterior', () => {
  const galeria = aplicarTemaCurado(BASE, TEMAS_CURADOS.find((t) => t.id === 'galeria')!);
  const esquina = aplicarTemaCurado(galeria, TEMAS_CURADOS.find((t) => t.id === 'esquina')!);
  expect(esquina.avatarShape).toBe('circulo');
  expect(esquina.details).toBeUndefined();
});

test('cada letra aparece uma vez', () => {
  expect(new Set(LETRAS.map((l) => l.value)).size).toBe(19);
});
