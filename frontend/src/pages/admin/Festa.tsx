import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Confete } from '../../components/admin/Confete/Confete';
import './Festa.css';

/** Tela cheia de comemoração: compra confirmada e mês grátis. O foco vai para o título, para o leitor de tela anunciar. */
export function Festa({ titulo, children }: { titulo: string; children: ReactNode }) {
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    h1.current?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, []);
  return (
    <div className="festa">
      <Confete />
      <svg className="festa__folha" viewBox="0 0 92 92" aria-hidden="true">
        <path d="M0 92V46A46 46 0 0 1 46 0h46v46a46 46 0 0 1-46 46z" fill="#ffc933" />
        <path className="festa__certo" pathLength={1} d="M27 47l13 13 26-27" fill="none" stroke="#141a3a" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <h1 ref={h1} tabIndex={-1}>{titulo}</h1>
      {children}
    </div>
  );
}
