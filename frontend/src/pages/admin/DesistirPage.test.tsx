// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { BillingResponse } from '../../types/admin';

vi.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ refreshUser: vi.fn() }) }));
vi.mock('../../api/adminClient', () => ({ getBilling: vi.fn(), cancelBilling: vi.fn(), acceptGift: vi.fn() }));

import * as api from '../../api/adminClient';
import { DesistirPage } from './DesistirPage';

const sub = {
  id: 's1', plan: 'PRO', cycle: 'ANUAL', status: 'ATIVA', amountCents: 3900, periodEnd: '2027-12-21T15:00:00Z', renews: false,
  refundable: true, refundUntil: '2026-12-30T03:00:00Z', confirming: false, gift: { until: '2028-01-21T15:00:00Z', refundCents: 0 },
} satisfies BillingResponse['subscription'];
const com = (mais: Partial<NonNullable<BillingResponse['subscription']>> = {}): BillingResponse => ({
  plan: 'PRO', grant: null, subscription: { ...sub, ...mais }, payments: [],
});
const gratis: BillingResponse = { plan: 'GRATIS', grant: null, subscription: null, payments: [] };
const abrir = (b: BillingResponse) => {
  vi.mocked(api.getBilling).mockResolvedValue(b);
  render(
    <MemoryRouter initialEntries={['/painel/plano/desistir']}>
      <Routes>
        <Route path="/painel/plano" element={<p>tela do plano</p>} />
        <Route path="/painel/plano/desistir" element={<DesistirPage />} />
      </Routes>
    </MemoryRouter>,
  );
};

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it('oferece o mês grátis e comemora quem fica', async () => {
  vi.mocked(api.acceptGift).mockResolvedValue(com({ periodEnd: sub.gift.until, gift: null }));
  abrir(com());
  expect(await screen.findByText(/passa a valer até 21\/01\/2028/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ficar e ganhar 1 mês grátis' }));
  expect(await screen.findByRole('heading', { name: 'Que bom que você ficou!' })).toBeInTheDocument();
  expect(screen.getByText('21/01/2028')).toBeInTheDocument();
  expect(api.cancelBilling).not.toHaveBeenCalled();
});

it('mesmo com a oferta, sair fica à vista, com prazo e em um clique', async () => {
  vi.mocked(api.cancelBilling).mockResolvedValue(gratis);
  abrir(com());
  expect(await screen.findByText(/até o fim do dia 29\/12\/2026 e não precisa explicar/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Desistir e receber R$ 39 de volta' }));
  await waitFor(() => expect(api.cancelBilling).toHaveBeenCalledWith(true));
  expect(await screen.findByRole('heading', { name: 'Desistência confirmada' })).toHaveFocus();
});

it('quem já usou o presente não vê a oferta', async () => {
  abrir(com({ gift: null }));
  expect(await screen.findByRole('link', { name: 'Continuar com o Pro' })).toBeInTheDocument();
  expect(screen.queryByText(/mês grátis/)).toBeNull();
});

it('no mensal, explica a devolução e deixa só parar a renovação', async () => {
  const mensal = com({ cycle: 'MENSAL', amountCents: 490, renews: true, gift: { until: '2027-01-21T15:00:00Z', refundCents: 490 } });
  vi.mocked(api.cancelBilling).mockResolvedValue(mensal);
  abrir(mensal);
  expect(await screen.findByText(/Devolvemos os R\$ 4,90 desta mensalidade/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Só parar a renovação' }));
  await waitFor(() => expect(api.cancelBilling).toHaveBeenCalledWith(false));
  expect(await screen.findByRole('heading', { name: 'Renovação cancelada' })).toBeInTheDocument();
});

it('mostra o erro e deixa tentar de novo', async () => {
  vi.mocked(api.cancelBilling).mockRejectedValue(new Error('rede'));
  abrir(com());
  fireEvent.click(await screen.findByRole('button', { name: /Desistir e receber/ }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/tente de novo/);
  expect(screen.getByRole('button', { name: /Desistir e receber/ })).toBeEnabled();
});

it('sem nada para cancelar, volta para o plano', async () => {
  abrir(com({ refundable: false, gift: null }));
  expect(await screen.findByText('tela do plano')).toBeInTheDocument();
});
