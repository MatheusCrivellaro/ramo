import { describe, expect, it } from 'vitest';
import { buildWaMeUrl, normalizeBrPhone } from './waMe';

describe('normalizeBrPhone', () => {
  it('aceita celular BR com máscara e adiciona o 55', () => {
    expect(normalizeBrPhone('(11) 99999-0000')).toBe('5511999990000');
  });
  it('aceita fixo BR (10 dígitos)', () => {
    expect(normalizeBrPhone('11 3333-4444')).toBe('551133334444');
  });
  it('aceita número já com 55 (com ou sem +)', () => {
    expect(normalizeBrPhone('+55 11 99999-0000')).toBe('5511999990000');
    expect(normalizeBrPhone('5511999990000')).toBe('5511999990000');
  });
  it('rejeita números curtos ou longos demais', () => {
    expect(normalizeBrPhone('9999')).toBeNull();
    expect(normalizeBrPhone('551199999000012')).toBeNull();
    expect(normalizeBrPhone('')).toBeNull();
  });
});

describe('buildWaMeUrl', () => {
  it('monta a URL sem mensagem', () => {
    expect(buildWaMeUrl('(11) 99999-0000')).toBe('https://wa.me/5511999990000');
  });
  it('monta a URL com a mensagem URL-encoded', () => {
    expect(buildWaMeUrl('11999990000', 'Olá! Vi seu Ramo 🌿')).toBe(
      'https://wa.me/5511999990000?text=Ol%C3%A1!%20Vi%20seu%20Ramo%20%F0%9F%8C%BF',
    );
  });
  it('ignora mensagem em branco', () => {
    expect(buildWaMeUrl('11999990000', '   ')).toBe('https://wa.me/5511999990000');
  });
  it('aceita o zero antes do DDD', () => {
    expect(buildWaMeUrl('011 99999-0000')).toBe('https://wa.me/5511999990000');
    expect(buildWaMeUrl('+55 (011) 99999-0000')).toBe('https://wa.me/5511999990000');
  });
  it('devolve null para telefone inválido', () => {
    expect(buildWaMeUrl('123', 'oi')).toBeNull();
  });
});
