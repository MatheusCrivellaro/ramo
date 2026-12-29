import { describe, expect, it } from 'vitest';
import { centsToBRLInput, formatBRL, parseBRLToCents } from './money';

describe('parseBRLToCents', () => {
  it('aceita vírgula, ponto e inteiro', () => {
    expect(parseBRLToCents('18,50')).toBe(1850);
    expect(parseBRLToCents('18.5')).toBe(1850);
    expect(parseBRLToCents('18')).toBe(1800);
    expect(parseBRLToCents(' R$ 9,90 ')).toBe(990);
  });
  it('rejeita lixo, negativo e vazio', () => {
    expect(parseBRLToCents('abc')).toBeNull();
    expect(parseBRLToCents('-5')).toBeNull();
    expect(parseBRLToCents('')).toBeNull();
    expect(parseBRLToCents('1,234')).toBeNull();
  });
});

describe('centsToBRLInput', () => {
  it('formata para o campo de edição', () => {
    expect(centsToBRLInput(1850)).toBe('18,50');
    expect(centsToBRLInput(900)).toBe('9,00');
    expect(centsToBRLInput(null)).toBe('');
  });
});

describe('formatBRL', () => {
  it('formata em pt-BR (separador não-quebrável do Intl)', () => {
    expect(formatBRL(1800).replace(' ', ' ')).toBe('R$ 18,00');
  });
});
