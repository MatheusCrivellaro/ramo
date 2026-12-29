import { describe, expect, it } from 'vitest';
import { lerLugar, urlDoLugar, urlDoWaze, numeroDigitado } from './lugar';

describe('lugar', () => {
  it('guarda o ponto e o texto, e leva os dois mapas ao mesmo lugar', () => {
    const url = urlDoLugar('Avenida Paulista, 1578, Bela Vista', -23.561414, -46.655881);
    const lugar = lerLugar(url)!;
    expect(lugar).toEqual({ texto: 'Avenida Paulista, 1578, Bela Vista', ponto: { lat: -23.561414, lng: -46.655881 } });
    expect(urlDoWaze(lugar)).toBe('https://waze.com/ul?ll=-23.561414,-46.655881&navigate=yes');
  });

  it('entende o link antigo, só com texto, e ignora o que não é mapa', () => {
    const lugar = lerLugar('https://www.google.com/maps/search/?api=1&query=Rua%20A%2C%201')!;
    expect(lugar).toEqual({ texto: 'Rua A, 1', ponto: null });
    expect(urlDoWaze(lugar)).toContain('q=Rua%20A%2C%201');
    expect(lerLugar('https://www.google.com/search?q=a')).toBeNull();
    expect(lerLugar('https://golpe.com/maps?q=a')).toBeNull();
  });
});

it.each([
  ['Rua Augusta 500', 'Rua Augusta', '500'],
  ['Rua 7 de Setembro, 500, Campinas', 'Rua 7 de Setembro', '500'],
  ['avenida 9 de julho 1200', 'Avenida Nove de Julho', '1200'],
  ['Rua 25 de Março', 'Rua 25 de Março', ''],
  ['Rua Augusta 500 sala 12, 01304-000', 'Rua Augusta', '500'],
])('número de "%s"', (busca, rua, numero) => {
  expect(numeroDigitado(busca, rua)).toBe(numero);
});
