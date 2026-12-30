import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../../api/adminClient';
import { ApiError } from '../../types/admin';
import { AuthLayout } from './AuthLayout';
import { Campo } from './Campo';

/** Pede o link de nova senha. A resposta é a mesma exista ou não a conta. */
export function ForgotPage() {
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setError('Digite o e-mail da sua conta.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.forgotPassword(email.trim());
      setEnviado(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível enviar. Tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={enviado ? 'Olhe seu e-mail' : 'Esqueceu a senha?'}>
      {enviado ? (
        <p className="auth__sub" role="status">
          Se houver uma conta com {email.trim()}, o link para criar outra senha chega em instantes. Confira também o spam.
        </p>
      ) : (
        <>
          <p className="auth__sub">Mandamos um link para você criar outra senha.</p>
          <form className="auth-form" onSubmit={submit} noValidate>
            <Campo label="E-mail da conta" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            {error ? <p className="auth-form__error" role="alert">{error}</p> : null}
            <button type="submit" className="auth-form__submit" disabled={busy}>
              {busy ? 'Enviando…' : 'Enviar link'}
            </button>
          </form>
        </>
      )}
      <p className="auth__pe">
        <Link to="/entrar">Voltar para entrar</Link>
      </p>
    </AuthLayout>
  );
}
