import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react';
import { usePainelApi } from './PainelContext';
import { SalvamentosContext } from './Salvamentos';
import type { PageTheme } from '../types/page';
import type { GroupResponse, MyPageResponse } from '../types/admin';

interface PageDataContextValue {
  page: MyPageResponse | null;
  groups: GroupResponse[] | null;
  loading: boolean;
  error: string | null;
  setPage: Dispatch<SetStateAction<MyPageResponse | null>>;
  setGroups: Dispatch<SetStateAction<GroupResponse[] | null>>;
  reload: () => Promise<void>;
  /** O visual que o servidor tem. Difere do da tela quando ele só cabe num plano pago. */
  temaSalvo: RefObject<PageTheme | null>;
}

const PageDataContext = createContext<PageDataContextValue | null>(null);

/**
 * Estado compartilhado entre as telas do painel: a página do dono (perfil,
 * aparência, extras) e seus grupos/links. Carregado uma vez em <AppShell>
 * e consumido por /painel (editor), enquanto /painel/metricas e
 * /painel/saude usam só o essencial (slug/published) para o "Compartilhar".
 */
export function PageDataProvider({ children }: { children: ReactNode }) {
  const api = usePainelApi();
  const [page, setPage] = useState<MyPageResponse | null>(null);
  const [groups, setGroups] = useState<GroupResponse[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const temaSalvo = useRef<PageTheme | null>(null);
  const salvamentos = useContext(SalvamentosContext);
  const temPendencia = salvamentos?.temPendencia;
  const soNaPrevia = salvamentos?.soNaPrevia;
  const gruposAgora = useRef(groups);
  gruposAgora.current = groups;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pageData, groupsData] = await Promise.all([api.getMyPage(), api.getMyGroups()]);
      temaSalvo.current = pageData.theme;
      setPage(pageData);
      setGroups(groupsData);
    } catch {
      setError('Não foi possível carregar a página. Tente recarregar.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  // Revalidação silenciosa ao voltar para a aba: outra sessão (outra aba ou
  // outro aparelho) pode ter salvo por cima — o autosave envia a seção
  // inteira e a última escrita vence. Sem mexer em `loading` para não
  // desmontar o editor; edições locais pendentes já foram persistidas pelo
  // flush do autosave quando a aba se escondeu.
  const escondidaDesde = useRef<number | null>(null);
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        escondidaDesde.current = Date.now();
        return;
      }
      if (escondidaDesde.current === null || Date.now() - escondidaDesde.current < 15_000) return;
      escondidaDesde.current = null;
      // Quem saiu para copiar a chave no app do banco volta e acha o Pix como deixou.
      if (temPendencia?.(gruposAgora.current)) return;
      Promise.all([api.getMyPage(), api.getMyGroups()])
        .then(([pageData, groupsData]) => {
          if (temPendencia?.(gruposAgora.current)) return;
          temaSalvo.current = pageData.theme;
          setPage((p) => (p && soNaPrevia?.() ? { ...pageData, theme: p.theme } : pageData));
          setGroups(groupsData);
        })
        .catch(() => {
          // silencioso: se a API estiver fora, a próxima ação do usuário acusa o erro
        });
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [api, temPendencia, soNaPrevia]);

  const value = useMemo(
    () => ({ page, groups, loading, error, setPage, setGroups, reload: load, temaSalvo }),
    [page, groups, loading, error, load],
  );

  return <PageDataContext.Provider value={value}>{children}</PageDataContext.Provider>;
}

export function usePageData(): PageDataContextValue {
  const ctx = useContext(PageDataContext);
  if (!ctx) throw new Error('usePageData precisa estar dentro de <PageDataProvider>');
  return ctx;
}
