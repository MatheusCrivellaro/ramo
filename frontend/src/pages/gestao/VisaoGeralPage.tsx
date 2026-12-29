import { Link } from 'react-router-dom';
import { dinheiro, numero } from '../../components/gestao/Etiquetas';
import { Filtros, useFiltro, useGrupos } from '../../components/gestao/Filtros';
import { NumerosDoFiltro } from '../../components/gestao/NumerosDoFiltro';
import { NOME_PLANO } from '../../data/plans';
import type { Plan } from '../../types/admin';

/** Números de todas as contas, ou só das que passam no filtro. */
export function VisaoGeralPage() {
  const { filtro, mudar, query } = useFiltro();
  const { grupos } = useGrupos();
  return (
    <div className="adm-panel gestao-tela">
      <h1 className="adm-screen-title">Visão geral</h1>
      <Filtros filtro={filtro} mudar={mudar} grupos={grupos} />
      <NumerosDoFiltro filtro={filtro}>
        {(n, dias) => (
          <>
            <section className="adm-card" aria-label="Contas">
              <dl className="gestao-totais">
                <Total nome="Contas" valor={numero(n.accounts)} />
                {(Object.keys(n.byPlan) as Plan[]).map((p) => <Total key={p} nome={`No ${NOME_PLANO[p]}`} valor={numero(n.byPlan[p])} />)}
                <Total nome="Pagando" valor={numero(n.paying)} />
                <Total nome="Com plano cedido" valor={numero(n.granted)} />
                <Total nome="Páginas no ar" valor={numero(n.onAir)} />
                <Total nome="Suspensas" valor={numero(n.suspended)} />
                <Total nome="Bloqueadas" valor={numero(n.blocked)} />
                <Total nome="Contatos guardados" valor={numero(n.contacts)} />
                <Total nome={`Recebido em ${dias === 365 ? '1 ano' : `${dias} dias`}`} valor={dinheiro(n.revenueCents)} />
              </dl>
              <Link to={`/admin/contas?${query}`} className="adm-btn adm-btn--secondary adm-btn--sm">Ver estas contas</Link>
            </section>
            <section className="adm-card">
              <h2 className="adm-section-title">Páginas mais visitadas</h2>
              {n.topPages.length ? (
                <ol className="gestao-campeas">
                  {n.topPages.map((p) => (
                    <li key={p.id}>
                      <Link to={`/admin/contas/${p.id}`}>{p.displayName}</Link>
                      <span className="adm-help">{p.slug}</span>
                      <strong>{numero(p.views)}</strong>
                    </li>
                  ))}
                </ol>
              ) : <p className="adm-help">Nenhuma visita neste período.</p>}
            </section>
          </>
        )}
      </NumerosDoFiltro>
    </div>
  );
}

function Total({ nome, valor }: { nome: string; valor: string }) {
  return (
    <div>
      <dt>{nome}</dt>
      <dd>{valor}</dd>
    </div>
  );
}
