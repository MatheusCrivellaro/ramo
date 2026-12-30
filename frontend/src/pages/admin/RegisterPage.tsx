import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as api from '../../api/adminClient';
import { useAuth } from '../../auth/AuthContext';
import { PUBLIC_HOST } from '../../config';
import { EXEMPLOS } from '../../data/exemplos';
import { useSlugAvailability } from '../../hooks/useSlugAvailability';
import { ApiError } from '../../types/admin';
import { SLUG_PATTERN, slugify } from '../../utils/slug';
import { toThemeInput } from '../../utils/themeInput';
import { AuthLayout } from './AuthLayout';
import { Campo } from './Campo';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Cadastro. Ao terminar, a pessoa já entra, com a página vestida com o ramo escolhido. */
export function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [q] = useSearchParams();
  const [displayName, setDisplayName] = useState(q.get('nome') ?? '');
  const [slug, setSlug] = useState((q.get('slug') ?? slugify(q.get('nome') ?? '')).toLowerCase());
  // Endereço que veio da home conta como escolhido: mexer no nome não o troca.
  const [slugTouched, setSlugTouched] = useState(q.has('slug'));
  const [loja, setLoja] = useState(() => EXEMPLOS.find((e) => e.ramo === q.get('ramo')));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const disponibilidade = useSlugAvailability(slug);
  const form = useRef<HTMLFormElement>(null);

  // O primeiro campo com erro pode estar fora da tela, ainda mais com o teclado aberto.
  useEffect(() => {
    if (Object.keys(erros).length > 0) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [erros]);

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!displayName.trim()) e.displayName = 'Escreva o nome do negócio.';
    if (!SLUG_PATTERN.test(slug)) e.slug = 'Use de 3 a 30 letras minúsculas, números ou hífen.';
    else if (disponibilidade === 'ocupado') e.slug = 'Este endereço já tem dono. Tente outro.';
    if (!EMAIL_PATTERN.test(email.trim())) e.email = 'Confira o e-mail.';
    if (password.length < 8) e.password = 'A senha precisa de pelo menos 8 caracteres.';
    return e;
  }

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    const e = validate();
    setErros(e);
    if (Object.keys(e).length > 0) return;

    setSubmitting(true);
    try {
      await api.register({ displayName: displayName.trim(), slug, email: email.trim(), password });
    } catch (err) {
      if (err instanceof ApiError) {
        const campos: Record<string, string> = {};
        for (const fe of err.problem?.errors ?? []) if (fe.field) campos[fe.field] = fe.message;
        setErros(campos);
        if (Object.keys(campos).length === 0) setError(err.message);
      } else {
        setError('Não foi possível criar a conta. Confira sua internet e tente de novo.');
      }
      setSubmitting(false);
      return;
    }

    try {
      const plano = q.get('plano');
      await login(email.trim(), password);
      // Vestir a página é um agrado: se falhar, a conta está criada do mesmo jeito.
      if (loja) await api.patchMyPage({ theme: toThemeInput(loja.theme) }).catch(() => undefined);
      navigate(plano ? `/painel/plano?assinar=${plano}&ciclo=${q.get('ciclo') ?? 'MENSAL'}` : '/painel', { replace: true });
    } catch {
      navigate('/entrar', { replace: true, state: { notice: 'Conta criada. Entre com seu e-mail e senha.' } });
    }
  }

  return (
    <AuthLayout title="Crie sua página grátis" subtitle="Leva poucos campos e não pede cartão." loja={loja} nome={displayName}>
      <form ref={form} className="auth-form" onSubmit={handleSubmit} noValidate>
        <fieldset className="auth__ramos">
          <legend>O que você faz?</legend>
          {EXEMPLOS.map((e) => (
            <button key={e.ramo} type="button" aria-pressed={loja?.ramo === e.ramo} onClick={() => setLoja(e)}>
              {e.rotulo}
            </button>
          ))}
          <button type="button" aria-pressed={!loja} onClick={() => setLoja(undefined)}>
            Outro
          </button>
        </fieldset>
        <Campo
          label="Nome do negócio"
          autoComplete="organization"
          value={displayName}
          maxLength={80}
          onChange={(e) => {
            setDisplayName(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
          erro={erros.displayName}
        />
        <Campo
          label="Endereço da página"
          prefixo={`${PUBLIC_HOST}/`}
          value={slug}
          maxLength={30}
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value.toLowerCase());
          }}
          erro={erros.slug}
          dica={
            <span aria-live="polite">
              {PUBLIC_HOST}/{slug || 'seu-negocio'}
              {disponibilidade === 'livre' ? ' está livre' : disponibilidade === 'ocupado' ? ' já tem dono' : ''}
            </span>
          }
        />
        <Campo label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} erro={erros.email} />
        <Campo
          label="Senha"
          type="password"
          autoComplete="new-password"
          value={password}
          maxLength={100}
          onChange={(e) => setPassword(e.target.value)}
          erro={erros.password}
          dica="Pelo menos 8 caracteres."
        />
        {error ? <p className="auth-form__error" role="alert">{error}</p> : null}
        <p className="auth-form__hint">
          Ao criar a conta, você confirma que tem 18 anos ou mais, aceita os{' '}
          <a href="/termos" target="_blank" rel="noopener">termos de uso</a> e diz que leu a{' '}
          <a href="/privacidade" target="_blank" rel="noopener">política de privacidade</a>.
        </p>
        <button type="submit" className="auth-form__submit" disabled={submitting}>
          {submitting ? 'Criando…' : 'Criar minha página'}
        </button>
      </form>
      <p className="auth__pe">
        Já tem conta? <Link to="/entrar">Entrar</Link>
      </p>
    </AuthLayout>
  );
}
