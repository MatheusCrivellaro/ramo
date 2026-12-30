import { describe, expect, it } from 'vitest';
import { CAMINHOS, SEO, dadosDoSite, llms, robots, sitemap } from './seo';

describe('seo do site', () => {
  it('títulos e descrições são únicos e cabem no resultado da busca', () => {
    const paginas = Object.values(SEO);
    expect(new Set(paginas.map((p) => p.titulo)).size).toBe(paginas.length);
    for (const p of paginas) {
      expect(p.titulo.length, p.titulo).toBeLessThanOrEqual(62);
      expect(p.descricao.length, p.descricao).toBeLessThanOrEqual(160);
    }
  });

  it('robots libera as lojas e fecha só o painel e o admin', () => {
    expect(robots('ramo.test')).toContain('Disallow: /painel$\nDisallow: /painel/\nDisallow: /admin$\nDisallow: /admin/\n');
    expect(robots('ramo.test')).toContain('Sitemap: https://ramo.test/sitemap.xml');
  });

  it('o sitemap e o resumo para IAs trazem todas as páginas e o preço', () => {
    for (const c of CAMINHOS) expect(sitemap('ramo.test')).toContain(`<loc>https://ramo.test${c}</loc>`);
    expect(llms('ramo.test')).toContain('R$ 4,90 por mês');
  });

  it('os dados estruturados trazem os preços cobrados e nenhuma nota inventada', () => {
    const json = JSON.stringify(dadosDoSite('/planos', 'ramo.test'));
    expect(json).toContain('"price":"4.90"');
    expect(json).not.toMatch(/aggregateRating|review/);
    expect(json).toContain('InStock');
    expect(dadosDoSite('/ajuda', 'ramo.test')).toBeNull();
  });
});
