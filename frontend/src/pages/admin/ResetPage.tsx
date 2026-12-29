import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as api from '../../api/adminClient';
import { ApiError } from '../../types/admin';
import { AuthLayout } from './AuthLayout';
import { Campo } from './Campo';

/** Nova senha. O token vem depois do # para nunca ir parar em log de servidor. */
export function ResetPage() {
  const navigate = useNavigate();
  const [token] = useState(() => window.location.hash.slice(1));
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    window.history.replaceState(window.history.state, '', window.location.pathname);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError('A senha precisa de pelo menos 8 caracteres.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.resetPassword(token, password);
      navigate('/entrar', { replace: true, state: { notice: 'Senha trocada. Entre com a nova.' } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível trocar a senha. Tente de novo.');
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Crie uma senha nova">
      {token ? (
        <form className="auth-form" onSubmit={submit} noValidate>
          <Campo
            label="Nova senha"
            type="password"
            autoComplete="new-password"
            value={password}
            maxLength={100}
            onChange={(e) => setPassword(e.target.value)}
            dica="Pelo menos 8 caracteres."
          />
          {error ? <p className="auth-form__error" role="alert">{error}</p> : null}
          <button type="submit" className="auth-form__submit" disabled={busy}>
            {busy ? 'Salvando…' : 'Salvar senha'}
          </button>
        </form>
      ) : (
        <p className="auth__sub">Este link está incompleto. Abra o endereço inteiro que veio no e-mail.</p>
      )}
      <p className="auth__pe">
        <Link to="/esqueci">Pedir outro link</Link>
      </p>
    </AuthLayout>
  );
}
