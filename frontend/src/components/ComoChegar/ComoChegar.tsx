import { useEffect, useRef } from 'react';
import { urlDoWaze } from '../../utils/lugar';
import type { Lugar } from '../../utils/lugar';
import './ComoChegar.css';

/** Pergunta em qual aplicativo abrir o endereço. */
export function ComoChegar({ url, lugar, onFechar }: { url: string; lugar: Lugar; onFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal?.(), []);
  // Fechar pelo próprio diálogo devolve o foco ao link tocado; o onClose avisa quem abriu.
  const fechar = () => (ref.current?.close ? ref.current.close() : onFechar());

  return (
    <dialog ref={ref} className="como-chegar" aria-labelledby="como-chegar-titulo" onClose={onFechar} onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="como-chegar__corpo">
        <h2 id="como-chegar-titulo">Abrir em qual mapa?</h2>
        {lugar.texto ? <p>{lugar.texto}</p> : null}
        <a href={url.split('#')[0]} target="_blank" rel="noopener noreferrer" onClick={fechar}>Google Maps</a>
        <a href={urlDoWaze(lugar)} target="_blank" rel="noopener noreferrer" onClick={fechar}>Waze</a>
        <button type="button" onClick={fechar}>Cancelar</button>
      </div>
    </dialog>
  );
}
