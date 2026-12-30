import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { setAdminCodeHandler } from '../../api/adminClient';
import * as gestao from '../../api/gestaoClient';
import { useAuth } from '../../auth/AuthContext';
import { useNoindex } from '../../hooks/useNoindex';
import { usePageTitle } from '../../hooks/usePageTitle';
import '../admin/AppShell/AppShell.css';
import { Icone } from '../admin/Icone';
import { Logo } from '../Logo/Logo';
import { NotFoundPage } from '../NotFoundPage/NotFoundPage';
import './gestao.css';
import { useCarregar } from './useCarregar';

const TELAS = [
  { to: '/admin', label: 'Visão geral', icone: 'numeros' },
  { to: '/admin/contas', label: 'Contas', icone: 'contatos' },
  { to: '/admin/grupos', label: 'Grupos', icone: 'conteudo' },
  { to: '/admin/registro', label: 'Registro', icone: 'relogio' },
] as const;

/** Moldura do admin. Quem não é admin vê a mesma tela de um endereço que não existe. */
export function Moldura() {
  const { user } = useAuth();
  return user?.admin ? <Dentro /> : <NotFoundPage />;
}

function Dentro() {
  usePageTitle('Admin · Ramo');
  useNoindex();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { dados: sessao, erro, recarregar } = useCarregar(gestao.getSessao);

  // Vale para qualquer chamada: a sessão de admin dura 8 horas e pode acabar no meio do trabalho.
  useEffect(() => {
    setAdminCodeHandler(() => navigate('/admin/entrar', { replace: true, state: { from: pathname + search } }));
    return () => setAdminCodeHandler(null);
  }, [navigate, pathname, search]);

  async function sair() {
    await gestao.sair().catch(() => undefined);
    navigate('/painel', { replace: true });
  }

  const itens = (classe: string) =>
    TELAS.map((t) => (
      <NavLink key={t.to} to={t.to} end={t.to === '/admin'} className={classe}>
        <Icone nome={t.icone} />
        <span>{t.label}</span>
      </NavLink>
    ));

  return (
    <div className="ramo-admin adm-shell gestao">
      <aside className="adm-sidebar">
        <Logo />
        <span className="gestao__selo">Admin</span>
        <nav className="adm-sidebar__nav" aria-label="Admin">{itens('adm-sidebar__item')}</nav>
        <div className="adm-sidebar__pe">
          <span className="adm-sidebar__email">{sessao?.email}</span>
          <Link to="/painel" className="adm-sidebar__item">
            <Icone nome="pagina" />
            <span>Meu painel</span>
          </Link>
          <button type="button" className="adm-sidebar__item" onClick={sair}>
            <Icone nome="sair" />
            <span>Sair do admin</span>
          </button>
        </div>
      </aside>
      <div className="adm-shell__main">
        <header className="gestao__topo">
          <span className="gestao__selo">Admin</span>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={sair}>Sair do admin</button>
        </header>
        <main className="adm-shell__content">
          {sessao ? <Outlet /> : erro ? <Falhou erro={erro} onTentar={recarregar} /> : <p className="adm-help">Carregando…</p>}
        </main>
      </div>
      <div className="adm-bottomnav">
        <nav className="adm-bottomnav__barra" aria-label="Admin">
          {itens('adm-bottomnav__item')}
          <Link to="/painel" className="adm-bottomnav__item">
            <Icone nome="pagina" />
            <span>Meu painel</span>
          </Link>
        </nav>
      </div>
    </div>
  );
}

export function Falhou({ erro, onTentar }: { erro: string; onTentar: () => void }) {
  return (
    <div className="adm-empty" role="alert">
      <p>{erro}</p>
      <button type="button" className="adm-btn adm-btn--secondary" onClick={onTentar}>Tentar de novo</button>
    </div>
  );
}
