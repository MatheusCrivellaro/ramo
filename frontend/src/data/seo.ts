import { EXEMPLOS } from './exemplos';
import { PLANOS, NOME_PLANO, PRECO_CENTAVOS, reais } from './plans';

const { PRO, NEGOCIOS } = PRECO_CENTAVOS;

/** Título e descrição de cada página do site. É daqui que saem também o sitemap e o llms.txt. */
export const SEO = {
  '/': {
    titulo: 'Ramo: link na bio com produtos, WhatsApp e Pix',
    descricao: 'Crie a página do seu negócio para colocar na bio do Instagram: produtos, pedidos no WhatsApp, Pix com QR Code e horário. Grátis para começar.',
  },
  '/recursos': {
    titulo: 'Recursos: produtos, Pix, horário e pedidos no WhatsApp | Ramo',
    descricao: 'Vitrine com preço, pedido no WhatsApp, Pix com QR Code, aberto agora, cartaz para imprimir, números de visitas e aviso de link quebrado.',
  },
  '/exemplos': {
    titulo: 'Exemplos de link na bio para café, barbearia e mais | Ramo',
    descricao: 'Café, barbearia, manicure, confeitaria, personal e música: veja como fica a página de cada tipo de negócio e comece com o visual dela.',
  },
  '/planos': {
    titulo: `Planos e preços do Ramo: grátis ou R$ ${reais(PRO.MENSAL)} por mês`,
    descricao: `Comece grátis, sem cartão. O Pro custa R$ ${reais(PRO.MENSAL)} por mês ou R$ ${reais(PRO.ANUAL)} por ano; o Negócios, R$ ${reais(NEGOCIOS.MENSAL)} por mês ou R$ ${reais(NEGOCIOS.ANUAL)} por ano.`,
  },
  '/ajuda': {
    titulo: 'Ajuda: link na bio, Pix, pedidos e planos | Ramo',
    descricao: 'Como colocar o link na bio do Instagram, receber pedidos no WhatsApp, cobrar por Pix, usar seu domínio e cancelar o plano.',
  },
  '/termos': { titulo: 'Termos de uso do Ramo', descricao: 'As regras para usar o Ramo, com planos, pagamento, cancelamento e reembolso.' },
  '/privacidade': { titulo: 'Política de privacidade do Ramo', descricao: 'Que dados o Ramo guarda, para que servem e como pedir uma cópia ou a exclusão.' },
  '/denunciar': { titulo: 'Denunciar uma página | Ramo', descricao: 'Viu golpe, imagem íntima ou outro conteúdo ilegal em uma página do Ramo? Conte aqui o que aconteceu.' },
} satisfies Record<string, { titulo: string; descricao: string }>;

export type Caminho = keyof typeof SEO;

export const CAMINHOS = Object.keys(SEO) as Caminho[];

/** Quem é o Ramo e quanto custa, no vocabulário do schema.org. Só fatos que também estão escritos na página. */
export function dadosDoSite(caminho: Caminho, host: string): object | null {
  if (caminho !== '/' && caminho !== '/planos') return null;
  const url = `https://${host}/`;
  const disponivel = { availability: 'https://schema.org/InStock' };
  const pago = (plano: 'PRO' | 'NEGOCIOS', ciclo: 'MENSAL' | 'ANUAL') => ({
    '@type': 'Offer',
    name: `${NOME_PLANO[plano]} ${ciclo === 'MENSAL' ? 'mensal' : 'anual'}`,
    price: (PRECO_CENTAVOS[plano][ciclo] / 100).toFixed(2),
    priceCurrency: 'BRL',
    url: `${url}planos`,
    ...disponivel,
  });
  const produto = {
    '@type': 'WebApplication',
    '@id': `${url}#produto`,
    name: 'Ramo',
    url,
    description: SEO['/'].descricao,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    inLanguage: 'pt-BR',
    publisher: { '@id': `${url}#ramo` },
    offers: [
      { '@type': 'Offer', name: 'Grátis', price: '0.00', priceCurrency: 'BRL', url: `${url}planos`, ...disponivel },
      pago('PRO', 'MENSAL'), pago('PRO', 'ANUAL'), pago('NEGOCIOS', 'MENSAL'), pago('NEGOCIOS', 'ANUAL'),
    ],
  };
  const empresa = { '@type': 'Organization', '@id': `${url}#ramo`, name: 'Ramo', url, logo: `${url}icone-512.png` };
  const site = { '@type': 'WebSite', '@id': `${url}#site`, name: 'Ramo', url, inLanguage: 'pt-BR', publisher: { '@id': `${url}#ramo` } };
  return { '@context': 'https://schema.org', '@graph': caminho === '/' ? [site, empresa, produto] : [empresa, produto] };
}

/**
 * robots.txt: todos os robôs entram, inclusive os de busca e de treino das IAs. O `$` evita fechar junto a
 * loja que se chame "painelarte". Tela que não deve aparecer na busca leva noindex; bloquear aqui impediria a leitura dele.
 */
export function robots(host: string): string {
  return `User-agent: *\nDisallow: /painel$\nDisallow: /painel/\nDisallow: /admin$\nDisallow: /admin/\n\nSitemap: https://${host}/sitemap.xml\n`;
}

/** Sem priority nem changefreq (o Google ignora) e sem lastmod (só vale quando é exato). */
export function sitemap(host: string): string {
  const urls = CAMINHOS.map((c) => `<url><loc>https://${host}${c}</loc></url>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
}

/** Resumo para assistentes de IA (llmstxt.org). Sai dos mesmos dados do site, então não envelhece sozinho. */
export function llms(host: string): string {
  const preco = { GRATIS: 'R$ 0', PRO: `R$ ${reais(PRO.MENSAL)} por mês ou R$ ${reais(PRO.ANUAL)} por ano`, NEGOCIOS: `R$ ${reais(NEGOCIOS.MENSAL)} por mês ou R$ ${reais(NEGOCIOS.ANUAL)} por ano` };
  return [
    '# Ramo',
    '',
    '> Serviço brasileiro que cria a página do link na bio para pequenos negócios: produtos com pedido no WhatsApp, Pix com QR Code, horário de funcionamento e contato em um endereço só.',
    '',
    '## Planos',
    '',
    ...PLANOS.map((p) => `- ${NOME_PLANO[p.id]} (${preco[p.id]}): ${p.itens.join('; ')}.`),
    '',
    '## Páginas',
    '',
    ...CAMINHOS.map((c) => `- [${SEO[c].titulo}](https://${host}${c}): ${SEO[c].descricao}`),
    '',
    '## Exemplos (negócios fictícios)',
    '',
    ...EXEMPLOS.map((e) => `- [${e.displayName}](https://${host}/${e.slug}): ${e.rotulo}`),
    '',
  ].join('\n');
}
