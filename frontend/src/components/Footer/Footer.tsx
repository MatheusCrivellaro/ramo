import { PUBLIC_HOST } from '../../config';
import { Logo } from '../Logo/Logo';
import './Footer.css';

interface FooterProps {
  slug: string;
  isMock: boolean;
  branding: boolean;
}

/**
 * Rodapé: o selo do plano Grátis e, em toda página de verdade, como denunciar e a política de privacidade.
 * Endereço completo porque a página também abre no domínio do cliente.
 */
export function Footer({ slug, isMock, branding }: FooterProps) {
  return (
    <footer className="ramo-footer">
      {branding ? (
        <a className="ramo-footer__selo" href={`https://${PUBLIC_HOST}/?o=selo`} target="_blank" rel="noopener">
          Feito com <Logo />
        </a>
      ) : null}
      {isMock ? <p className="ramo-footer__demo">Página de exemplo, com dados fictícios.</p> : (
        <p className="ramo-footer__legal">
          <a href={`https://${PUBLIC_HOST}/denunciar?pagina=${slug}`} target="_blank" rel="noopener">Denunciar</a>
          <a href={`https://${PUBLIC_HOST}/privacidade`} target="_blank" rel="noopener">Privacidade</a>
        </p>
      )}
    </footer>
  );
}
