import type { PageCover } from '../../types/page';
import './Banner.css';

/** O alto da página: cor, degradê, estampa, foto ou toldo, com recorte e frase opcionais. */
export function Banner({ cover }: { cover: PageCover }) {
  if (cover.type === 'toldo') return <div className="ramo-toldo" aria-hidden="true" />;

  return (
    <div
      className={`ramo-cover ramo-cover--${cover.type} ramo-cover--${cover.altura ?? 'media'} corte-${cover.forma ?? 'reto'} foco-${cover.foco ?? 'centro'}`}
    >
      <div className="ramo-cover__arte" aria-hidden="true" />
      {cover.texto ? (
        <p className="ramo-cover__texto">
          <span>{cover.texto}</span>
        </p>
      ) : null}
    </div>
  );
}
