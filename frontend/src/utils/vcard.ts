import type { PublicPageData } from '../types/page';

/** Monta um vCard 3.0 simples e dispara o download como .vcf — sem depender do endpoint. */
export function downloadVCard(page: PublicPageData) {
  const { displayName, vcard } = page;
  const pageUrl = typeof window !== 'undefined' ? window.location.href : `https://ramo.bio/${page.slug}`;

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCard(displayName)}`,
    `ORG:${escapeVCard(displayName)}`,
    vcard.phone ? `TEL;TYPE=CELL:${escapeVCard(vcard.phone)}` : null,
    vcard.email ? `EMAIL:${escapeVCard(vcard.email)}` : null,
    `URL:${escapeVCard(pageUrl)}`,
    'END:VCARD',
  ].filter(Boolean);

  const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${page.slug}.vcf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function escapeVCard(value: string): string {
  return value.replace(/([,;])/g, '\\$1');
}
