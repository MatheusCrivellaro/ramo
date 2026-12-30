import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { PageDataProvider, usePageData } from '../../../admin/PageDataContext';
import { SalvamentosProvider } from '../../../admin/Salvamentos';
import { useBrokenLinks } from '../../../admin/useBrokenLinks';
import { usePainelApi } from '../../../admin/PainelContext';
import { publicPageUrl } from '../../../api/adminClient';
import { useAuth } from '../../../auth/AuthContext';
import { NOME_PLANO } from '../../../data/plans';
import { usePageTitle } from '../../../hooks/usePageTitle';
import { Logo } from '../../Logo/Logo';
import { Avisos } from '../Avisos/Avisos';
import { Icone } from '../Icone';
import { PlanoDialog } from '../PlanoDialog/PlanoDialog';
import { useFecharFora } from '../../../hooks/useFecharFora';
import { ShareMenu } from '../ShareMenu/ShareMenu';
import './AppShell.css';

const PRINCIPAIS = [
  { to: '/painel', label: 'Página', icone: 'pagina' },
  { to: '/painel/metricas', label: 'Números', icone: 'numeros' },
  { to: '/painel/contatos', label: 'Contatos', icone: 'contatos' },
  { to: '/painel/divulgacao', label: 'Divulgar', icone: 'divulgar' },
] as const;

const OUTROS = [
  { to: '/painel/saude', label: 'Saúde dos links', icone: 'guardiao' },
  { to: '/painel/plano', label: 'Plano', icone: 'plano' },
  { to: '/painel/conta', label: 'Conta', icone: 'conta' },
] as const;

/** Moldura do painel: menu lateral no computador, barra de baixo no celular. */
export function AppShell() {
  usePageTitle('Painel · Ramo');
  return (
    <SalvamentosProvider>
      <PageDataProvider>
        <div className="ramo-admin adm-shell">
          <Sidebar />
          <div className="adm-shell__main">
            <TopBar />
            <main className="adm-shell__content">
              <Avisos />
              <Outlet />
            </main>
          </div>
          <BottomNav />
          <PlanoDialog />
        </div>
      </PageDataProvider>
    </SalvamentosProvider>
  );
}

function useSair() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return async () => {
    await logout();
    navigate('/entrar', { replace: true });
  };
}

type Item = (typeof PRINCIPAIS)[number] | (typeof OUTROS)[number];

function NavItem({ item, className, quebrados }: { item: Item; className: string; quebrados: number }) {
  return (
    <NavLink to={item.to} end={item.to === '/painel'} className={className}>
      <Icone nome={item.icone} />
      <span>{item.label}</span>
      {item.to === '/painel/saude' && quebrados > 0 ? (
        <span className="adm-nav-badge" aria-label={`${quebrados} ${quebrados === 1 ? 'link quebrado' : 'links quebrados'}`}>
          {quebrados}
        </span>
      ) : null}
    </NavLink>
  );
}

function Sidebar() {
  const { user } = useAuth();
  const quebrados = useBrokenLinks();
  const sair = useSair();
  return (
    <aside className="adm-sidebar">
      <Logo />
      <nav className="adm-sidebar__nav" aria-label="Painel">
        {[...PRINCIPAIS, ...OUTROS].map((item) => (
          <NavItem key={item.to} item={item} className="adm-sidebar__item" quebrados={quebrados} />
        ))}
      </nav>
      <div className="adm-sidebar__pe">
        {user?.admin ? <LinkDoAdmin /> : null}
        <span className="adm-sidebar__plano">Plano {NOME_PLANO[user?.plan ?? 'GRATIS']}</span>
        <span className="adm-sidebar__email">{user?.email}</span>
        <button type="button" className="adm-sidebar__item" onClick={sair}>
          <Icone nome="sair" />
          <span>Sair</span>
        </button>
      </div>
    </aside>
  );
}

