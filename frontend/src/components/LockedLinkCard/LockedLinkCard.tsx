import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { LinkItem } from '../../types/page';
import './LockedLinkCard.css';

interface LockedLinkCardProps {
  link: LinkItem;
  /** Desbloqueio real (página pública). Ausente no preview do painel — aí o
   * cartão abre a própria URL direto (o dono conhece o próprio código). */
  onUnlock?: (link: LinkItem, code: string) => Promise<string | null>;
}

/** Cartão de link protegido por código — fricção intencional, não segurança. */
export function LockedLinkCard({ link, onUnlock }: LockedLinkCardProps) {
  const [code, setCode] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  /** O endereço liberado, para quando o navegador não deixa abrir a janela sozinha. */
  const [liberado, setLiberado] = useState<string | null>(null);
  const inputId = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || pending) return;
    if (!onUnlock) {
      // Preview do painel: o mapper mantém a URL — abre direto.
      if (link.url) window.open(link.url, '_blank', 'noopener');
      return;
    }
    setPending(true);
    setErro(null);
    try {
      const url = await onUnlock(link, code.trim());
      if (url) {
        window.open(url, '_blank', 'noopener');
        setLiberado(url);
        setCode('');
      } else {
        setErro('Código não confere.');
      }
    } catch (err) {
      // A mensagem vem do client (429 tem texto próprio; rede/5xx tem o genérico) —
      // não pode virar "muitas tentativas" para quem só está sem internet.
      setErro(err instanceof Error ? err.message : 'Não deu para abrir agora. Tente de novo em instantes.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="locked-link">
      <div className="locked-link__head">
        <span className="locked-link__cadeado" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </span>
        <h3 className="locked-link__title">
          {link.emoji ? `${link.emoji} ` : ''}
          {link.title}
        </h3>
      </div>
      {link.lockHint ? <p className="locked-link__hint">{link.lockHint}</p> : null}
      <form className="locked-link__form" onSubmit={submit}>
        <label className="locked-link__label" htmlFor={inputId}>
          Código de acesso
        </label>
        <div className="locked-link__row">
          <input
            id={inputId}
            className="locked-link__input"
            value={code}
            maxLength={32}
            autoComplete="off"
            onChange={(e) => {
              setCode(e.target.value);
              setErro(null);
            }}
          />
          <button type="submit" className="locked-link__btn" disabled={pending}>
            {pending ? 'Abrindo…' : 'Abrir'}
          </button>
        </div>
        {liberado ? (
          <p className="locked-link__hint" role="status">
            Código certo.{' '}
            <a href={liberado} target="_blank" rel="noopener noreferrer">
              Abrir agora
            </a>
          </p>
        ) : null}
        {erro ? (
          <p className="locked-link__erro" role="alert">
            {erro}
          </p>
        ) : null}
      </form>
    </div>
  );
}
