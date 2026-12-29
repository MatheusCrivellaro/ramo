import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';

const LADO = 256;
const MIN = 4;
const MAX = 19;

/** Latitude e longitude em pixels do mapa inteiro naquele zoom (Web Mercator), e a volta. */
function paraPixels(lat: number, lng: number, zoom: number) {
  const mundo = LADO * 2 ** zoom;
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * mundo, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * mundo };
}

function paraPonto(x: number, y: number, zoom: number) {
  const mundo = LADO * 2 ** zoom;
  return { lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / mundo))) * 180) / Math.PI, lng: (x / mundo) * 360 - 180 };
}

interface Props {
  lat: number;
  lng: number;
  onMover: (lat: number, lng: number) => void;
}

/**
 * Mapa que anda por baixo de um pino parado no meio. Nasce travado: quem só está rolando
 * a tela com o dedo em cima dele não pode mudar o endereço da loja sem querer.
 */
export function MapaDoPino({ lat, lng, onMover }: Props) {
  const [zoom, setZoom] = useState(18);
  const [solto, setSolto] = useState(false);
  const [puxado, setPuxado] = useState({ x: 0, y: 0 });
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const salvo = paraPixels(lat, lng, zoom);
  const centro = { x: salvo.x - puxado.x, y: salvo.y - puxado.y };

  function mover(dx: number, dy: number) {
    const p = paraPonto(salvo.x + dx, salvo.y + dy, zoom);
    onMover(p.lat, p.lng);
  }

  function soltar(e: PointerEvent) {
    if (!inicio.current) return;
    mover(inicio.current.x - e.clientX, inicio.current.y - e.clientY);
    inicio.current = null;
    setPuxado({ x: 0, y: 0 });
  }

  const colunas = [-2, -1, 0, 1, 2];
  const cx = Math.floor(centro.x / LADO);
  const cy = Math.floor(centro.y / LADO);

  return (
    <div className="mapa-pino">
      <div
        className={`mapa-pino__area${solto ? ' is-solto' : ''}`}
        role={solto ? 'application' : 'img'}
        aria-label={solto ? 'Mapa. Arraste, ou use as setas do teclado, para pôr o pino na porta.' : 'Mapa com o pino no endereço escolhido.'}
        tabIndex={solto ? 0 : undefined}
        onPointerDown={(e) => {
          if (!solto) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          inicio.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => inicio.current && setPuxado({ x: e.clientX - inicio.current.x, y: e.clientY - inicio.current.y })}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onKeyDown={(e) => {
          const passo = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
          if (!passo || !solto) return;
          e.preventDefault();
          mover(passo[0], passo[1]);
        }}
      >
        {[-1, 0, 1].flatMap((j) =>
          colunas.map((i) => (
            <img
              key={`${zoom}/${cx + i}/${cy + j}`}
              src={`https://tile.openstreetmap.org/${zoom}/${cx + i}/${cy + j}.png`}
              alt=""
              draggable={false}
              style={{ transform: `translate(${(cx + i) * LADO - centro.x}px, ${(cy + j) * LADO - centro.y}px)` }}
            />
          )),
        )}
        <svg className="mapa-pino__pino" width="36" height="46" viewBox="0 0 36 46" aria-hidden="true">
          <path d="M18 1C8.6 1 1 8.5 1 17.800 1 30 18 45 18 45s17-15 17-27.200C35 8.5 27.400 1 18 1Z" fill="#e5432d" stroke="#fff" strokeWidth="2" />
          <circle cx="18" cy="18" r="6" fill="#fff" />
        </svg>
      </div>
      <div className="mapa-pino__zoom">
        <button type="button" aria-label="Aproximar" disabled={zoom >= MAX} onClick={() => setZoom(zoom + 1)}>+</button>
        <button type="button" aria-label="Afastar" disabled={zoom <= MIN} onClick={() => setZoom(zoom - 1)}>−</button>
      </div>
      <button type="button" className="mapa-pino__ajustar" onClick={() => setSolto(!solto)}>
        {solto ? 'Pronto' : 'Ajustar o pino'}
      </button>
      <a className="mapa-pino__credito" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
    </div>
  );
}
