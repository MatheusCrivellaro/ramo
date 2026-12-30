import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { LinkGroupData, LinkItem } from '../../types/page';
import { normalizeBrPhone } from '../../utils/waMe';

export interface ItemSacola {
  link: LinkItem;
  qtd: number;
}

interface Sacola {
  itens: ItemSacola[];
  total: number;
  quantidade: (id: string) => number;
  mudar: (id: string, qtd: number) => void;
  obs: string;
  setObs: (obs: string) => void;
}

const Contexto = createContext<Sacola | null>(null);
const MAXIMO = 99;

interface Guardada {
  qtds: Record<string, number>;
  obs: string;
}

/** O navegador do Instagram pode recarregar a página na volta do WhatsApp: o pedido fica na aba até ela fechar. */
function ler(chave?: string): Guardada {
  try {
    const g = chave && (JSON.parse(sessionStorage.getItem(chave) ?? 'null') as Partial<Guardada> | null);
    if (g) return { qtds: g.qtds ?? {}, obs: g.obs ?? '' };
  } catch {
    /* sem armazenamento: a sacola vive só na tela */
  }
  return { qtds: {}, obs: '' };
}

/** Guarda o que o visitante escolheu. Sem telefone que receba pedidos não há sacola, e os produtos só mostram preço. */
export function SacolaProvider({ groups, phone, chave, children }: { groups: LinkGroupData[]; phone?: string; chave?: string; children: ReactNode }) {
  const [qtds, setQtds] = useState(() => ler(chave).qtds);
  const [obs, setObs] = useState(() => ler(chave).obs);
  useEffect(() => {
    if (!chave) return;
    try {
      sessionStorage.setItem(chave, JSON.stringify({ qtds, obs }));
    } catch {
      /* idem */
    }
  }, [chave, qtds, obs]);
  const ativa = !!phone && normalizeBrPhone(phone) !== null;

  const valor = useMemo<Sacola | null>(() => {
    if (!ativa) return null;
    // Sai da lista atual: produto que o dono tirou do ar some do pedido também.
    const itens = groups
      .flatMap((g) => g.links)
      .filter((l) => l.kind === 'produto' && l.priceCents != null && (qtds[l.id] ?? 0) > 0)
      .map((link) => ({ link, qtd: qtds[link.id] }));
    return {
      itens,
      total: itens.reduce((s, i) => s + i.qtd * (i.link.priceCents ?? 0), 0),
      quantidade: (id) => qtds[id] ?? 0,
      mudar: (id, qtd) => setQtds((q) => ({ ...q, [id]: Math.max(0, Math.min(MAXIMO, qtd)) })),
      obs,
      setObs,
    };
  }, [ativa, groups, qtds, obs]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useSacola = () => useContext(Contexto);
