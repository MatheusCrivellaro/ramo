// Tipos do painel de admin (/api/v1/admin/**) — ver docs/painel-admin.md.
import type { BillingResponse, PaidPlan, Plan } from './admin';

export type SituacaoDaConta = 'NO_AR' | 'FORA_DO_AR' | 'SUSPENSA' | 'BLOQUEADA';

export interface ContaResumo {
  id: string;
  email: string;
  displayName: string;
  slug: string | null;
  createdAt: string;
  admin: boolean;
  status: SituacaoDaConta;
  /** O que vale hoje: o maior entre o pago e o cedido. */
  plan: Plan;
  paidPlan: Plan;
  grantedPlan: Plan;
}

export interface ListaDeContas {
  total: number;
  page: number;
  pageSize: number;
  accounts: (ContaResumo & { views30d: number })[];
}

export interface Ficha extends ContaResumo {
  blockedAt: string | null;
  blockedReason: string | null;
  suspendedReason: string | null;
  /** Só a quantidade: os contatos são do dono da página. */
  contacts: number;
  links: number;
  domain: string | null;
  lastSeen: string | null;
  grant: { plan: PaidPlan; until: string | null; reason: string | null; by: string; since: string } | null;
  billing: BillingResponse;
  groups: { id: string; name: string }[];
}

interface Ponto {
  date: string;
  count: number;
}

export interface Numeros {
  from: string;
  to: string;
  accounts: number;
  byPlan: Record<Plan, number>;
  paying: number;
  granted: number;
  onAir: number;
  blocked: number;
  suspended: number;
  contacts: number;
  revenueCents: number;
  signups: Ponto[];
  views: Ponto[];
  clicks: Ponto[];
  topPages: { id: string; slug: string; displayName: string; views: number }[];
}

export interface Grupo {
  id: string;
  name: string;
  createdAt: string;
  members: number;
}

export interface Registro {
  entries: {
    id: string;
    admin: string;
    action: string;
    detail: string | null;
    date: string;
    account: { id: string; email: string; slug: string | null } | null;
  }[];
  more: boolean;
}

/** Os mesmos nomes na API e no endereço da tela. */
export const CAMPOS_DO_FILTRO = ['q', 'plan', 'origin', 'status', 'activity', 'createdFrom', 'createdTo', 'group'] as const;
export type Filtro = Partial<Record<(typeof CAMPOS_DO_FILTRO)[number], string>>;

/** Quem recebe uma ação: contas escolhidas, ou todas as do filtro com a quantidade que a tela mostrou. */
export type Alvo = { accounts: string[] } | { filter: Filtro; expected: number };

export type Cessao = Alvo & { plan: PaidPlan; months?: number; until?: string; reason?: string; notify: boolean };
