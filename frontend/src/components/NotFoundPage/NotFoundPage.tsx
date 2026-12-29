import { useEffect } from 'react';
import { useNoindex } from '../../hooks/useNoindex';
import { PUBLIC_HOST } from '../../config';
import { Logo } from '../Logo/Logo';
import './NotFoundPage.css';

interface Props {
  motivo?: 'inexistente' | 'erro';
  onRetry?: () => void;
}

/** Endereço sem página, ou página que não carregou: a mesma rua, com a porta baixada. */
export function NotFoundPage({ motivo = 'inexistente', onRetry }: Props) {
  const endereco = window.location.pathname.replace(/^\/|\/$/g, '');
  const slugLivre = motivo === 'inexistente' && /^[a-z0-9][a-z0-9-]{2,29}$/.test(endereco) ? endereco : null;
  const inicio = window.location.hostname === PUBLIC_HOST || !import.meta.env.PROD ? '/' : `https://${PUBLIC_HOST}`;

  useEffect(() => {
    document.title = motivo === 'erro' ? 'Não carregou' : 'Página não encontrada';
  }, [motivo]);
  useNoindex(motivo === 'inexistente');

  return (
    <div className="porta-fechada">
      <header>
        <a className="porta-fechada__logo" href={inicio} aria-label="Ramo, página inicial">
          <Logo />
        </a>
      </header>
      <main className="porta-fechada__miolo">
        <p className="porta-fechada__placa" aria-hidden="true">
          Fechado
        </p>
        {motivo === 'erro' ? (
          <>
            <h1>A porta emperrou</h1>
            <p>Não conseguimos carregar esta página. Confira sua internet e tente de novo.</p>
            <button type="button" className="porta-fechada__cta" onClick={onRetry}>
              Tentar de novo
            </button>
          </>
        ) : (
          <>
            <h1>Não tem ninguém neste endereço</h1>
            <p>A página não existe ou saiu do ar.{slugLivre ? ' Se o nome for seu, ele pode estar livre.' : ''}</p>
            <a className="porta-fechada__cta" href={slugLivre ? `${inicio}${inicio === '/' ? '' : '/'}criar?slug=${slugLivre}` : inicio}>
              {slugLivre ? 'Abrir minha página aqui' : 'Ir para o início'}
            </a>
          </>
        )}
      </main>
    </div>
  );
}
