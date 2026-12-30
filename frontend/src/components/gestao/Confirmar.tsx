import { useState } from 'react';
import type { ReactNode } from 'react';
import { useAcao } from '../admin/Conta/useAcao';

interface Props {
  /** O botão que abre a pergunta. */
  rotulo: string;
  pergunta: ReactNode;
  /** O botão que faz. */
  acao: string;
  perigo?: boolean;
  /** Campos a preencher antes de confirmar. */
  children?: ReactNode;
  /** O texto devolvido aparece como resultado. */
  onConfirmar: () => Promise<string | void>;
}

/** Ação em dois toques, no lugar: o primeiro explica, o segundo faz. */
export function Confirmar({ rotulo, pergunta, acao, perigo, children, onConfirmar }: Props) {
  const [aberto, setAberto] = useState(false);
  const { busy, rodar, aviso } = useAcao();
  const classe = `adm-btn adm-btn--sm ${perigo ? 'adm-btn--danger' : 'adm-btn--secondary'}`;
  return (
    <div className="gestao-confirmar">
      {aberto ? (
        <form
          className="gestao-confirmar__caixa"
          onSubmit={(e) => {
            e.preventDefault();
            void rodar(async () => {
              const dito = await onConfirmar();
              setAberto(false);
              return dito;
            });
          }}
        >
          <p>{pergunta}</p>
          {children}
          <div className="gestao__botoes">
            <button type="submit" className={classe} disabled={busy}>{busy ? 'Um momento…' : acao}</button>
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" autoFocus={!children} disabled={busy} onClick={() => setAberto(false)}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className={classe} onClick={() => setAberto(true)}>{rotulo}</button>
      )}
      {aviso}
    </div>
  );
}
