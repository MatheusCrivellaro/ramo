import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/Logo/Logo';
import { Fone } from '../../components/marketing/Fone';
import { EXEMPLOS } from '../../data/exemplos';
import type { Exemplo } from '../../data/exemplos';
import { useNoindex } from '../../hooks/useNoindex';
import { usePageTitle } from '../../hooks/usePageTitle';
import './AuthLayout.css';

interface Props {
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** A página ao lado do formulário. No cadastro, ela leva o nome que a pessoa digita. */
  loja?: Exemplo;
  nome?: string;
}

/** Moldura de entrar, criar conta e recuperar senha. */
export function AuthLayout({ title, subtitle, children, loja = EXEMPLOS[0], nome }: Props) {
  usePageTitle(`${title} · Ramo`);
  useNoindex();
  return (
    <div className="auth">
      <div className="auth__lado">
        <header>
          <Link to="/" className="auth__logo" aria-label="Ramo, página inicial">
            <Logo />
          </Link>
        </header>
        <main className="auth__miolo">
          <h1>{title}</h1>
          {subtitle ? <p className="auth__sub">{subtitle}</p> : null}
          {children}
        </main>
      </div>
      <div className="auth__cena" aria-hidden="true">
        <img src={loja.foto} alt="" />
        <Fone data={{ ...loja, displayName: nome?.trim() || loja.displayName }} />
      </div>
    </div>
  );
}
