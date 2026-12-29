import { useId, useState } from 'react';
import * as gestao from '../../api/gestaoClient';
import { NOME_PLANO } from '../../data/plans';
import type { PaidPlan } from '../../types/admin';
import type { Alvo, Cessao } from '../../types/gestao';
import { isoDateLocal } from '../../utils/date';
import { ChipGroup } from '../admin/ChipGroup/ChipGroup';
import { Confirmar } from './Confirmar';
import { conferindo } from './useCarregar';

const PRAZOS = [
  ['1', '1 mês'],
  ['3', '3 meses'],
  ['12', '1 ano'],
  ['data', 'Até uma data'],
  ['sempre', 'Sem prazo'],
] as const;
type Prazo = (typeof PRAZOS)[number][0];

export const contas = (n: number) => (n === 1 ? '1 conta' : `${n.toLocaleString('pt-BR')} contas`);

interface Props {
  alvo: Alvo;
  quantidade: number;
  /** Recarrega a tela: depois de ceder, ou se a lista tiver mudado. */
  onCedido: () => void;
}

/** Dá um plano pago sem cobrança, a uma conta ou a várias de uma vez. */
export function CederPlano({ alvo, quantidade, onCedido }: Props) {
  const id = useId();
  const [plano, setPlano] = useState<PaidPlan>('PRO');
  const [prazo, setPrazo] = useState<Prazo>('1');
  const [ate, setAte] = useState('');
  const [motivo, setMotivo] = useState('');
  const [avisar, setAvisar] = useState(true);
  const nomeDoPrazo =
    prazo === 'sempre' ? 'sem prazo para acabar' : prazo === 'data' ? `até ${ate.split('-').reverse().join('/')}` : `por ${PRAZOS.find((p) => p[0] === prazo)![1]}`;

  async function ceder() {
    const cessao: Cessao = { ...alvo, plan: plano, notify: avisar };
    if (motivo.trim()) cessao.reason = motivo.trim();
    if (prazo === 'data') cessao.until = ate;
    else if (prazo !== 'sempre') cessao.months = Number(prazo);
    const { granted } = await conferindo(gestao.cederPlano(cessao), onCedido);
    onCedido();
    return `Plano ${NOME_PLANO[plano]} cedido a ${contas(granted)}.`;
  }

  return (
    <div className="gestao-ceder">
      <ChipGroup label="Plano" options={[{ value: 'PRO', label: 'Pro' }, { value: 'NEGOCIOS', label: 'Negócios' }]} selected={plano} onSelect={setPlano} />
      <ChipGroup label="Por quanto tempo" options={PRAZOS.map(([value, label]) => ({ value, label }))} selected={prazo} onSelect={setPrazo} />
      {prazo === 'data' ? (
        <label className="adm-field">
          <span className="adm-label">Último dia</span>
          <input className="adm-input" type="date" required min={isoDateLocal(new Date())} value={ate} onChange={(e) => setAte(e.target.value)} />
        </label>
      ) : null}
      <div className="adm-field">
        <label className="adm-label" htmlFor={`${id}-motivo`}>Motivo (opcional)</label>
        <input id={`${id}-motivo`} className="adm-input" maxLength={200} value={motivo} aria-describedby={`${id}-dica`} onChange={(e) => setMotivo(e.target.value)} />
        <p className="adm-help" id={`${id}-dica`}>Exemplo: parceria. Aparece para a pessoa se ela baixar os dados dela.</p>
      </div>
      <label className="adm-toggle">
        <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} />
        <span>Avisar por e-mail</span>
      </label>
      {prazo === 'data' && !ate ? (
        <p className="adm-help">Escolha o último dia para continuar.</p>
      ) : (
        <Confirmar
          rotulo={`Ceder ${NOME_PLANO[plano]}`}
          pergunta={
            <>
              <strong>{contas(quantidade)}</strong> {quantidade === 1 ? 'recebe' : 'recebem'} o {NOME_PLANO[plano]} {nomeDoPrazo}. Isso troca
              qualquer plano cedido antes. Quem já tem assinatura continua pagando por ela.
            </>
          }
          acao="Confirmar"
          onConfirmar={ceder}
        />
      )}
    </div>
  );
}
