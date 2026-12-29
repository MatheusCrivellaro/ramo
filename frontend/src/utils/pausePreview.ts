/** Espelho client-side do cálculo do backend: pausa ativa = ligada e hoje ≤ data de retorno. */
export function computePausePreview(timezone: string, enabled: boolean, until: string | null): boolean {
  if (!enabled) return false;
  if (!until) return true;
  let todayIso: string;
  try {
    // en-CA formata como YYYY-MM-DD — comparável com o ISO do backend.
    todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  } catch {
    todayIso = new Intl.DateTimeFormat('en-CA').format(new Date());
  }
  return todayIso <= until;
}
