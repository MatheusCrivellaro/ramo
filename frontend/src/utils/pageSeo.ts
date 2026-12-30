import type { PublicPageData } from '../types/page';
import { definirCanonico, definirDados, definirTitulo } from './cabecalho';

/**
 * Título e descrição da página pública. `seoTitle`/`seoDescription` têm prioridade; sem eles, valem o nome e a bio.
 * Isto só alcança quem executa JavaScript (o Google executa; os robôs de IA, em geral, não): ver docs/busca-e-ia.md.
 */
export function applyPageSeo(page: Pick<PublicPageData, 'displayName' | 'bio' | 'seoTitle' | 'seoDescription'>): void {
  definirTitulo(page.seoTitle?.trim() || `${page.displayName} — Ramo`, page.seoDescription?.trim() || page.bio || '');
}

/** Quem é o negócio e o que vende, no vocabulário do schema.org. Só o que o dono publicou na página. */
export function dadosDaLoja(page: PublicPageData, url: string) {
  const absoluta = (u?: string | null) => (u ? new URL(u, url).href : undefined);
  const produtos = page.groups.flatMap((g) => g.links).filter((l) => l.kind === 'produto' && !l.locked && l.priceCents != null);
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url,
    mainEntity: {
      '@type': 'Organization',
      name: page.displayName,
      url,
      description: page.bio || undefined,
      image: absoluta(page.avatarUrl),
      telephone: (page.vcard.enabled && page.vcard.phone) || undefined,
      email: (page.vcard.enabled && page.vcard.email) || undefined,
      sameAs: page.social.filter((s) => s.platform !== 'whatsapp').map((s) => s.url),
      makesOffer: produtos.map((p) => ({
        '@type': 'Offer',
        price: (p.priceCents! / 100).toFixed(2),
        priceCurrency: 'BRL',
        itemOffered: { '@type': 'Product', name: p.title, image: absoluta(p.imageUrl) },
      })),
    },
  };
}

/** Endereço oficial e dados da loja. Página de exemplo não descreve um negócio de verdade: fica sem. */
export function applyPageData(page: PublicPageData, exemplo: boolean): void {
  const url = window.location.origin + (window.location.pathname.replace(/\/+$/, '') || '/');
  definirCanonico(exemplo ? null : url);
  definirDados(exemplo ? null : dadosDaLoja(page, url));
}
