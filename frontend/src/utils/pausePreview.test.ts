import { describe, expect, it } from 'vitest';
import { computePausePreview } from './pausePreview';

function isoDaysFromNow(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

describe('computePausePreview', () => {
  it('desligado nunca está ativo', () => {
    expect(computePausePreview('America/Sao_Paulo', false, null)).toBe(false);
  });
  it('ligado sem data fica ativo', () => {
    expect(computePausePreview('America/Sao_Paulo', true, null)).toBe(true);
  });
  it('data futura mantém ativo; data passada desativa', () => {
    expect(computePausePreview('America/Sao_Paulo', true, isoDaysFromNow(3))).toBe(true);
    expect(computePausePreview('America/Sao_Paulo', true, isoDaysFromNow(-2))).toBe(false);
  });
  it('fuso inválido não explode (usa o fuso local)', () => {
    expect(computePausePreview('Fuso/Invalido', true, isoDaysFromNow(3))).toBe(true);
  });
});
