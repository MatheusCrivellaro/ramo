import { diaMes } from '../../../utils/date';
import './DailyBarChart.css';

interface DailyBarChartProps {
  data: { date: string; count: number }[];
  ariaLabel: string;
}

/** Gráfico de barras simples (SVG próprio, sem libs) — uma série, uma cor,
 * legível em claro/escuro. Usado para views/dia nas métricas do painel.
 * As barras esticam com o container (preserveAspectRatio none); os rótulos
 * ficam em HTML por fora do SVG para a tipografia não distorcer junto. */
export function DailyBarChart({ data, ariaLabel }: DailyBarChartProps) {
  if (data.length === 0) {
    return <p className="adm-empty">Sem dados neste período.</p>;
  }

  const max = Math.max(1, ...data.map((d) => d.count));
  const width = 560;
  const height = 138;
  const barGap = data.length > 120 ? 0.4 : 3;
  const barWidth = width / data.length - barGap;
  const labelStep = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div className="daily-bar-chart" role="img" aria-label={ariaLabel}>
      <svg
        className="daily-bar-chart__svg"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line x1="0" y1={height} x2={width} y2={height} className="daily-bar-chart__axis" />
        {data.map((d, i) => {
          const barHeight = (d.count / max) * (height - 8);
          const x = i * (barWidth + barGap);
          return (
            <g key={d.date}>
              <title>{`${diaMes(d.date)}: ${d.count}`}</title>
              <rect
                x={x}
                y={height - barHeight}
                width={Math.max(barWidth, 1)}
                height={Math.max(barHeight, d.count > 0 ? 2 : 0)}
                className="daily-bar-chart__bar"
                rx={2}
              />
            </g>
          );
        })}
      </svg>
      <div className="daily-bar-chart__labels" aria-hidden="true">
        {data.map((d, i) =>
          i % labelStep === 0 ? (
            <span
              key={d.date}
              className={`daily-bar-chart__label${i === 0 && data.length > 14 ? ' is-ponta' : ''}${(i / labelStep) % 2 ? ' is-extra' : ''}`}
              style={{ left: `${((i * (barWidth + barGap) + barWidth / 2) / width) * 100}%` }}
            >
              {diaMes(d.date)}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}
