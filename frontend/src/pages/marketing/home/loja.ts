import { EXEMPLOS } from '../../../data/exemplos';
import type { Exemplo, RamoId } from '../../../data/exemplos';

export const loja = (ramo: RamoId): Exemplo => EXEMPLOS.find((e) => e.ramo === ramo)!;

/** Na demonstração a loja está sempre aberta, seja qual for a hora da visita. */
export function aberta(e: Exemplo, fecha = '19h'): Exemplo {
  return { ...e, openNow: { ...e.openNow, open: true, label: `Aberto · fecha às ${fecha}` } };
}
