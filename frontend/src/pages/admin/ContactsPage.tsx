import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../../api/adminClient';
import { usePageData } from '../../admin/PageDataContext';
import { baixar } from '../../components/admin/baixar';
import { ApiError } from '../../types/admin';
import type { ContactResponse } from '../../types/admin';
import { buildWaMeUrl } from '../../utils/waMe';
import { Icone } from '../../components/admin/Icone';
import './ContactsPage.css';

function Contato({ c }: { c: ContactResponse }) {
  const telefone = c.phone?.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
  const whats = c.phone ? buildWaMeUrl(c.phone) : null;
  return (
    <>
      {whats ? (
        <a href={whats} target="_blank" rel="noopener noreferrer" aria-label={`Chamar ${c.name} no WhatsApp, ${telefone}`}>{telefone}</a>
      ) : telefone ? <span>{telefone}</span> : null}
      {/* Quem digita o e-mail é o visitante: sem isto, um "?bcc=" no meio viraria outro destinatário. */}
      {c.email ? <a href={`mailto:${encodeURIComponent(c.email).replace('%40', '@')}`}>{c.email}</a> : null}
    </>
  );
}

function formatData(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** /painel/contatos — contatos captados pelo bloco "Receba novidades" (LGPD). */
export function ContactsPage() {
  const { page } = usePageData();
  const [contacts, setContacts] = useState<ContactResponse[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const buscaId = useId();

  useEffect(() => {
    let cancelled = false;
    api.getContacts()
      .then((list) => { if (!cancelled) setContacts(list); })
      .catch(() => { if (!cancelled) setErro('Não deu para carregar os contatos.'); });
    return () => { cancelled = true; };
  }, []);

  async function excluir(id: string) {
    try {
      await api.deleteContact(id);
      setContacts((list) => (list ? list.filter((c) => c.id !== id) : list));
      setConfirming(null);
    } catch {
      setErro('Não deu para excluir. Tente de novo.');
    }
  }

  async function exportar() {
    setExportando(true);
    try {
      baixar(await api.fetchContactsCsv(), 'contatos.csv');
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 402)) setErro('Não deu para exportar. Tente de novo.');
    } finally {
      setExportando(false);
    }
  }

  const bloqueados = (contacts ?? []).filter((c) => c.locked).length;
  const filtrados = (contacts ?? []).filter((c) => {
    const q = busca.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q)
      || (c.email ?? '').toLowerCase().includes(q)
      || (c.phone ?? '').includes(q.replace(/\D/g, '') || q);
  });

  if (erro && !contacts) {
    return <div className="adm-empty"><p>{erro}</p></div>;
  }
  if (!contacts) {
    return <p className="adm-help">Carregando contatos…</p>;
  }

  return (
    <div className="contacts-page">
      <div className="adm-page-header">
        <h1 className="adm-screen-title">Contatos</h1>
        {contacts.length > 0 ? (
          <button type="button" className="adm-btn adm-btn--secondary" onClick={exportar} disabled={exportando}>
            {exportando ? 'Exportando…' : 'Baixar planilha'}
          </button>
        ) : null}
      </div>
      <p className="adm-help">
        Quem pediu novidades na sua página. Se alguém quiser sair da lista, exclua aqui.
      </p>

      {contacts.length === 0 ? (
        <div className="adm-empty">
          <p>
            {page?.contactCapture.enabled
              ? 'Nenhum contato ainda. Divulgue sua página para as pessoas deixarem o contato.'
              : 'Nenhum contato ainda. Ligue a Lista de novidades em Página, na aba Recursos.'}
          </p>
          {page?.contactCapture.enabled
            ? <Link className="adm-btn adm-btn--primary" to="/painel/divulgacao">Divulgar minha página</Link>
            : <Link className="adm-btn adm-btn--primary" to="/painel">Abrir a Página</Link>}
        </div>
      ) : (
        <>
          <div className="adm-field contacts-page__busca">
            <label className="adm-label" htmlFor={buscaId}>Buscar</label>
            <input id={buscaId} className="adm-input" placeholder="nome, e-mail ou telefone"
              value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          {erro ? <p className="adm-error-text" role="alert">{erro}</p> : null}
          {bloqueados > 0 ? (
            <p className="aviso-plano">
              <span>
                {bloqueados === 1 ? '1 contato passou' : `${bloqueados} contatos passaram`} do limite do seu plano. Eles estão guardados e aparecem inteiros quando você assinar.
              </span>
              <Link to="/painel/plano">Ver planos</Link>
            </p>
          ) : null}
          <ul className="contacts-page__list">
            {filtrados.map((c) => (
              <li key={c.id} className="contacts-page__item adm-card" data-excluindo={confirming === c.id || undefined}>
                <div className="contacts-page__info">
                  <strong>{c.name}</strong>
                  <span className="contacts-page__contato">{c.locked ? 'Acima do limite do seu plano' : <Contato c={c} />}</span>
                  <span className="contacts-page__meta">
                    Aceitou receber novidades em {formatData(c.createdAt)}
                  </span>
                  {c.consentText ? (
                    <details className="contacts-page__meta">
                      <summary>Ver a autorização</summary>
                      <p>"{c.consentText}"</p>
                    </details>
                  ) : null}
                </div>
                {confirming === c.id ? (
                  <span className="contacts-page__confirm">
                    <span>Excluir {c.locked ? 'este contato' : c.name} de vez?</span>
                    <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => excluir(c.id)}>
                      Excluir
                    </button>
                    <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setConfirming(null)}>
                      Manter
                    </button>
                  </span>
                ) : (
                  <button type="button" className="adm-btn adm-btn--icon adm-btn--sm"
                    aria-label={`Excluir "${c.name}"`} onClick={() => setConfirming(c.id)}>
                    <Icone nome="lixeira" size={18} />
                  </button>
                )}
              </li>
            ))}
            {filtrados.length === 0 ? (
              <li className="adm-help">Nada encontrado para "{busca}".</li>
            ) : null}
          </ul>
        </>
      )}
    </div>
  );
}