/** Situação da página, o endereço e o botão que a põe no ar, sempre à mão. */
export function TopBar() {
  const api = usePainelApi();
  const { page, setPage } = usePageData();
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState(false);
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useFecharFora(ref, aberto, () => setAberto(false));
  if (!page) return <header className="adm-topbar" />;

  const url = publicPageUrl(page.slug);

  async function publicar(published: boolean) {
    setBusy(true);
    setErro(false);
    try {
      await api.patchMyPage({ published });
      setPage((p) => (p ? { ...p, published } : p));
      setAberto(false);
    } catch {
      setErro(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="adm-topbar">
      <div className="adm-topbar__situacao" ref={ref}>
        {page.suspended ? (
          <span className="adm-placa">Suspensa</span>
        ) : page.published ? (
          <button type="button" className="adm-placa is-no-ar" aria-expanded={aberto} aria-controls="adm-situacao" onClick={() => setAberto((v) => !v)}>
            No ar
            <Icone nome="seta" size={16} />
          </button>
        ) : (
          <span className="adm-placa">Fora do ar</span>
        )}
        <a href={url} target="_blank" rel="noopener">
          <span className="adm-topbar__endereco">{url.replace(/^https?:\/\//, '')}</span>
          <span className="adm-topbar__ver">Ver página</span>
        </a>
        {aberto ? (
          <div className="adm-topbar__menu adm-card" id="adm-situacao">
            <p>A página está no ar. Se tirar, quem abrir o link não encontra nada até a página voltar.</p>
            <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" disabled={busy} onClick={() => publicar(false)}>
              Tirar do ar
            </button>
          </div>
        ) : null}
      </div>
      <div className="adm-topbar__acoes">
        {erro ? <span className="adm-error-text" role="alert">Não deu certo. Tente de novo.</span> : null}
        {page.suspended ? null : page.published ? (
          <ShareMenu slug={page.slug} published />
        ) : (
          <button type="button" className="adm-btn adm-btn--sm adm-btn--primary" disabled={busy} onClick={() => publicar(true)}>
            Pôr no ar
          </button>
        )}
      </div>
    </header>
  );
}

/** Só para contas da equipe. */
function LinkDoAdmin() {
  return (
    <NavLink to="/admin" className="adm-sidebar__item">
      <Icone nome="guardiao" />
      <span>Admin do Ramo</span>
    </NavLink>
  );
}

function BottomNav() {
  const { user } = useAuth();
  const quebrados = useBrokenLinks();
  const sair = useSair();
  const { pathname } = useLocation();
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const noMais = OUTROS.some((o) => pathname === o.to || pathname.startsWith(`${o.to}/`));

  useEffect(() => setAberto(false), [pathname]);
  // O menu vem antes do botão no código: sem isto, o Tab sairia da página em vez de entrar nele.
  useEffect(() => {
    if (aberto) ref.current?.querySelector<HTMLElement>('#adm-mais a')?.focus();
  }, [aberto]);

  useFecharFora(ref, aberto, () => setAberto(false));

  return (
    <div className="adm-bottomnav" ref={ref}>
      {aberto ? (
        <nav className="adm-bottomnav__mais" id="adm-mais" aria-label="Mais opções">
          {OUTROS.map((item) => (
            <NavItem key={item.to} item={item} className="adm-sidebar__item" quebrados={quebrados} />
          ))}
          {user?.admin ? <LinkDoAdmin /> : null}
          <button type="button" className="adm-sidebar__item" onClick={sair}>
            <Icone nome="sair" />
            <span>Sair</span>
          </button>
        </nav>
      ) : null}
      <nav className="adm-bottomnav__barra" aria-label="Painel">
        {PRINCIPAIS.map((item) => (
          <NavItem key={item.to} item={item} className="adm-bottomnav__item" quebrados={0} />
        ))}
        <button
          type="button"
          className={`adm-bottomnav__item${noMais ? ' active' : ''}`}
          aria-expanded={aberto}
          aria-controls="adm-mais"
          onClick={() => setAberto((v) => !v)}
        >
          <Icone nome="mais" />
          <span>Mais</span>
          {quebrados > 0 ? <span className="adm-nav-badge" aria-label="Há link quebrado">{quebrados}</span> : null}
        </button>
      </nav>
    </div>
  );
}
