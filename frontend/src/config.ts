/** Endereço público das páginas, como aparece para as pessoas. Configurável no build. */
export const PUBLIC_HOST: string = import.meta.env.VITE_PUBLIC_HOST || 'ramo.bio';

/** Em desenvolvimento a API fica em outra porta; em produção, na mesma origem. */
export const API_URL: string =
  import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:8080' : '');

export const SUPPORT_EMAIL: string = import.meta.env.VITE_SUPPORT_EMAIL || `ajuda@${PUBLIC_HOST}`;

/**
 * Quem vende o Ramo. O Decreto 7.962/2013 pede nome, CPF/CNPJ e endereço visíveis em sites que
 * vendem: preencha no .env antes de abrir as vendas. Vazio, o rodapé simplesmente não mostra.
 */
export const LEGAL = {
  nome: (import.meta.env.VITE_LEGAL_NAME as string | undefined) || '',
  documento: (import.meta.env.VITE_LEGAL_ID as string | undefined) || '',
  endereco: (import.meta.env.VITE_LEGAL_ADDRESS as string | undefined) || '',
};
