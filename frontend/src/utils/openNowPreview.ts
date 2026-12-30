import type { HourEntry } from '../types/admin';

const ISO: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
const DIAS = ['', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

/** "08:00" vira "8h"; "18:30" vira "18h30". */
function formatHour(hhmm: string): string {
  const [h, m] = hhmm.split(':');
  return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}`;
}

/** Dia da semana e hora agora no fuso dado. Fuso inválido cai no de São Paulo. */
function agoraEm(timezone: string, now: Date): { dia: number; hora: string } {
  const partes = (tz: string) =>
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  let p: Intl.DateTimeFormatPart[];
  try {
    p = partes(timezone);
  } catch {
    p = partes('America/Sao_Paulo');
  }
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return { dia: ISO[get('weekday')] ?? 1, hora: `${get('hour')}:${get('minute')}` };
}

/**
 * Aberto ou fechado, e o rótulo da plaquinha. Espelha OpenNowService do backend: a prévia do
 * painel precisa reagir à grade em edição sem ir ao servidor.
 */
export function computeOpenNowPreview(
  timezone: string,
  hours: HourEntry[],
  now: Date = new Date(),
): { open: boolean; label: string } {
  const { dia, hora } = agoraEm(timezone, now);
  const atual =
    // Fechar antes da hora de abrir é fechar na madrugada do dia seguinte; 00:00, no fim do dia.
    hours.find((h) => h.dayOfWeek === dia && hora >= h.opensAt && (h.closesAt <= h.opensAt || hora < h.closesAt)) ??
    hours.find((h) => h.dayOfWeek === ((dia + 5) % 7) + 1 && h.closesAt < h.opensAt && hora < h.closesAt);
  if (atual && atual.opensAt === atual.closesAt) return { open: true, label: 'Aberto o dia todo' };
  if (atual) return { open: true, label: `Aberto · fecha às ${formatHour(atual.closesAt)}` };

  for (let i = 0; i <= 7; i++) {
    const d = ((dia - 1 + i) % 7) + 1;
    const proxima = hours
      .filter((h) => h.dayOfWeek === d && (i > 0 || h.opensAt > hora))
      .sort((a, b) => a.opensAt.localeCompare(b.opensAt))[0];
    if (!proxima) continue;
    const quando = i === 0 ? '' : i === 1 ? 'amanhã ' : `${DIAS[d]} `;
    return { open: false, label: `Fechado · abre ${quando}às ${formatHour(proxima.opensAt)}` };
  }
  return { open: false, label: 'Fechado' };
}
