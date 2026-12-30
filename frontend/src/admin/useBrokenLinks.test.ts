import { expect, test } from 'vitest';
import { contarQuebrados } from './useBrokenLinks';
import type { GroupResponse } from '../types/admin';

function grupo(links: Array<{ healthStatus: string; url: string | null }>): GroupResponse {
  return { links } as unknown as GroupResponse;
}

test('conta links quebrados de todos os grupos', () => {
  const groups = [
    grupo([
      { healthStatus: 'BROKEN', url: 'https://a.com' },
      { healthStatus: 'OK', url: 'https://b.com' },
    ]),
    grupo([{ healthStatus: 'BROKEN', url: 'https://c.com' }]),
  ];
  expect(contarQuebrados(groups)).toBe(2);
});

test('ignora bloco de texto (sem url) e estado ainda não verificado', () => {
  const groups = [
    grupo([
      { healthStatus: 'BROKEN', url: null },
      { healthStatus: 'UNCHECKED', url: 'https://a.com' },
    ]),
  ];
  expect(contarQuebrados(groups)).toBe(0);
});

test('sem grupos carregados, conta zero', () => {
  expect(contarQuebrados(null)).toBe(0);
});
