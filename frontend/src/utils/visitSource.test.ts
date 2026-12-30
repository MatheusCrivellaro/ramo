import { expect, test } from 'vitest';
import { visitSource } from './visitSource';

test.each([
  ['?o=qr', '', '', 'qr'],
  ['', '', '', 'direto'],
  ['', 'https://ramo.bio/exemplos', '', 'direto'],
  ['', 'https://l.instagram.com/?u=x', '', 'instagram'],
  ['', '', 'Mozilla/5.0 (iPhone) Instagram 300.0', 'instagram'],
  ['', 'https://www.google.com.br/', '', 'google'],
  ['', 'https://notgoogle.com.br/', '', 'outros'],
  ['', 'https://blogdobairro.com.br/post', '', 'outros'],
])('origem de %s %s %s é %s', (search, ref, ua, esperado) => {
  expect(visitSource(search, ref, ua, 'ramo.bio')).toBe(esperado);
});
