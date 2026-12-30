import { NavLink, Link, Outlet } from 'react-router-dom';
import { PageDataProvider } from '../../admin/PageDataContext';
import { SalvamentosProvider } from '../../admin/Salvamentos';
import { useFicha } from '../../pages/gestao/ContaAbertaLayout';
import { TopBar } from '../admin/AppShell/AppShell';

/** As telas do dono, abertas pelo admin. A faixa fica à vista o tempo todo: aqui tudo salva na página de outra pessoa. */
export function PaginaDaConta() {
  const { ficha } = useFicha();
  const base = `/admin/contas/${ficha.id}`;
  return (
    <SalvamentosProvider>
      <PageDataProvider>
        <div className="gestao-pagina">
          <div className="gestao-faixa">
            <span>Você está editando a página de <strong>{ficha.displayName}</strong></span>
            <Link to={base}>Voltar à ficha</Link>
          </div>
          <TopBar />
          <nav className="gestao-abas" aria-label="Partes da conta">
            <NavLink to={`${base}/pagina`}>Página</NavLink>
            <NavLink to={`${base}/numeros`}>Números</NavLink>
            <NavLink to={`${base}/saude`}>Saúde dos links</NavLink>
          </nav>
          <Outlet />
        </div>
      </PageDataProvider>
    </SalvamentosProvider>
  );
}
