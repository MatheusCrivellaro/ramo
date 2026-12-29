import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { ApiError } from '../../types/admin';
import { AuthLayout } from './AuthLayout';
import { Campo } from './Campo';

/** Tela de login. */
export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const state = (useLocation().state ?? {}) as { from?: string; notice?: string };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Preencha e-mail e senha.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(state.from ?? '/painel', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar. Confira sua internet e tente de novo.');
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Entre na sua conta">
      {state.notice ? <p className="auth-form__banner" role="status">{state.notice}</p> : null}
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <Campo label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Campo
          label="Senha"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          dica={<Link to="/esqueci">Esqueci a senha</Link>}
        />
        {error ? <p className="auth-form__error" role="alert">{error}</p> : null}
        <button type="submit" className="auth-form__submit" disabled={submitting}>
          {submitting ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <p className="auth__pe">
        Ainda não tem página? <Link to="/criar">Criar conta grátis</Link>
      </p>
    </AuthLayout>
  );
}
