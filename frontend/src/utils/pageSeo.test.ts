// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { EXEMPLOS } from '../data/exemplos';
import { applyPageData, applyPageSeo, dadosDaLoja } from './pageSeo';

afterEach(() => {
  document.title = '';
  document.querySelectorAll('meta[name="description"]').forEach((el) => el.remove());
});

describe('applyPageSeo', () => {
  it('usa seoTitle/seoDescription quando presentes', () => {
    applyPageSeo({
      displayName: 'Café Jardim',
      bio: 'A bio padrão',
      seoTitle: 'Café Jardim — cardápio e horários',
      seoDescription: 'Confira nosso cardápio e horário de funcionamento.',
    });

    expect(document.title).toBe('Café Jardim — cardápio e horários');
    const meta = document.querySelector('meta[name="description"]');
    expect(meta).not.toBeNull();
    expect(meta?.getAttribute('content')).toBe('Confira nosso cardápio e horário de funcionamento.');
  });

  it('cai para displayName + Ramo e para a bio quando seoTitle/seoDescription faltam', () => {
    applyPageSeo({
      displayName: 'Café Jardim',
      bio: 'A bio padrão',
      seoTitle: null,
      seoDescription: undefined,
    });

    expect(document.title).toBe('Café Jardim — Ramo');
    const meta = document.querySelector('meta[name="description"]');
    expect(meta?.getAttribute('content')).toBe('A bio padrão');
  });

  it('trata string em branco como ausente (trim)', () => {
    applyPageSeo({
      displayName: 'Café Jardim',
      bio: 'A bio padrão',
      seoTitle: '   ',
      seoDescription: '   ',
    });

    expect(document.title).toBe('Café Jardim — Ramo');
    const meta = document.querySelector('meta[name="description"]');
    expect(meta?.getAttribute('content')).toBe('A bio padrão');
  });

  it('cria a tag meta description quando ela ainda não existe no documento', () => {
    expect(document.querySelector('meta[name="description"]')).toBeNull();

    applyPageSeo({ displayName: 'Novo', bio: '', seoTitle: null, seoDescription: null });

    expect(document.querySelector('meta[name="description"]')).not.toBeNull();
  });

  it('reutiliza a tag meta description existente em vez de duplicá-la', () => {
    applyPageSeo({ displayName: 'A', bio: 'bio a', seoTitle: null, seoDescription: null });
    applyPageSeo({ displayName: 'B', bio: 'bio b', seoTitle: null, seoDescription: null });

    expect(document.querySelectorAll('meta[name="description"]').length).toBe(1);
  });
});

describe('dados da loja', () => {
  const loja = EXEMPLOS.find((e) => e.ramo === 'confeitaria')!;

  it('descreve o negócio e os produtos com preço', () => {
    const { mainEntity: m } = dadosDaLoja(loja, 'https://ramo.test/doces');
    expect(m.name).toBe(loja.displayName);
    expect(m.makesOffer[0]).toMatchObject({ priceCurrency: 'BRL', price: '18.00' });
    expect(m.image).toBe('https://ramo.test/fotos/confeitaria-p.webp');
  });

  it('não publica contato desligado nem produto com senha', () => {
    const grupos = loja.groups.map((g) => ({ ...g, links: g.links.map((l) => ({ ...l, locked: true })) }));
    const { mainEntity: m } = dadosDaLoja({ ...loja, groups: grupos, vcard: { ...loja.vcard, enabled: false } }, 'https://ramo.test/doces');
    expect(m.telephone).toBeUndefined();
    expect(m.makesOffer).toHaveLength(0);
  });

  it('página de exemplo não vira negócio de verdade para o Google', () => {
    applyPageData(loja, false);
    expect(document.querySelector('script[type="application/ld+json"]')).not.toBeNull();
    applyPageData(loja, true);
    expect(document.querySelector('script[type="application/ld+json"]')).toBeNull();
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
  });
});
