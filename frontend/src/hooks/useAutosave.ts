import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { SalvamentosContext } from '../admin/Salvamentos';
import { ApiError } from '../types/admin';

/** `error` é falha de rede ou do servidor, e tentar de novo resolve. `motivo` depende da pessoa corrigir o campo. */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | { motivo: string; campo?: string };

/** O que está na tela ainda não dá para salvar: a mensagem aparece no indicador. */
export class Falta extends Error {
  /** Qual campo marcar, quando dá para saber. */
  campo?: string;
  constructor(motivo: string, campo?: string) {
    super(motivo);
    this.campo = campo;
  }
}

function statusDoErro(e: unknown): SaveStatus {
  if (e instanceof Falta) return { motivo: e.message, campo: e.campo };
  if (e instanceof ApiError && e.status >= 400 && e.status < 500 && ![401, 408, 429].includes(e.status)) return { motivo: e.message };
  return 'error';
}

interface Options {
  /** Nome deste salvamento no painel, para o indicador do topo e para o erro sobreviver à troca de aba. */
  chave?: string;
  delay?: number;
  /** Só passa a observar mudanças quando true — usado para não disparar um
   * autosave espúrio enquanto os dados iniciais ainda estão carregando. */
  enabled?: boolean;
}

/**
 * Autosave com debounce por seção — o padrão do painel (Perfil/Aparência/
 * Extras/Links): cada mudança no rascunho local já reflete no preview na
 * hora (é só estado React), e um timer de ~600ms decide quando persistir.
 *
 * A "linha de base" (o valor carregado do servidor) é guardada por
 * comparação de conteúdo, não por uma flag mutada durante o efeito — o
 * StrictMode do React invoca efeitos duas vezes em dev, e uma flag simples
 * dispararia um autosave falso no carregamento na segunda invocação.
 *
 * `save` não deve escrever de volta no rascunho o que o servidor devolveu: a
 * pessoa pode ter continuado a digitar, e a resposta apagaria o texto novo.
 */
export function useAutosave<T>(
  value: T,
  save: (value: T) => Promise<void>,
  { delay = 600, enabled = true, chave }: Options = {},
): { status: SaveStatus; retry: () => void } {
  const painel = useContext(SalvamentosContext);
  const relatar = painel?.relatar;
  const [local, setLocal] = useState<SaveStatus>('idle');
  // No painel vale o registro: ele continua certo se este componente saiu da tela no meio de um envio.
  const status = chave && painel ? (painel.registros[chave]?.status ?? 'idle') : local;
  const timer = useRef<number | undefined>(undefined);
  const seq = useRef(0);
  const valueRef = useRef(value);
  const baseline = useRef<string | undefined>(undefined);
  const pendente = useRef(false); // há mudança agendada ainda não persistida
  const emVoo = useRef(false);
  const denovo = useRef(false); // mudou enquanto o salvamento anterior estava em voo
  valueRef.current = value;

  // Sempre a última runSave: nem o flush do unmount nem a repetição podem fechar sobre uma antiga.
  const runSaveRef = useRef<(jaVai?: boolean) => void>(() => {});

  const repetir = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    runSaveRef.current();
  }, []);

  const setStatus = useCallback(
    (novo: SaveStatus) => {
      setLocal(novo);
      if (chave) relatar?.(chave, novo, repetir);
    },
    [chave, relatar, repetir],
  );

  /** Um envio por vez, para um antigo não chegar depois do novo. `jaVai` fura a fila: a página está fechando. */
  const runSave = useCallback((jaVai = false) => {
    setStatus('saving');
    if (emVoo.current && !jaVai) {
      denovo.current = true;
      return;
    }
    pendente.current = false;
    denovo.current = false;
    emVoo.current = true;
    const mySeq = ++seq.current;
    const terminou = (fim: SaveStatus) => {
      if (seq.current !== mySeq) return;
      emVoo.current = false;
      if (denovo.current) runSaveRef.current();
      else setStatus(pendente.current ? 'saving' : fim);
    };
    save(valueRef.current).then(
      () => terminou('saved'),
      (e: unknown) => terminou(statusDoErro(e)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save]);
  runSaveRef.current = runSave;

  useEffect(() => {
    if (!enabled) {
      baseline.current = undefined; // ao reabilitar depois, recomeça a linha de base
      if (timer.current) window.clearTimeout(timer.current);
      return;
    }

    const serialized = JSON.stringify(value);

    if (baseline.current === undefined) {
      baseline.current = serialized; // linha de base: dado recém-carregado, não salva
      return;
    }

    if (serialized === baseline.current) {
      return; // nada mudou de verdade (ex.: re-render do setStatus) — timer pendente segue vivo
    }

    baseline.current = serialized;
    pendente.current = true;
    setStatus('saving');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => runSaveRef.current(), delay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, enabled, delay]);

  // O timer só é cancelado no unmount. Um cleanup no efeito acima cancelaria o
  // save pendente a cada mudança de deps: o próprio setStatus('saving')
  // re-renderiza, o slice é reconstruído (referência nova, mesmo conteúdo), o
  // cleanup mata o timeout e o ramo "nada mudou" não reagenda — uma mudança
  // única (clique na galeria, toggle) ficaria presa em "Salvando…" para sempre.
  // Se ainda há mudança agendada, o save dispara na hora ao trocar de rota
  // (unmount), esconder a aba ou fechar a página (o fetch de mutação usa
  // keepalive) — sem isso, a última edição dentro do debounce se perdia.
  useEffect(() => {
    const flushPendente = () => {
      if (!pendente.current) return;
      if (timer.current) window.clearTimeout(timer.current);
      runSaveRef.current(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushPendente();
    };
    window.addEventListener('pagehide', flushPendente);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushPendente);
      document.removeEventListener('visibilitychange', onVisibility);
      if (timer.current) window.clearTimeout(timer.current);
      flushPendente();
    };
  }, []);

  return { status, retry: repetir };
}
