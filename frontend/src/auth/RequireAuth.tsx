import { useState } from 'react';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LogoMark } from '../components/Logo/Logo';
import { useAuth } from './AuthContext';

/** Guarda de rota: enquanto verifica a sessão mostra um estado neutro;
 * sem sessão, manda para /entrar guardando a rota de origem. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'checking') {
    return (
      <div className="carregando" role="status" aria-label="Verificando sessão">
        <LogoMark />
      </div>
    );
  }

  if (status === 'signed-out') {
    return <Navigate to="/entrar" replace state={{ from: location.pathname + location.search }} />;
  }

  return <>{children}</>;
}

/** Inverso: se já está logado, /entrar e /criar levam direto pro painel. */
export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  // Só vale para quem CHEGA logado: quem acabou de entrar por aqui é levado pela própria tela.
  const [chegou, setChegou] = useState(status);
  if (chegou === 'checking' && status !== 'checking') setChegou(status);
  if (chegou === 'signed-in') {
    return <Navigate to="/painel" replace />;
  }
  return <>{children}</>;
}
