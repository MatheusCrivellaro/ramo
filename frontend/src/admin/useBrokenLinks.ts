import { usePageData } from './PageDataContext';
import type { GroupResponse } from '../types/admin';

/**
 * Quantos links do dono o Guardião marcou como quebrados.
 *
 * Mesma régua do GET /my/links/health (e da tela /painel/saude): só links com URL —
 * blocos de texto não têm o que checar. Se as duas contagens divergirem, o dono vê "2"
 * no menu e outro número na lista.
 */
export function contarQuebrados(groups: GroupResponse[] | null): number {
  if (!groups) return 0;
  return groups.reduce(
    (total, g) => total + g.links.filter((l) => l.url != null && l.healthStatus === 'BROKEN').length,
    0,
  );
}

/** Derivado do estado que o painel já carregou — sem chamada de API nova. */
export function useBrokenLinks(): number {
  const { groups } = usePageData();
  return contarQuebrados(groups);
}
