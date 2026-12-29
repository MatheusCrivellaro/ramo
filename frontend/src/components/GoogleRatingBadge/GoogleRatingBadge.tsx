import type { GooglePublic } from '../../types/page';
import './GoogleRatingBadge.css';

/** Selo manual de avaliações: nota + estrelas + "Avalie no Google".
 * Sem logo do Google (branding guidelines) — só texto discreto. */
export function GoogleRatingBadge({ google }: { google: GooglePublic }) {
  const rating = google.rating ?? 0;
  const notaLabel = rating.toFixed(1).replace('.', ',');
  return (
    <div className="google-badge">
      <div className="google-badge__nota-wrap">
        <span className="google-badge__nota">{notaLabel}</span>
        <div className="google-badge__stars" role="img" aria-label={`Nota ${notaLabel} de 5`}>
          <span className="google-badge__stars-bg" aria-hidden="true">★★★★★</span>
          <span
            className="google-badge__stars-fill"
            aria-hidden="true"
            style={{ width: `${(Math.min(rating, 5) / 5) * 100}%` }}
          >
            ★★★★★
          </span>
        </div>
        <span className="google-badge__fonte">no Google</span>
      </div>
      {google.reviewUrl ? (
        <a className="google-badge__cta" href={google.reviewUrl} target="_blank" rel="noopener noreferrer">
          Avalie no Google
        </a>
      ) : null}
    </div>
  );
}
