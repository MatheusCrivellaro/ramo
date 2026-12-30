import type { PublicPageData } from '../../types/page';
import { downloadVCard } from '../../utils/vcard';

/** Baixa o cartão de contato (.vcf), gerado no próprio navegador. */
export function SaveContactButton({ page }: { page: PublicPageData }) {
  return (
    <button type="button" className="balcao-botao" onClick={() => downloadVCard(page)}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="8" cy="6.5" r="3.5" />
        <path d="M1.8 17a6.2 6.2 0 0 1 12.4 0M16 7v6M13 10h6" />
      </svg>
      Salvar contato
    </button>
  );
}
