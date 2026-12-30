import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContaAberta } from '../../../admin/PainelContext';
import { setPlanRequiredHandler } from '../../../api/adminClient';
import { NOME_PLANO, PRECO_CENTAVOS, reais } from '../../../data/plans';
import type { ProblemDetails } from '../../../types/admin';
import { Toldo } from '../../marketing/Toldo';

/** Abre sozinho quando a API responde que o recurso é de um plano pago. */
export function PlanoDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const conta = useContaAberta();
  const [problema, setProblema] = useState<ProblemDetails | null>(null);

  useEffect(() => {
    setPlanRequiredHandler(setProblema);
    return () => setPlanRequiredHandler(null);
  }, []);

  useEffect(() => {
    if (problema && !ref.current?.open) ref.current?.showModal();
  }, [problema]);

  const plano = problema?.plano ?? 'PRO';
  return (
    <dialog ref={ref} className="adm-dialogo" aria-labelledby="plano-dialogo-titulo" onClose={() => setProblema(null)}>
      <Toldo b="#ffc933" />
      <div className="adm-dialogo__corpo">
        <h2 className="adm-section-title" id="plano-dialogo-titulo">
          Isto é do plano {NOME_PLANO[plano]}
        </h2>
        <p>{problema?.detail}</p>
        {conta ? <p>{conta.nome} está no plano {NOME_PLANO[conta.plano]}.</p> : <p>
          <strong>R$ {reais(PRECO_CENTAVOS[plano].MENSAL)} por mês</strong>, ou R$ {reais(PRECO_CENTAVOS[plano].ANUAL)} por ano. Sete
          dias para desistir.
        </p>}
        <div className="adm-dialogo__acoes">
          <button
            type="button"
            className="adm-btn adm-btn--primary"
            onClick={() => {
              ref.current?.close();
              navigate(conta ? `/admin/contas/${conta.id}#plano` : `/painel/plano?assinar=${plano}&ciclo=MENSAL`);
            }}
          >
            {conta ? 'Ceder plano' : `Assinar o ${NOME_PLANO[plano]}`}
          </button>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={() => ref.current?.close()}>
            Agora não
          </button>
        </div>
      </div>
    </dialog>
  );
}
