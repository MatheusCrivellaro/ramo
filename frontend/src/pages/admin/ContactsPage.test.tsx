// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as api from '../../api/adminClient';
import { ContactsPage } from './ContactsPage';

vi.mock('../../admin/PageDataContext', () => ({ usePageData: () => ({ page: null }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const CONTATOS = [
  { id: 'c1', name: 'Ana', email: 'ana@exemplo.com', phone: null, consentText: 'Autorizo…', createdAt: '2026-07-13T12:00:00Z', locked: false },
  { id: 'c2', name: 'Bruno', email: null, phone: '11988887777', consentText: 'Autorizo…', createdAt: '2026-07-12T12:00:00Z', locked: false },
];

describe('ContactsPage', () => {
  it('lista os contatos e filtra pela busca', async () => {
    vi.spyOn(api, 'getContacts').mockResolvedValue(CONTATOS);
    render(<ContactsPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(screen.getByText('Ana')).toBeTruthy());
    expect(screen.getByText('Bruno')).toBeTruthy();
    expect(screen.getByRole('link', { name: /chamar bruno/i }).getAttribute('href')).toBe('https://wa.me/5511988887777');
    expect(screen.getByText('ana@exemplo.com').getAttribute('href')).toBe('mailto:ana@exemplo.com');
    fireEvent.change(screen.getByLabelText(/buscar/i), { target: { value: 'ana' } });
    expect(screen.queryByText('Bruno')).toBeNull();
    expect(screen.getByText('Ana')).toBeTruthy();
  });

  it('e-mail com parâmetros não muda o destinatário', async () => {
    vi.spyOn(api, 'getContacts').mockResolvedValue([{ ...CONTATOS[0], email: 'a?bcc=x@y.com&body=oi' }]);
    render(<ContactsPage />, { wrapper: MemoryRouter });
    const link = await screen.findByText('a?bcc=x@y.com&body=oi');
    expect(link.getAttribute('href')).toBe('mailto:a%3Fbcc%3Dx@y.com%26body%3Doi');
  });

  it('exclui com confirmação em duas etapas', async () => {
    vi.spyOn(api, 'getContacts').mockResolvedValue(CONTATOS);
    const del = vi.spyOn(api, 'deleteContact').mockResolvedValue(undefined);
    render(<ContactsPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(screen.getByText('Ana')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /excluir "ana"/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('c1'));
    expect(screen.queryByText('Ana')).toBeNull();
  });

  it('estado vazio orienta a ativar a captura', async () => {
    vi.spyOn(api, 'getContacts').mockResolvedValue([]);
    render(<ContactsPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(screen.getByText(/nenhum contato ainda/i)).toBeTruthy());
  });
});
