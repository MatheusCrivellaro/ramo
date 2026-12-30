// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('../../api/client', () => ({ submitReport: vi.fn() }));

import { submitReport } from '../../api/client';
import { ReportPage } from './ReportPage';

beforeEach(() => {
  vi.clearAllMocks();
  window.scrollTo = vi.fn();
});
afterEach(cleanup);

function preencher() {
  render(
    <MemoryRouter initialEntries={['/denunciar?pagina=loja-x']}>
      <ReportPage />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'INTIMA' } });
  fireEvent.change(screen.getByLabelText('O que aconteceu?'), { target: { value: 'É minha foto.' } });
}

it('já vem com a página, avisa para não mandar a imagem e mostra o protocolo', async () => {
  vi.mocked(submitReport).mockResolvedValue('RABCD2345');
  preencher();
  expect(screen.getByLabelText('Endereço da página ou da foto')).toHaveValue('https://ramo.bio/loja-x');
  expect(screen.getByText(/Não envie a imagem/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Enviar denúncia' }));
  expect(await screen.findByText('RABCD2345')).toBeInTheDocument();
  expect(submitReport).toHaveBeenCalledWith({
    url: 'https://ramo.bio/loja-x', kind: 'INTIMA', description: 'É minha foto.', name: undefined, email: undefined, website: '',
  });
});

it('sem internet, diz o que fazer e guarda o que foi escrito', async () => {
  vi.mocked(submitReport).mockRejectedValue(new TypeError('Failed to fetch'));
  preencher();
  fireEvent.click(screen.getByRole('button', { name: 'Enviar denúncia' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/confira sua internet/i);
  expect(screen.getByLabelText('O que aconteceu?')).toHaveValue('É minha foto.');
});
