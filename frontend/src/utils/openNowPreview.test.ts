import { expect, test } from 'vitest';
import { computeOpenNowPreview } from './openNowPreview';

const TZ = 'America/Sao_Paulo';
const seg = { dayOfWeek: 1, opensAt: '08:00', closesAt: '18:30' };
const qua = { dayOfWeek: 3, opensAt: '09:00', closesAt: '00:00' };
// 2026-07-13 é segunda-feira; São Paulo é UTC-3.
const em = (iso: string) => new Date(`${iso}-03:00`);

test.each([
  ['2026-07-13T10:00', true, 'Aberto · fecha às 18h30'],
  ['2026-07-13T07:00', false, 'Fechado · abre às 8h'],
  ['2026-07-13T18:30', false, 'Fechado · abre quarta às 9h'],
  ['2026-07-14T12:00', false, 'Fechado · abre amanhã às 9h'],
  ['2026-07-15T23:59', true, 'Aberto · fecha às 0h'],
])('em %s', (iso, open, label) => {
  expect(computeOpenNowPreview(TZ, [seg, qua], em(iso))).toEqual({ open, label });
});

test.each([
  ['2026-07-17T23:00', true, 'Aberto · fecha às 2h'],
  ['2026-07-18T01:59', true, 'Aberto · fecha às 2h'],
  ['2026-07-18T02:00', false, 'Fechado · abre sexta às 18h'],
  ['2026-07-17T01:00', false, 'Fechado · abre às 18h'],
])('fecha na madrugada: %s', (iso, open, label) => {
  expect(computeOpenNowPreview(TZ, [{ dayOfWeek: 5, opensAt: '18:00', closesAt: '02:00' }], em(iso))).toEqual({ open, label });
});

test('madrugada de domingo para segunda, e dia todo', () => {
  expect(computeOpenNowPreview(TZ, [{ dayOfWeek: 7, opensAt: '18:00', closesAt: '02:00' }], em('2026-07-13T01:00')).open).toBe(true);
  expect(computeOpenNowPreview(TZ, [{ dayOfWeek: 1, opensAt: '00:00', closesAt: '00:00' }], em('2026-07-13T01:00')).label).toBe('Aberto o dia todo');
});

test('sem horários cadastrados, só fechado', () => {
  expect(computeOpenNowPreview(TZ, [])).toEqual({ open: false, label: 'Fechado' });
});
