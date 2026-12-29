import type { PausePublic } from '../../types/page';
import './PauseBanner.css';

const DEFAULT_MESSAGE = 'Estamos em uma pausa. Voltamos em breve.';

/** Aviso do modo férias, no topo da página: é um recado, não um erro. */
export function PauseBanner({ pause }: { pause: PausePublic }) {
  const untilLabel = pause.until ? `Voltamos em ${pause.until.slice(8, 10)}/${pause.until.slice(5, 7)}` : null;
  return (
    <div className="pause-banner" role="status">
      <p className="pause-banner__message">{pause.message?.trim() || DEFAULT_MESSAGE}</p>
      {untilLabel ? <p className="pause-banner__until">{untilLabel}</p> : null}
    </div>
  );
}
