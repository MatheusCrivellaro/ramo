import type { OpenNow } from '../../types/page';
import './OpenNowBadge.css';

/** Plaquinha de aberto/fechado, calculada pelos horários do dono. */
export function OpenNowBadge({ openNow }: { openNow: OpenNow }) {
  return (
    <div className={`open-now-badge${openNow.open ? ' is-open' : ' is-closed'}`}>
      <span className="open-now-badge__dot" aria-hidden="true" />
      {openNow.label}
    </div>
  );
}
