// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { BillingResponse } from '../../types/admin';

vi.mock('../../auth/AuthContext', () => ({
  useAuth: () => ({ user: { email: 'eu@exemplo.com', displayName: 'Ana', plan: 'GRATIS' }, refreshUser: vi.fn() }),
}));
vi.mock('../../api/adminClient', () => ({
  getBilling: vi.fn(),
  syncBilling: vi.fn(),
  openCheckout: vi.fn(),
}));

import * as api from '../../api/adminClient';
import { PlanPage } from './PlanPage';

const gratis: BillingResponse = { plan: 'GRATIS', grant: null, subscription: null, payments: [] };
const pago: BillingResponse = {
  plan: 'PRO',
  grant: null,
  subscription: {
    id: 's1', plan: 'PRO', cycle: 'ANUAL', status: 'ATIVA', amountCents: 3900,
    periodEnd: '2027-12-21T15:00:00Z', renews: false, refundable: true, refundUntil: '2026-12-30T03:00:00Z', confirming: false, gift: null,
  },
  payments: [],
};
const abrir = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <PlanPage />
    </MemoryRouter>,
  );

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it('no mensal, avisa que o e-mail precisa ser o do Mercado Pago', async () => {
  vi.mocked(api.getBilling).mockResolvedValue(gratis);
  abrir('/painel/plano?assinar=PRO&ciclo=MENSAL');
  expect(await screen.findByLabelText('E-mail da sua conta Mercado Pago')).toHaveValue('eu@exemplo.com');
  expect(screen.getByText(/mesmo e-mail com que você entra no Mercado Pago/)).toBeInTheDocument();
});

it('mostra o erro quando o checkout não abre', async () => {
  vi.mocked(api.getBilling).mockResolvedValue(gratis);
  vi.mocked(api.openCheckout).mockRejectedValue(new Error('rede'));
  abrir('/painel/plano?assinar=NEGOCIOS');
  fireEvent.click(await screen.findByRole('button', { name: 'Ir para o pagamento' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/confira sua internet/i);
  expect(api.openCheckout).toHaveBeenCalledWith('NEGOCIOS', 'MENSAL', 'eu@exemplo.com');
});

it('abre no mensal, com o anual de apoio', async () => {
  vi.mocked(api.getBilling).mockResolvedValue(gratis);
  abrir('/painel/plano');
  expect(await screen.findByRole('radio', { name: 'Por mês' })).toBeChecked();
  expect(screen.getByText('Ou R$ 39 por ano: economize 4 meses.')).toBeInTheDocument();
});

it('respeita o anual que veio na URL', async () => {
  vi.mocked(api.getBilling).mockResolvedValue(gratis);
  abrir('/painel/plano?assinar=PRO&ciclo=ANUAL');
  expect(await screen.findByRole('radio', { name: /Por ano/ })).toBeChecked();
});

it('quem já tem o anual vê o plano atual marcado', async () => {
  vi.mocked(api.getBilling).mockResolvedValue(pago);
  abrir('/painel/plano');
  expect(await screen.findByRole('button', { name: 'Seu plano atual' })).toBeDisabled();
});

it('de volta do pagamento, agradece quando a assinatura vale', async () => {
  vi.mocked(api.getBilling).mockResolvedValue(gratis);
  vi.mocked(api.syncBilling).mockResolvedValue(pago);
  abrir('/painel/plano?retorno=s1');
  const titulo = await screen.findByRole('heading', { name: 'Obrigado, Ana!' });
  await waitFor(() => expect(titulo).toHaveFocus());
  expect(screen.getByText('Pagamento confirmado.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ver meu plano' }));
  expect(screen.getByRole('heading', { name: 'Você está no Pro' })).toBeInTheDocument();
});

it('desistir leva para a tela própria', async () => {
  vi.mocked(api.getBilling).mockResolvedValue(pago);
  abrir('/painel/plano');
  expect(await screen.findByRole('link', { name: 'Desistir da compra' })).toHaveAttribute('href', '/painel/plano/desistir');
});

it('explica o cartão recusado e oferece o Pix no anual', async () => {
  const recusado = { id: 'p1', plan: 'PRO', cycle: 'MENSAL', status: 'rejected', method: 'credit_card', amountCents: 490, date: '2026-12-22T20:35:00Z' } as BillingResponse['payments'][number];
  const pendente = { ...pago.subscription!, cycle: 'MENSAL' as const, status: 'PENDENTE' as const, periodEnd: null, refundable: false };
  vi.mocked(api.getBilling).mockResolvedValue({ plan: 'GRATIS', grant: null, subscription: pendente, payments: [recusado] });
  abrir('/painel/plano');
  expect(await screen.findByText(/recusado e nada foi cobrado/)).toBeInTheDocument();
  expect(screen.queryByText(/pagamento começado/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Pagar o plano anual por Pix' }));
  expect(await screen.findByRole('radio', { name: /Por ano/ })).toBeChecked();
});

it('não fala em recusa quando um pagamento depois deu certo', async () => {
  const p = (status: string) => ({ id: status, plan: 'PRO', cycle: 'ANUAL', status, method: 'pix', amountCents: 3900, date: '2026-12-22T20:46:00Z' }) as BillingResponse['payments'][number];
  vi.mocked(api.getBilling).mockResolvedValue({ ...pago, payments: [p('approved'), p('rejected')] });
  abrir('/painel/plano');
  expect(await screen.findByText(/^Vale até/)).toBeInTheDocument();
  expect(screen.queryByText(/nada foi cobrado/)).toBeNull();
});

it('plano cedido aparece com o último dia que vale, sem oferecer cancelamento', async () => {
  // Acaba à meia-noite de 1º de fevereiro em São Paulo: o último dia é 31 de janeiro.
  vi.mocked(api.getBilling).mockResolvedValue({ ...gratis, plan: 'PRO', grant: { plan: 'PRO', until: '2027-02-01T03:00:00Z' } });
  abrir('/painel/plano');
  expect(await screen.findByText(/O Ramo cedeu o plano Pro a você, sem custo, até 31\/01\/2027/)).toBeInTheDocument();
  expect(screen.queryByText('Plano liberado.')).toBeNull();
  expect(screen.queryByRole('link', { name: /Cancelar|Desistir/ })).toBeNull();
});
