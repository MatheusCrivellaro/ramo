// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const estado = vi.hoisted(() => ({ page: null as unknown, user: null as unknown, refreshUser: vi.fn() }));
vi.mock('../../../auth/AuthContext', () => ({ useAuth: () => estado }));
vi.mock('../../../admin/PageDataContext', () => ({
  usePageData: () => {
    const [page, setPage] = useState(estado.page);
    return { page, setPage };
  },
}));
vi.mock('../../../api/adminClient', () => ({ appealSuspension: vi.fn(), acceptTerms: vi.fn() }));

import * as api from '../../../api/adminClient';
import { Avisos } from './Avisos';

beforeEach(() => {
  vi.clearAllMocks();
  estado.page = { suspended: null };
  estado.user = { termsPending: false };
});
afterEach(cleanup);

it('sem nada pendente, não mostra nada', () => {
  const { container } = render(<Avisos />);
  expect(container).toBeEmptyDOMElement();
});

it('página suspensa mostra o motivo e aceita uma contestação', async () => {
  estado.page = { suspended: { at: '2026-12-22T00:00:00Z', reason: 'Golpe.', contested: false } };
  vi.mocked(api.appealSuspension).mockResolvedValue(undefined);
  render(<Avisos />);
  expect(screen.getByText('Golpe.')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: ' Foi engano. ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Contestar' }));
  expect(await screen.findByText(/Recebemos sua contestação/)).toBeInTheDocument();
  expect(api.appealSuspension).toHaveBeenCalledWith('Foi engano.');
  expect(screen.queryByRole('textbox')).toBeNull();
});

it('termos novos pedem aceite', async () => {
  estado.user = { termsPending: true };
  render(<Avisos />);
  fireEvent.click(screen.getByRole('button', { name: 'Li e aceito os termos' }));
  await waitFor(() => expect(estado.refreshUser).toHaveBeenCalled());
  expect(api.acceptTerms).toHaveBeenCalled();
});
