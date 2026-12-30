import { describe, expect, it } from 'vitest';
import { pareceSite, urlDaRede, redeDoLink } from './enderecos';
import { buildWaMeUrl, lerWaMe } from './waMe';

describe('urlDaRede', () => {
  it.each([
    ['instagram', '@petdoze', 'https://www.instagram.com/petdoze'],
    ['instagram', 'loja.doce', 'https://www.instagram.com/loja.doce'],
    ['instagram', 'instagram.com/petdoze', 'https://instagram.com/petdoze'],
    ['tiktok', '@petdoze', 'https://www.tiktok.com/@petdoze'],
    ['site', 'petdoze.com.br', 'https://petdoze.com.br'],
    ['whatsapp', '(11) 99999-0000', 'https://wa.me/5511999990000'],
    ['x', 'https://x.com/petdoze', 'https://x.com/petdoze'],
    ['instagram', '  ', ''],
  ])('%s: %s', (rede, digitado, url) => expect(urlDaRede(rede, digitado)).toBe(url));

  it('telefone de fora do Brasil não vira um brasileiro', () => expect(urlDaRede('whatsapp', '+1 415 555 0000')).not.toContain('5514155550000'));

  it('reconhece a rede pelo link colado', () => {
    expect(redeDoLink('https://www.tiktok.com/@loja')).toBe('tiktok');
    expect(redeDoLink('instagram.com/loja')).toBe('instagram');
    expect(redeDoLink('https://wa.me/5511999990000')).toBe('whatsapp');
    expect(redeDoLink('https://naoinstagram.com/loja')).toBeNull();
    expect(redeDoLink('@loja')).toBeNull();
  });

  it('site sem domínio não passa', () => expect(pareceSite(urlDaRede('site', 'petdoze'))).toBe(false));
});

it('lerWaMe devolve o que buildWaMeUrl montou', () => {
  expect(lerWaMe(buildWaMeUrl('11999990000', 'Oi! 10% & café?'))).toEqual({ telefone: '(11) 99999-0000', mensagem: 'Oi! 10% & café?' });
  expect(lerWaMe('https://wa.me/14155550000')).toBeNull();
  expect(lerWaMe('https://exemplo.com')).toBeNull();
});
