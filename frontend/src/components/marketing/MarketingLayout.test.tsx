// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ status: 'signed-out' }) }));
vi.mock('../../config', async (original) => ({
  ...(await original<typeof import('../../config')>()),
  LEGAL: { nome: 'Empresa Ltda', documento: 'CNPJ 00', endereco: 'Rua A, 1' },
}));

import { MarketingLayout } from './MarketingLayout';
import { Planos } from './Planos';

afterEach(cleanup);

it('cada plano leva ao cadastro', () => {
  render(<Planos />, { wrapper: MemoryRouter });
  expect(screen.getByRole('link', { name: 'Começar grátis' })).toHaveAttribute('href', '/criar');
  expect(screen.getByRole('link', { name: 'Assinar o Pro' })).toHaveAttribute('href', '/criar?plano=PRO&ciclo=MENSAL');
});

it('o rodapé diz quem oferece e como falar', () => {
  render(<MarketingLayout />, { wrapper: MemoryRouter });
  expect(screen.getByText('Empresa Ltda · CNPJ 00 · Rua A, 1')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Privacidade' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /@ramo\.bio/ })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Termos de uso' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Denunciar uma página' })).toBeInTheDocument();
});
