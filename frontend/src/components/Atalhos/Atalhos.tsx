import { useRef } from 'react';
import type { LinkGroupData } from '../../types/page';
import './Atalhos.css';

/** Pular direto para uma seção. Só aparece quando há seções suficientes para se perder. */
export function Atalhos({ groups }: { groups: LinkGroupData[] }) {
  const ref = useRef<HTMLElement>(null);
  const comTitulo = groups.filter((g) => g.title);
  if (comTitulo.length < 3) return null;

  function ir(id: string) {
    const alvo = ref.current?.closest('.ramo-page')?.querySelector(`[data-grupo="${CSS.escape(id)}"]`);
    alvo?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  return (
    <nav className="atalhos" aria-label="Seções da página" ref={ref}>
      {comTitulo.map((g) => (
        <button key={g.id} type="button" onClick={() => ir(g.id)}>
          {g.title}
        </button>
      ))}
    </nav>
  );
}
