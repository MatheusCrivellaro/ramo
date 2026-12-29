import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { LEGAL, SUPPORT_EMAIL } from '../../config';
import { useFecharFora } from '../../hooks/useFecharFora';
import { useSeoDoSite } from '../../hooks/usePageTitle';
import { Logo } from '../Logo/Logo';
import '../../styles/marketing.css';

const NAV = [
  { to: '/recursos', label: 'Recursos' },
  { to: '/exemplos', label: 'Exemplos' },
  { to: '/planos', label: 'Planos' },
  { to: '/ajuda', label: 'Ajuda' },
];

/** Moldura do site: cabeçalho, conteúdo e rodapé. */
export function MarketingLayout() {
  const { status } = useAuth();
  const { pathname, hash } = useLocation();
  const [menu, setMenu] = useState(false);
  const topo = useRef<HTMLElement>(null);
  useFecharFora(topo, menu, () => setMenu(false));
  const dentro = status === 'signed-in';

  useSeoDoSite(pathname);

  // Na chegada a página já veio pronta e a pessoa pode ter rolado: só volta ao topo ao trocar de página.
  const chegada = useRef(true);
  useEffect(() => {
    setMenu(false);
    if (hash) document.querySelector(hash)?.scrollIntoView();
    else if (!chegada.current) window.scrollTo(0, 0);
    chegada.current = false;
  }, [pathname, hash]);

  return (
    <div className="mk">
      <a className="mk-pular" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="mk-topo" ref={topo}>
        <div className="mk-largura mk-topo__linha">
          <Link to="/" className="mk-topo__logo" aria-label="Ramo, página inicial">
            <Logo />
          </Link>
          {dentro ? null : (
            <Link className="mk-btn mk-btn--azul mk-btn--p mk-topo__criar" to="/criar">
              Criar grátis
            </Link>
          )}
          <button
            type="button"
            className="mk-topo__menu"
            aria-expanded={menu}
            aria-controls="mk-nav"
            onClick={() => setMenu((v) => !v)}
          >
            {menu ? 'Fechar' : 'Menu'}
          </button>
          <nav id="mk-nav" className={`mk-topo__nav${menu ? ' is-aberto' : ''}`} aria-label="Site" onClick={() => setMenu(false)}>
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to}>
                {n.label}
              </NavLink>
            ))}
            {dentro ? (
              <Link className="mk-btn mk-btn--azul mk-btn--p" to="/painel">
                Ir para o painel
              </Link>
            ) : (
              <>
                <Link to="/entrar">Entrar</Link>
                <Link className="mk-btn mk-btn--azul mk-btn--p" to="/criar">
                  Criar página grátis
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="conteudo">
        <Outlet />
      </main>

      <footer className="mk-rodape">
        <div className="mk-largura mk-rodape__grade">
          <div>
            <Logo />
            <p>A página do seu negócio para o link da bio, com produtos, pedidos, Pix e horário.</p>
          </div>
          <nav aria-label="Rodapé">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to}>
                {n.label}
              </Link>
            ))}
          </nav>
          <nav aria-label="Informações legais">
            <Link to="/termos">Termos de uso</Link>
            <Link to="/privacidade">Privacidade</Link>
            <Link to="/denunciar">Denunciar uma página</Link>
            <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
          </nav>
        </div>
        {LEGAL.nome ? (
          <p className="mk-largura mk-rodape__legal">
            {[LEGAL.nome, LEGAL.documento, LEGAL.endereco].filter(Boolean).join(' · ')}
          </p>
        ) : null}
      </footer>
    </div>
  );
}
