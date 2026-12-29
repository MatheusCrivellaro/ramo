import { useEffect, useState } from 'react';

export type LivingPeriod = 'madrugada' | 'manha' | 'tarde' | 'noite';

function periodForHour(hour: number): LivingPeriod {
  if (hour >= 0 && hour < 6) return 'madrugada';
  if (hour >= 6 && hour < 12) return 'manha';
  if (hour >= 12 && hour < 18) return 'tarde';
  return 'noite';
}

/**
 * Tema Vivo: calcula o período do dia a partir da hora local do visitante
 * (navegador), para deslocar sutilmente o clima do fundo da página. Não usa
 * o timezone da página — a ideia é refletir o momento de quem está olhando.
 * Recalcula a cada minuto para não ficar preso no período errado numa
 * sessão longa.
 */
export function useLivingTheme(enabled: boolean): LivingPeriod | null {
  const [period, setPeriod] = useState<LivingPeriod>(() => periodForHour(new Date().getHours()));

  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => {
      setPeriod(periodForHour(new Date().getHours()));
    }, 60_000);
    return () => window.clearInterval(id);
  }, [enabled]);

  return enabled ? period : null;
}
