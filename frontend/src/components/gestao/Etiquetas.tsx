import { NOME_PLANO } from '../../data/plans';
import type { ContaResumo, SituacaoDaConta } from '../../types/gestao';

const SITUACAO: Record<SituacaoDaConta, [nome: string, classe: string]> = {
  NO_AR: ['No ar', 'adm-badge--ok'],
  FORA_DO_AR: ['Fora do ar', ''],
  SUSPENSA: ['Suspensa', 'adm-badge--danger'],
  BLOQUEADA: ['Bloqueada', 'adm-badge--danger'],
};

export function Situacao({ status }: { status: SituacaoDaConta }) {
  const [nome, classe] = SITUACAO[status];
  return <span className={`adm-badge adm-badge--dot ${classe}`}>{nome}</span>;
}

/** "Pro", "Pro, cedido" ou "Negócios, cedido (paga Pro)". */
export function nomeDoPlano({ plan, paidPlan, grantedPlan }: ContaResumo): string {
  if (plan === 'GRATIS' || plan === paidPlan || plan !== grantedPlan) return NOME_PLANO[plan];
  return `${NOME_PLANO[plan]}, cedido${paidPlan === 'GRATIS' ? '' : ` (paga ${NOME_PLANO[paidPlan]})`}`;
}

export const numero = (n: number) => n.toLocaleString('pt-BR');
export const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
export const hora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
export const dinheiro = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
