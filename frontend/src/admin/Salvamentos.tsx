import { createContext, useCallback, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { SaveStatus } from '../hooks/useAutosave';
import type { GroupResponse } from '../types/admin';

interface Registro {
  status: SaveStatus;
  retry: () => void;
}

interface Valor {
  registros: Record<string, Registro>;
  relatar: (chave: string, status: SaveStatus, retry: () => void) => void;
  /** Alguma mudança da tela ainda não chegou ao servidor. O visual que está só na prévia não conta. */
  temPendencia: (groups: GroupResponse[] | null) => boolean;
  soNaPrevia: () => boolean;
}

/** O item ou a seção daquele salvamento não foi excluído. */
export function aindaExiste(chave: string, groups: GroupResponse[] | null): boolean {
  const [tipo, id] = chave.split(':');
  if (!id) return true;
  return !!groups?.some((g) => (tipo === 'secao' ? g.id === id : g.links.some((l) => l.id === id)));
}

/** Em que pé está cada autosave do painel. Fica acima das telas: trocar de aba não apaga um erro. */
export const SalvamentosContext = createContext<Valor | null>(null);

export function SalvamentosProvider({ children }: { children: ReactNode }) {
  const [registros, setRegistros] = useState<Record<string, Registro>>({});
  const agora = useRef(registros);
  const relatar = useCallback((chave: string, status: SaveStatus, retry: () => void) => {
    agora.current = { ...agora.current, [chave]: { status, retry } };
    setRegistros(agora.current);
  }, []);
  const temPendencia = useCallback(
    (groups: GroupResponse[] | null) =>
      Object.entries(agora.current).some(
        ([chave, { status }]) =>
          status !== 'idle' && status !== 'saved' && !(chave === 'visual' && typeof status === 'object') && aindaExiste(chave, groups),
      ),
    [],
  );
  const soNaPrevia = useCallback(() => typeof agora.current.visual?.status === 'object', []);
  const valor = useMemo(() => ({ registros, relatar, temPendencia, soNaPrevia }), [registros, relatar, temPendencia, soNaPrevia]);
  return <SalvamentosContext.Provider value={valor}>{children}</SalvamentosContext.Provider>;
}
