/** AAAA-MM-DD no fuso do aparelho. toISOString() daria o dia seguinte à noite no Brasil. */
export function isoDateLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Os últimos `dias` dias, contando hoje. */
export function ultimosDias(dias: number) {
  return { from: isoDateLocal(new Date(Date.now() - (dias - 1) * 86_400_000)), to: isoDateLocal(new Date()) };
}

/**
 * A API devolve só os dias com registro; o gráfico precisa do intervalo inteiro (dia sem visita é barra zero), senão um
 * único dia de dados vira uma barra esticada na largura toda.
 */
export function diasSeguidos(pontos: { date: string; count: number }[], from: string, to: string) {
  const porDia = new Map(pontos.map((p) => [p.date, p.count]));
  const inicio = new Date(`${from}T00:00:00`);
  const fim = new Date(`${to}T00:00:00`);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime()) || inicio > fim) return pontos;
  const dias: { date: string; count: number }[] = [];
  for (const d = new Date(inicio); d <= fim && dias.length < 370; d.setDate(d.getDate() + 1)) {
    const date = isoDateLocal(d);
    dias.push({ date, count: porDia.get(date) ?? 0 });
  }
  return dias;
}

/** O último dia que vale, para prazos que acabam à meia-noite do dia seguinte. */
export function ultimoDia(iso: string): string {
  return new Date(Date.parse(iso) - 1000).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

/** "2026-07-14" vira "14/07". */
export function diaMes(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}
