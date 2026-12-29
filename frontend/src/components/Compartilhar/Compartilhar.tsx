import { useState } from 'react';
import { copiar } from '../../utils/copiar';
import './Compartilhar.css';

/** Mandar a página para alguém: o menu do aparelho ou, sem ele, copiar o endereço. */
export function Compartilhar({ nome }: { nome: string }) {
  const [copiado, setCopiado] = useState(false);

  async function compartilhar() {
    const url = window.location.origin + window.location.pathname;
    if (navigator.share) {
      try {
        return await navigator.share({ title: nome, url });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // a pessoa desistiu
      }
    }
    if (!(await copiar(url))) return;
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2200);
  }

  return (
    <button type="button" className="compartilhar" aria-label="Compartilhar esta página" onClick={compartilhar}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 15V3M7.500 7 12 2.800 16.500 7M5 12v7a1.500 1.500 0 0 0 1.500 1.500h11A1.500 1.500 0 0 0 19 19v-7" />
      </svg>
      <span role="status">{copiado ? 'Endereço copiado' : ''}</span>
    </button>
  );
}
