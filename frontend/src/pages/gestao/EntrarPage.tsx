import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as gestao from '../../api/gestaoClient';
import { useAuth } from '../../auth/AuthContext';
import { useAcao } from '../../components/admin/Conta/useAcao';
import '../../components/gestao/gestao.css';
import { Logo } from '../../components/Logo/Logo';
import { NotFoundPage } from '../../components/NotFoundPage/NotFoundPage';
import { useNoindex } from '../../hooks/useNoindex';
import { usePageTitle } from '../../hooks/usePageTitle';

/** Segunda etapa da entrada: além da senha, um código de 6 números enviado por e-mail. */
export function EntrarPage() {
  const { user } = useAuth();
  return user?.admin ? <Codigo email={user.email} /> : <NotFoundPage />;
}

function Codigo({ email }: { email: string }) {
  usePageTitle('Entrar no admin · Ramo');
  useNoindex();
  const navigate = useNavigate();
  const { from } = (useLocation().state ?? {}) as { from?: string };
  const [pedido, setPedido] = useState(false);
  const [codigo, setCodigo] = useState('');
  const { busy, rodar, aviso } = useAcao();

  const pedir = () =>
    rodar(async () => {
      const { sent } = await gestao.enviarCodigo();
      setPedido(true);
      setCodigo('');
      return sent ? 'Código enviado. Ele vale por 10 minutos.' : 'Já mandamos um código há menos de um minuto. Use aquele.';
    });

  function entrar(e: FormEvent) {
    e.preventDefault();
    void rodar(async () => {
      await gestao.entrar(codigo);
      navigate(from ?? '/admin', { replace: true });
    });
  }

  return (
    <div className="ramo-admin gestao-entrar">
      <main className="adm-card">
        <Logo />
        <h1 className="adm-section-title">Entrar no admin</h1>
        <p className="adm-section-help">
          {pedido ? 'Digite os 6 números que chegaram em' : 'Vamos mandar um código de 6 números para'} <strong>{email}</strong>.
        </p>
        {pedido ? (
          <form onSubmit={entrar}>
            <label className="adm-label" htmlFor="codigo">Código</label>
            <input id="codigo" className="adm-input gestao-entrar__codigo" inputMode="numeric" autoComplete="one-time-code"
              required autoFocus maxLength={12} value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>{busy ? 'Um momento…' : 'Entrar'}</button>
          </form>
        ) : null}
        {aviso}
        <button type="button" className={`adm-btn ${pedido ? 'adm-btn--ghost' : 'adm-btn--primary'}`} disabled={busy} onClick={pedir}>
          {pedido ? 'Mandar outro código' : busy ? 'Enviando…' : 'Mandar o código'}
        </button>
        <Link to="/painel" className="adm-btn adm-btn--ghost">Voltar ao meu painel</Link>
      </main>
    </div>
  );
}
