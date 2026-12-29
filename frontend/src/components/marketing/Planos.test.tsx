// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ status: 'signed-out' }) }));

import { Planos } from './Planos';

afterEach(cleanup);

it('mostra o mensal primeiro e já escolhido, e troca para o anual', () => {
  render(<Planos />, { wrapper: MemoryRouter });
  const [mensal, anual] = screen.getAllByRole('radio');
  expect(mensal).toHaveAccessibleName('Por mês');
  expect(mensal).toBeChecked();
  expect(screen.getByText('R$ 4,90')).toBeInTheDocument();
  expect(screen.getByText('R$ 9,90')).toBeInTheDocument();
  expect(screen.getByText('Ou R$ 79 por ano: economize 4 meses.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Assinar o Pro' })).toHaveAttribute('href', '/criar?plano=PRO&ciclo=MENSAL');

  fireEvent.click(anual);
  expect(screen.getByText('R$ 39')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Assinar o Pro' })).toHaveAttribute('href', '/criar?plano=PRO&ciclo=ANUAL');
});
