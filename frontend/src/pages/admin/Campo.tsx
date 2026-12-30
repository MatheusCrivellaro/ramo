import { useId, useState } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  erro?: string;
  dica?: ReactNode;
  /** Texto fixo antes do que a pessoa digita, como o começo do endereço. */
  prefixo?: string;
}

/** Campo das telas de entrada: rótulo, dica e erro ligados ao input. */
export function Campo({ label, erro, dica, prefixo, type, ...input }: Props) {
  const id = useId();
  const [visivel, setVisivel] = useState(false);
  const senha = type === 'password';
  return (
    <div className="auth-form__field">
      <label className="auth-form__label" htmlFor={id}>
        {label}
      </label>
      <div className="auth-form__caixa">
        {prefixo ? <span className="auth-form__prefixo" aria-hidden="true">{prefixo}</span> : null}
        <input
          id={id}
          className="auth-form__input"
          type={senha && visivel ? 'text' : type}
          aria-invalid={erro ? true : undefined}
          aria-describedby={[erro && `${id}-erro`, dica && `${id}-dica`].filter(Boolean).join(' ') || undefined}
          {...input}
        />
        {senha ? (
          <button type="button" className="auth-form__ver" aria-label="Mostrar a senha" aria-pressed={visivel} onClick={() => setVisivel((v) => !v)}>
            {visivel ? 'Ocultar' : 'Mostrar'}
          </button>
        ) : null}
      </div>
      {dica ? (
        <p className="auth-form__hint" id={`${id}-dica`}>
          {dica}
        </p>
      ) : null}
      {erro ? (
        <p className="auth-form__error" id={`${id}-erro`}>
          {erro}
        </p>
      ) : null}
    </div>
  );
}
