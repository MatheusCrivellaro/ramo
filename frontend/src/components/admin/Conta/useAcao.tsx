import { useState } from 'react';
import { ApiError } from '../../../types/admin';

export const mensagem = (e: unknown) => (e instanceof ApiError ? e.message : 'Algo falhou. Confira sua internet e tente de novo.');

/** Roda uma ação e guarda o que dizer sobre ela. */
export function useAcao() {
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  async function rodar(fn: () => Promise<string | void>) {
    setBusy(true);
    setErro(null);
    setOk(null);
    try {
      setOk((await fn()) ?? null);
    } catch (e) {
      // 402 já abre o convite para assinar; repetir o texto aqui seria ruído.
      if (!(e instanceof ApiError && e.status === 402)) setErro(mensagem(e));
    } finally {
      setBusy(false);
    }
  }
  const aviso = (
    <div aria-live="polite">
      {erro ? <p className="adm-error-text">{erro}</p> : null}
      {ok ? <p className="conta__ok">{ok}</p> : null}
    </div>
  );
  return { busy, rodar, aviso };
}
