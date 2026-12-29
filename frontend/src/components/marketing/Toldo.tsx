import './Toldo.css';

/** Toldo listrado. Trocar `chave` desenrola o toldo de novo, gomo por gomo. */
export function Toldo({ a = 'var(--rm-tomato)', b = '#ffffff', chave }: { a?: string; b?: string; chave?: string }) {
  return (
    <div className="toldo" style={{ '--toldo-a': a, '--toldo-b': b } as React.CSSProperties} aria-hidden="true">
      <div className={`toldo__gomos${chave ? ' is-vivo' : ''}`} key={chave}>
        {Array.from({ length: 41 }, (_, i) => (
          <span key={i} style={{ '--i': Math.abs(i - 20) } as React.CSSProperties} />
        ))}
      </div>
    </div>
  );
}
