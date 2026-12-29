import { useRef } from 'react';
import type { CSSProperties } from 'react';
import { useEntrada } from '../../../hooks/useEntrada';

/** Título que acende palavra por palavra quando entra na tela. */
export function Frase({ children }: { children: string }) {
  const h2 = useRef<HTMLHeadingElement>(null);
  useEntrada(h2);
  const palavras = children.split(' ');
  return (
    <h2 ref={h2} className="lp-frase">
      {palavras.map((p, i) => (
        <span key={i}>
          <span style={{ '--k': i / palavras.length } as CSSProperties}>{p}</span>{' '}
        </span>
      ))}
    </h2>
  );
}
