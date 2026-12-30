import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useContaAberta, usePainelApi } from '../../admin/PainelContext';
import type { LinkHealthResponse } from '../../types/admin';
import './HealthPage.css';

const STATUS_LABEL: Record<LinkHealthResponse['status'], string> = {
  UNCHECKED: 'Ainda não verificado',
  OK: 'Funcionando',
  BROKEN: 'Quebrado',
};

const STATUS_CLASS: Record<LinkHealthResponse['status'], string> = {
  UNCHECKED: 'adm-badge',
  OK: 'adm-badge adm-badge--ok',
  BROKEN: 'adm-badge adm-badge--danger',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

/** Guardião: situação de cada link na última checagem. */
export function HealthPage() {
  const api = usePainelApi();
  const conta = useContaAberta();
  const editor = conta ? `/admin/contas/${conta.id}/pagina` : '/painel';
  const [items, setItems] = useState<LinkHealthResponse[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getLinksHealth()
      .then((res) => {
        if (!cancelled) setItems(res);
      })
      .catch(() => {
        if (!cancelled) setError('Não foi possível carregar os links.');
      });
    return () => {
      cancelled = true;
    };
  }, [api]);

  const brokenCount = items?.filter((i) => i.status === 'BROKEN').length ?? 0;

  return (
    <div className="adm-panel">
      <div className="adm-page-header">
        <h1 className="adm-screen-title">Saúde dos links</h1>
      </div>

      <p className="adm-section-help">
        Abrimos cada link algumas vezes por dia e avisamos se algum parar de funcionar. Links novos entram na próxima conferência.
      </p>

      {error ? <p className="adm-error-text">{error}</p> : null}

      {brokenCount > 0 ? (
        <div className="adm-card health-page__alert">
          <span className="adm-badge adm-badge--danger adm-badge--dot">{brokenCount === 1 ? '1 link quebrado' : `${brokenCount} links quebrados`}</span>
          <p className="adm-help" style={{ margin: 0 }}>
            Abra o item, confira o endereço e cole de novo.
          </p>
        </div>
      ) : null}

      {items === null ? (
        <p className="adm-help">Carregando…</p>
      ) : items.length === 0 ? (
        <div className="adm-empty">
          <p>Nenhum link cadastrado ainda.</p>
          <Link className="adm-btn adm-btn--primary" to={editor}>Adicionar link</Link>
        </div>
      ) : (
        <ul className="health-page__list">
          {items.map((item) => (
            <li key={item.linkId} className={`adm-card health-page__row${item.status === 'BROKEN' ? ' is-broken' : ''}`}>
              <div className="health-page__row-main">
                <span className="health-page__title">{item.title}</span>
                <a className="health-page__url" href={item.url} target="_blank" rel="noopener noreferrer">
                  {item.url}
                </a>
              </div>
              <div className="health-page__row-meta">
                <span className={STATUS_CLASS[item.status]}>{STATUS_LABEL[item.status]}</span>
                {item.lastCheckedAt ? <span className="adm-help" style={{ margin: 0 }}>Conferido em {formatDate(item.lastCheckedAt)}</span> : null}
              </div>
              {item.status === 'BROKEN' ? <Link className="adm-btn adm-btn--secondary" to={editor} aria-label={`Corrigir ${item.title}`}>Corrigir</Link> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
