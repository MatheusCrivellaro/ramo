import { useId, useLayoutEffect, useMemo, useRef } from 'react';
import type { StemStyle } from '../../types/page';
import { buildStem, stemPoints, STEM_GUTTER } from '../../utils/stemVariants';
import './Stem.css';

export { STEM_GUTTER };

interface StemProps {
  /** posição vertical (em px, relativa ao topo da coluna) de cada nó/broto */
  nodeYs: number[];
  height: number;
  style: StemStyle;
  reducedMotion: boolean;
  /**
   * Muda quando o Caule deve *crescer de novo* (montagem, troca de estilo,
   * reconstrução ao dobrar uma aba). Mudanças só de `nodeYs`/`height` (ex.: um
   * resize) atualizam a geometria em silêncio, sem re-animar — foi o que resolveu
   * a jank de abrir/fechar.
   */
  growKey: number;
  /** Enquanto uma aba dobra, o Caule some para reconstruir já no estado final. */
  rebuilding?: boolean;
}

/**
 * O Caule — a assinatura visual do Ramo. Uma linha orgânica que desce pela
 * lateral esquerda da coluna de links, conectando cada cartão como um nó/broto.
 * O desenho de cada estilo vive em `utils/stemVariants`; aqui ficam só a
 * animação de crescimento e a montagem do SVG.
 */
export function Stem({ nodeYs, height, style, reducedMotion, growKey, rebuilding }: StemProps) {
  const pathRef = useRef<SVGPathElement>(null);
  const rawId = useId();
  const gradId = `caule-grad-${rawId.replace(/:/g, '')}`;

  const points = useMemo(() => stemPoints(style, nodeYs), [style, nodeYs]);
  const geom = useMemo(() => buildStem(style, points), [style, points]);
  const stemPresent = points.length > 0 && height > 0;

  useLayoutEffect(() => {
    const path = pathRef.current;
    if (!path) return;

    if (reducedMotion) {
      path.style.transition = 'none';
      path.style.strokeDasharray = 'none';
      path.style.strokeDashoffset = '0';
      return;
    }

    // Unidades normalizadas (pathLength={1} no <path>): o traço cobre o caminho
    // inteiro mesmo que a geometria mude no meio do crescimento (ex.: imagem lazy
    // carregando altera as alturas), sem dessincronizar o dash.
    path.style.transition = 'none';
    path.style.strokeDasharray = '1';
    path.style.strokeDashoffset = '1';
    // força reflow para o estado inicial valer antes da transição
    path.getBoundingClientRect();
    const raf = requestAnimationFrame(() => {
      path.style.transition = `stroke-dashoffset var(--dur-caule) var(--ease-out)`;
      path.style.strokeDashoffset = '0';
    });
    // depois de crescer, libera o traço para morphs silenciosos (resize)
    const done = window.setTimeout(() => {
      if (pathRef.current) pathRef.current.style.strokeDasharray = 'none';
    }, 960);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(done);
    };
    // Cresce na montagem (quando o <path> passa a existir: stemPresent false→true),
    // ao trocar de estilo e a cada reconstrução — nunca só porque a geometria mudou.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [growKey, style, reducedMotion, stemPresent]);

  if (!stemPresent) return null;

  const popDelay = (cy: number) =>
    reducedMotion ? undefined : { animationDelay: `${Math.min(cy / Math.max(height, 1), 1) * 620}ms` };
  const ornClass = (base: string) => (reducedMotion ? base : `${base} caule-anim`);

  return (
    <svg
      className={`caule${rebuilding ? ' caule--rebuild' : ''}`}
      width={STEM_GUTTER}
      height={height}
      viewBox={`0 0 ${STEM_GUTTER} ${height}`}
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="none"
    >
      {geom.lineClassName.includes('--grad') ? (
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-secondary)" />
            <stop offset="1" stopColor="color-mix(in srgb, var(--color-secondary) 55%, #ffffff)" />
          </linearGradient>
        </defs>
      ) : null}

      {geom.lineD ? (
        <path
          ref={pathRef}
          d={geom.lineD}
          pathLength={1}
          className={geom.lineClassName}
          style={geom.lineClassName.includes('--grad') ? { stroke: `url(#${gradId})` } : undefined}
        />
      ) : null}

      {/* re-montado a cada crescimento (key) para os ornamentos re-brotarem */}
      <g key={`${style}:${growKey}`}>
        {geom.ornaments.map((o, i) => {
          if (o.kind === 'circle') {
            return (
              <circle key={i} cx={o.cx} cy={o.cy} r={o.r} className={ornClass(o.className)} style={popDelay(o.cy)} />
            );
          }
          if (o.kind === 'line') {
            return (
              <line
                key={i}
                x1={o.x1}
                y1={o.y1}
                x2={o.x2}
                y2={o.y2}
                className={ornClass(o.className)}
                style={popDelay(o.cy)}
              />
            );
          }
          return <path key={i} d={o.d} className={ornClass(o.className)} style={popDelay(o.cy)} />;
        })}
      </g>
    </svg>
  );
}
