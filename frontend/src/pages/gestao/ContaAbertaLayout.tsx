import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { PainelContext } from '../../admin/PainelContext';
import { clienteDoPainel } from '../../api/adminClient';
import * as gestao from '../../api/gestaoClient';
import { PlanoDialog } from '../../components/admin/PlanoDialog/PlanoDialog';
import { Falhou } from '../../components/gestao/Moldura';
import { useCarregar } from '../../components/gestao/useCarregar';
import type { Ficha } from '../../types/gestao';

interface Contexto {
  ficha: Ficha;
  setFicha: (f: Ficha) => void;
  recarregar: () => Promise<void>;
}

export const useFicha = () => useOutletContext<Contexto>();

/** Uma conta escolhida: a ficha e, por dentro, a página dela. Outra conta remonta tudo, sem herdar nada da anterior. */
export function ContaAbertaLayout() {
  const { id = '' } = useParams();
  return <Conta key={id} id={id} />;
}

function Conta({ id }: { id: string }) {
  const { dados: ficha, setDados, erro, recarregar } = useCarregar(useCallback(() => gestao.getFicha(id), [id]));
  const naFicha = useLocation().pathname.replace(/\/$/, '') === `/admin/contas/${id}`;

  // De volta do editor, o nome, o endereço e a situação podem ter mudado.
  const estava = useRef(naFicha);
  useEffect(() => {
    if (naFicha && !estava.current) void recarregar();
    estava.current = naFicha;
  }, [naFicha, recarregar]);

  const api = useMemo(() => clienteDoPainel(`/admin/accounts/${id}`), [id]);
  const nome = ficha?.displayName ?? '';
  const plano = ficha?.plan ?? 'GRATIS';
  const painel = useMemo(() => ({ api, conta: { id, nome, plano } }), [api, id, nome, plano]);

  if (erro && !ficha) return <Falhou erro={erro} onTentar={recarregar} />;
  if (!ficha) return <p className="adm-help">Carregando…</p>;
  return (
    <PainelContext.Provider value={painel}>
      <Outlet context={{ ficha, setFicha: setDados, recarregar } satisfies Contexto} />
      <PlanoDialog />
    </PainelContext.Provider>
  );
}
