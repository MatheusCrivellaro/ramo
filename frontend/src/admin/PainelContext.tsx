import { createContext, useContext } from 'react';
import * as minhaConta from '../api/adminClient';
import type { PainelApi } from '../api/adminClient';
import { useAuth } from '../auth/AuthContext';
import type { Plan } from '../types/admin';

export interface ContaAberta {
  id: string;
  nome: string;
  plano: Plan;
}

/** De quem é a página nas telas do painel: de quem entrou (padrão) ou, no admin, da conta escolhida. */
export const PainelContext = createContext<{ api: PainelApi; conta: ContaAberta | null }>({ api: minhaConta, conta: null });

export function usePainelApi(): PainelApi {
  return useContext(PainelContext).api;
}

/** A conta que o admin está editando; nula no painel comum. */
export function useContaAberta(): ContaAberta | null {
  return useContext(PainelContext).conta;
}

/** O plano da dona da página, que decide o que aparece liberado. */
export function usePlano(): Plan {
  const conta = useContaAberta();
  const { user } = useAuth();
  return conta?.plano ?? user?.plan ?? 'GRATIS';
}
