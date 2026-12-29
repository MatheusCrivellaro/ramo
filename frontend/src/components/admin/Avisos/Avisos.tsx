import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { usePageData } from '../../../admin/PageDataContext';
import * as api from '../../../api/adminClient';
import { useAuth } from '../../../auth/AuthContext';
import { ApiError } from '../../../types/admin';
import './Avisos.css';

const mensagem = (e: unknown) => (e instanceof ApiError ? e.message : 'Algo falhou. Confira sua internet e tente de novo.');

/** O que a pessoa precisa saber em qualquer tela do painel. */
export function Avisos() {
  return (
    <>
      <Suspensao />
      <TermosNovos />
    </>
  );
}

function Suspensao() {
  const { page, setPage } = usePageData();
  const [texto, setTexto] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const campo = useId();
  const suspensa = page?.suspended;
  if (!suspensa) return null;

  async function contestar(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErro(null);
    try {
      await api.appealSuspension(texto.trim());
      setPage((p) => (p?.suspended ? { ...p, suspended: { ...p.suspended, contested: true } } : p));
    } catch (err) {
      setErro(mensagem(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="adm-card aviso aviso--grave" aria-label="Página suspensa">
      <h2 className="adm-section-title">Sua página foi suspensa</h2>
      <p>
        <strong>Motivo:</strong> {suspensa.reason}
      </p>
      {suspensa.contested ? (
        <p>Recebemos sua contestação. A resposta vai para o seu e-mail.</p>
      ) : (
        <form onSubmit={contestar}>
          <label className="adm-label" htmlFor={campo}>
            Não concorda? Conte por quê, e uma pessoa vai rever a decisão.
          </label>
          <textarea id={campo} className="adm-input" rows={3} required maxLength={2000} value={texto}
            onChange={(e) => setTexto(e.target.value)} />
          {erro ? <p className="adm-error-text" role="alert">{erro}</p> : null}
          <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>
            {busy ? 'Enviando…' : 'Contestar'}
          </button>
        </form>
      )}
    </section>
  );
}

function TermosNovos() {
  const { user, refreshUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  if (!user?.termsPending) return null;

  async function aceitar() {
    setBusy(true);
    setErro(null);
    try {
      await api.acceptTerms();
      await refreshUser();
    } catch (err) {
      setErro(mensagem(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="adm-card aviso" aria-label="Termos de uso novos">
      <p>
        Atualizamos os <a href="/termos" target="_blank" rel="noopener">termos de uso</a> e a{' '}
        <a href="/privacidade" target="_blank" rel="noopener">política de privacidade</a>. Leia e confirme para continuar
        usando o Ramo.
      </p>
      {erro ? <p className="adm-error-text" role="alert">{erro}</p> : null}
      <button type="button" className="adm-btn adm-btn--primary" disabled={busy} onClick={aceitar}>
        {busy ? 'Um momento…' : 'Li e aceito os termos'}
      </button>
    </section>
  );
}
