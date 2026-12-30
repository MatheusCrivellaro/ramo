export interface Point {
  x: number;
  y: number;
}

/**
 * Constrói uma curva suave que passa por cada ponto, segmento a segmento.
 * Cada trecho é uma Bézier cúbica cujos pontos de controle ficam alinhados
 * horizontalmente com as extremidades (x do controle = x do ponto), o que
 * garante que a curva nunca "dispara" para fora do intervalo [x0, x1] — ao
 * contrário de uma spline Catmull-Rom uniforme, que sofre overshoot quando
 * os pontos têm espaçamento vertical irregular (como acontece aqui, com
 * grupos dobráveis criando lacunas maiores entre nós). O resultado é uma
 * curva em S suave a cada nó — orgânica, sem ruído.
 */
export function buildStemPath(points: Point[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const halfDy = (p1.y - p0.y) / 2;
    const c1x = p0.x;
    const c1y = p0.y + halfDy;
    const c2x = p1.x;
    const c2y = p1.y - halfDy;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}
