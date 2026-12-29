import './Skeleton.css';

/** Estado de carregamento — um esqueleto discreto, no mesmo ritmo da coluna real. */
export function Skeleton() {
  return (
    <div className="skeleton" role="status" aria-label="Carregando página">
      <div className="skeleton__avatar" />
      <div className="skeleton__line skeleton__line--name" />
      <div className="skeleton__line skeleton__line--bio" />
      <div className="skeleton__cards">
        <div className="skeleton__card" />
        <div className="skeleton__card" />
        <div className="skeleton__card" />
      </div>
    </div>
  );
}
