import type { ReactNode } from 'react';
import type { PublicPageData } from '../../types/page';
import { LogoMark } from '../Logo/Logo';
import { PageRenderer } from '../PageRenderer/PageRenderer';
import '../../pages/PublicPage.css';
import './Fone.css';

type Props = { className?: string } & (
  | { data: PublicPageData; children?: never }
  | { data?: never; children: ReactNode }
);

/** Um celular com a página de verdade dentro: o mesmo renderizador que o cliente vê. Ou outra tela, em `children`. */
export function Fone({ data, children, className = '' }: Props) {
  return (
    <div className={`fone ${className}`} aria-hidden="true">
      <div className="fone__tela" inert>
        {data ? <PageRenderer data={data} demonstracao /> : children}
      </div>
    </div>
  );
}

/**
 * Dá corpo ao `Fone`: lateral e costas. Gira com `--giro` e `--inclina`, e segue o mouse por `--mx` e `--my`.
 * A lateral são fatias empilhadas; quem dá a volta inteira precisa de mais fatias para não abrir frestas.
 */
export function Fone3D({ children, volta = false }: { children: ReactNode; volta?: boolean }) {
  const fatias = volta ? 7 : 4;
  return (
    <div className="f3" aria-hidden="true">
      <div className="f3__corpo">
        {Array.from({ length: fatias }, (_, i) => (
          <i key={i} style={{ transform: `translateZ(${(-7 + (13 * i) / (fatias - 1)).toFixed(1)}px)` }} />
        ))}
        {volta && (
          <div className="f3__costas">
            <LogoMark />
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
