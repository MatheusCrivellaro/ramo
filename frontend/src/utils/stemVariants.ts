import { buildStemPath, type Point } from './stemPath';
import type { StemStyle } from '../types/page';

/** Largura do "gutter" onde o Caule vive (px). O eixo é posicionado dentro dela. */
export const STEM_GUTTER = 26;

/**
 * Um ornamento do Caule, em coordenadas SVG já resolvidas. O `Stem` só precisa
 * mapear cada um para o elemento correspondente — toda a geometria mora aqui,
 * mantendo o componente fino. `cy` alimenta o atraso em cascata da animação.
 */
export type Ornament =
  | { kind: 'circle'; cx: number; cy: number; r: number; className: string }
  | { kind: 'path'; d: string; cy: number; className: string }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; cy: number; className: string };

export interface StemGeometry {
  /** Caminho da linha principal, ou null nos estilos sem traço contínuo (orvalho). */
  lineD: string | null;
  lineClassName: string;
  ornaments: Ornament[];
}

/** Eixo horizontal do Caule por estilo, dentro do gutter. */
function stemX(style: StemStyle, index: number, n: number): number {
  const t = n > 1 ? index / (n - 1) : 0;
  const c = STEM_GUTTER * 0.5;
  switch (style) {
    // Uma única sway lenta e de baixa amplitude — no lugar do sin(i*1.7) ruidoso.
    case 'broto':
      return c + Math.sin(t * 3.3 + 0.5) * STEM_GUTTER * 0.15;
    case 'trepadeira':
      return c + Math.sin(t * 2.6) * STEM_GUTTER * 0.17;
    case 'bambu':
      return c; // reto
    case 'orvalho':
      return c + Math.sin(t * 3.0 + 1.0) * STEM_GUTTER * 0.12;
    default:
      return c;
  }
}

/** Pontos do Caule: x pelo estilo, y medido (centro de cada cartão/cabeçalho). */
export function stemPoints(style: StemStyle, nodeYs: number[]): Point[] {
  const n = nodeYs.length;
  return nodeYs.map((y, i) => ({ x: stemX(style, i, n), y }));
}

/** Folha-amêndoa (dois quadráticos) com base em (cx,cy), apontando por `ang` graus. */
function leafPath(cx: number, cy: number, ang: number, len: number, wid: number): string {
  const a = (ang * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const px = Math.cos(a);
  const py = Math.sin(a);
  const tx = cx + dx * len;
  const ty = cy + dy * len;
  const mx = cx + dx * len * 0.5;
  const my = cy + dy * len * 0.5;
  const r = (v: number) => Math.round(v * 100) / 100;
  return (
    `M ${r(cx)} ${r(cy)}` +
    ` Q ${r(mx + px * wid)} ${r(my + py * wid)} ${r(tx)} ${r(ty)}` +
    ` Q ${r(mx - px * wid)} ${r(my - py * wid)} ${r(cx)} ${r(cy)} Z`
  );
}

/** Ponto sobre a Bézier cúbica do segmento p0→p1 (mesmos controles de buildStemPath). */
function cubicPoint(p0: Point, p1: Point, t: number): Point {
  const h = (p1.y - p0.y) / 2;
  const c1 = { x: p0.x, y: p0.y + h };
  const c2 = { x: p1.x, y: p1.y - h };
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p1.x,
    y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p1.y,
  };
}

/**
 * Constrói a geometria do Caule para um estilo, dados os pontos medidos.
 * As classes CSS vivem em Stem.css; a cor sai de --color-secondary.
 */
export function buildStem(style: StemStyle, points: Point[]): StemGeometry {
  const n = points.length;
  if (n === 0) return { lineD: null, lineClassName: 'caule-linha', ornaments: [] };

  const orn: Ornament[] = [];
  const gradient = style === 'broto' || style === 'trepadeira';
  const lineClassName = `caule-linha${gradient ? ' caule-linha--grad' : ''}`;
  let lineD: string | null = style === 'orvalho' ? null : buildStemPath(points);

  if (style === 'broto') {
    for (const p of points) orn.push({ kind: 'circle', cx: p.x, cy: p.y, r: 3.4, className: 'caule-no' });
    const last = points[n - 1];
    orn.push({ kind: 'path', d: leafPath(last.x, last.y + 5, 178, 9, 2.6), cy: last.y, className: 'caule-folha' });
  } else if (style === 'trepadeira') {
    points.forEach((p, i) => {
      const s = 1 - (i / Math.max(n - 1, 1)) * 0.42;
      const side = i % 2 === 0 ? 1 : -1;
      orn.push({ kind: 'path', d: leafPath(p.x, p.y, side * 52, 12 * s, 3.6 * s), cy: p.y, className: 'caule-folha' });
      orn.push({ kind: 'circle', cx: p.x, cy: p.y, r: 1.5, className: 'caule-no' });
    });
  } else if (style === 'bambu') {
    for (const p of points) {
      orn.push({ kind: 'line', x1: p.x - 3.4, y1: p.y, x2: p.x + 3.4, y2: p.y, cy: p.y, className: 'caule-gomo' });
    }
  } else if (style === 'orvalho') {
    for (let i = 0; i < n - 1; i++) {
      const segLen = Math.abs(points[i + 1].y - points[i].y);
      const steps = Math.max(2, Math.round(segLen / 8));
      for (let s = 1; s < steps; s++) {
        const q = cubicPoint(points[i], points[i + 1], s / steps);
        orn.push({ kind: 'circle', cx: q.x, cy: q.y, r: 0.95, className: 'caule-poeira' });
      }
    }
    for (const p of points) {
      orn.push({ kind: 'circle', cx: p.x, cy: p.y, r: 3.4, className: 'caule-gota' });
      orn.push({ kind: 'circle', cx: p.x - 1, cy: p.y - 1.1, r: 1.05, className: 'caule-brilho' });
    }
  }

  return { lineD, lineClassName, ornaments: orn };
}
