// @vitest-environment jsdom
import { expect, it } from 'vitest';
import type { PageTheme } from '../types/page';
import { visualGuardado } from './visualGuardado';

const base: PageTheme = { preset: 'vitrine', accentColor: '#2340e0', buttonShape: 'arredondado', fontPair: 'popular', showStem: false, livingTheme: false };
const pro: PageTheme = { ...base, accentColor: '#ff0000', buttonStyle: 'vidro' };

it('só devolve o visual guardado se o do ar ainda for o mesmo', () => {
  visualGuardado.guardar('loja', pro, { ...base, background: { type: 'solido', cor: '#ffffff' } });
  const doServidor = { ...base, textColor: null, background: { cor: '#ffffff', type: 'solido', estilo: null } } as unknown as PageTheme;
  expect(visualGuardado.ler('loja', doServidor)).toEqual(pro);
  expect(visualGuardado.ler('loja', { ...base, accentColor: '#00aa00' })).toBeNull();
});

it('ignora o formato antigo, sem o visual do ar', () => {
  localStorage.setItem('ramo.visual.loja', JSON.stringify(pro));
  expect(visualGuardado.ler('loja', base)).toBeNull();
});
