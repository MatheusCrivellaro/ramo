import { useState } from 'react';
import type { Exemplo } from '../../../data/exemplos';
import { QR_PAGINA } from '../qrs';
import './demos.css';

/** Folhas com o QR Code da página, sobre o balcão. */
export function Cartaz({ loja }: { loja: Exemplo }) {
  const folha = (classe: string) => (
    <div className={`demo-cartaz ${classe}`} aria-hidden="true">
      <i className="demo-faixa" style={{ background: loja.theme.accentColor }} />
      <strong>{loja.displayName}</strong>
      <svg viewBox={`0 0 ${QR_PAGINA.lado} ${QR_PAGINA.lado}`}>
        <path d={QR_PAGINA.d} />
      </svg>
      <span>Aponte a câmera</span>
    </div>
  );
  return (
    <div className="demo-balcao">
      {folha('demo-cartaz--vitrine')}
      {folha('demo-cartaz--mesa')}
      <div className="demo-balcao__tampo" />
    </div>
  );
}

const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const VISITAS = [18, 24, 21, 33, 58, 71, 46];
const NO_DIA = ['na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado', 'no domingo'];

/** Visitas da semana; tocar numa barra troca o dia. */
export function Numeros() {
  const [dia, setDia] = useState(5);
  const max = Math.max(...VISITAS);
  return (
    <div className="demo-papel demo-numeros">
      <p aria-live="polite">
        <strong>{VISITAS[dia]}</strong> visitas {NO_DIA[dia]}
      </p>
      <div className="demo-numeros__barras">
        {VISITAS.map((v, i) => (
          <button
            key={SEMANA[i]}
            type="button"
            aria-pressed={dia === i}
            aria-label={`${SEMANA[i]}, ${v} visitas`}
            onClick={() => setDia(i)}
            onMouseEnter={() => setDia(i)}
          >
            <span style={{ '--h': v / max } as React.CSSProperties} />
            {SEMANA[i]}
          </button>
        ))}
      </div>
      <ul>
        <li>
          Instagram <b>62%</b>
        </li>
        <li>
          Cartaz do balcão <b>23%</b>
        </li>
        <li>
          Google <b>15%</b>
        </li>
      </ul>
      <small>Números de exemplo</small>
    </div>
  );
}
