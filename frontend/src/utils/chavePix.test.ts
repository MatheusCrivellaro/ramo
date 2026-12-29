import { expect, test } from 'vitest';
import { erroNaChavePix } from './chavePix';

test.each([
  ['CPF', '529.982.247-25', true],
  ['CPF', '111.222.333-44', false],
  ['CPF', '111.111.111-11', false],
  ['CNPJ', '11.222.333/0001-81', true],
  ['CNPJ', '11.222.333/0001-80', false],
  ['TELEFONE', '(11) 98888-7777', true],
  ['TELEFONE', '119', false],
  ['TELEFONE', '011 98888-7777', true],
  ['TELEFONE', '+55 11 98888-7777', true],
  ['TELEFONE', '+351 912 345 678', false],
  ['EMAIL', 'oi@loja.com', true],
  ['EMAIL', ' ', false],
])('%s %s', (tipo, chave, certa) => {
  expect(erroNaChavePix(tipo, chave) === null).toBe(certa);
});
