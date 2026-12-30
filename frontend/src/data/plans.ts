import type { Cycle, PaidPlan, Plan } from '../types/admin';

/** Espelha billing/Plan.java. Mudou lá, muda aqui. */
export const PRECO_CENTAVOS: Record<PaidPlan, Record<Cycle, number>> = {
  PRO: { MENSAL: 490, ANUAL: 3900 },
  NEGOCIOS: { MENSAL: 990, ANUAL: 7900 },
};

/** Quantas mensalidades inteiras se economiza pagando o ano de uma vez. */
export function mesesDeEconomia(plano: PaidPlan): number {
  const { MENSAL, ANUAL } = PRECO_CENTAVOS[plano];
  return Math.floor((12 * MENSAL - ANUAL) / MENSAL);
}

/** O que vem embaixo do preço: como a cobrança funciona e, no mensal, quanto sai o ano. */
export function condicoes(plano: PaidPlan, ciclo: Cycle): string[] {
  const { ANUAL } = PRECO_CENTAVOS[plano];
  return ciclo === 'MENSAL'
    ? ['Renova todo mês, até você cancelar.', `Ou R$ ${reais(ANUAL)} por ano: economize ${mesesDeEconomia(plano)} meses.`]
    : [`Dá R$ ${reais(Math.round(ANUAL / 12))} por mês.`, 'Pagamento único, não renova sozinho.'];
}

export const NOME_PLANO: Record<Plan, string> = { GRATIS: 'Grátis', PRO: 'Pro', NEGOCIOS: 'Negócios' };

/** Situação de cada pagamento, com os nomes do Mercado Pago. */
export const PAGAMENTO: Record<string, string> = {
  approved: 'Pago',
  authorized: 'Autorizado',
  pending: 'Aguardando',
  in_process: 'Em análise',
  rejected: 'Recusado',
  cancelled: 'Cancelado',
  refunded: 'Devolvido',
  charged_back: 'Contestado',
};

export interface PlanoVitrine {
  id: Plan;
  resumo: string;
  itens: string[];
}

export const PLANOS: PlanoVitrine[] = [
  {
    id: 'GRATIS',
    resumo: 'Para começar hoje.',
    itens: [
      'Links sem limite',
      'Aberto agora, com seus horários',
      'Pix com chave e QR Code',
      'Até 3 produtos com pedido no WhatsApp',
      'Até 10 contatos guardados',
      'Aviso de link quebrado no painel',
      'Visitas e cliques dos últimos 7 dias',
      'Selo "Feito com Ramo" no rodapé',
    ],
  },
  {
    id: 'PRO',
    resumo: 'Para a página ter só a sua cara.',
    itens: [
      'Sem o selo do Ramo',
      'Fotos de fundo e de capa, fundos animados e botões especiais',
      'Até 50 produtos',
      '2.000 contatos, com exportação em planilha',
      'Um ano de números, e de onde vem cada visita',
      'Aviso por e-mail quando um link quebra',
      'Links com dia para entrar e sair do ar',
      'Link com senha',
      'Título e descrição no Google',
    ],
  },
  {
    id: 'NEGOCIOS',
    resumo: 'Para quem vende todo dia pelo link.',
    itens: [
      'Tudo do Pro',
      'Seu próprio domínio na página',
      'Produtos sem limite',
      'Contatos sem limite',
      'Resumo da semana por e-mail',
    ],
  },
];

/** Tabela completa da página de planos: [recurso, Grátis, Pro, Negócios]. */
export const TABELA: [string, string | boolean, string | boolean, string | boolean][] = [
  ['Links', 'Sem limite', 'Sem limite', 'Sem limite'],
  ['Aberto agora e modo férias', true, true, true],
  ['Pix com QR Code', true, true, true],
  ['Links agendados', false, true, true],
  ['Cartaz e QR Code para imprimir', true, true, true],
  ['Produtos com pedido no WhatsApp', '3', '50', 'Sem limite'],
  ['Contatos guardados', '10', '2.000', 'Sem limite'],
  ['Exportar contatos', false, true, true],
  ['Histórico de números', '7 dias', '1 ano', '1 ano'],
  ['De onde vêm as visitas', false, true, true],
  ['Aviso de link quebrado', 'No painel', 'Painel e e-mail', 'Painel e e-mail'],
  ['Sem o selo do Ramo', false, true, true],
  ['Fotos de fundo e capa, fundos animados', false, true, true],
  ['Link com senha', false, true, true],
  ['Título e descrição no Google', false, true, true],
  ['Resumo semanal por e-mail', false, false, true],
  ['Domínio próprio', false, false, true],
];

/** 3900 vira "39"; 490 vira "4,90". */
export function reais(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace('.', ',');
}
