// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { destinoDoToque } from './destino';

it('leva cada pedaço da página ao lugar onde ele se edita', () => {
  document.body.innerHTML = `
    <div class="link-group"><h2 id="secao">Doces</h2><div data-item="abc"><b id="item">Bolo</b></div></div>
    <header class="profile-header"><h1 id="nome">Loja</h1></header>
    <div class="pix-card"><button class="balcao-botao" id="pix">Pix</button></div>
    <a class="balcao-botao" id="contato">Salvar contato</a><p id="fundo"></p>`;
  const em = (id: string) => destinoDoToque(document.getElementById(id)!);
  expect(em('item')).toEqual({ aba: 'links', alvo: 'abc' });
  expect(em('secao')).toEqual({ aba: 'links' });
  expect(em('nome')).toEqual({ aba: 'perfil', alvo: undefined });
  expect(em('pix')).toEqual({ aba: 'extras', alvo: 'pix' });
  expect(em('contato')).toEqual({ aba: 'extras', alvo: 'contato' });
  expect(em('fundo')).toEqual({ aba: 'aparencia', alvo: 'fundo' });
});
