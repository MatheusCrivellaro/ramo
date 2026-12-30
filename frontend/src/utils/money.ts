/** Dinheiro SEMPRE em centavos (int) no estado e na API — nunca float. Moeda fixa BRL. */

/** '18,50' | '18.5' | 'R$ 9,90' | '1.500,00' -> centavos; null se não for um preço válido. */
export function parseBRLToCents(input: string): number | null {
  const cru = input.trim().replace(/R\$\s*/g, '');
  // Ponto de milhar: antes da vírgula, ou separando grupos de três.
  const milhar = cru.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(cru);
  const s = (milhar ? cru.replace(/\./g, '') : cru).replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

/** 1850 -> '18,50' (para o campo de edição); null/undefined -> ''. */
export function centsToBRLInput(cents: number | null | undefined): string {
  if (cents == null) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

/** 1800 -> 'R$ 18,00' (exibição; Intl usa espaço não-quebrável). */
export function formatBRL(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
}
