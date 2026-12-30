// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LockedLinkCard } from './LockedLinkCard';
import type { LinkItem } from '../../types/page';

afterEach(cleanup);

const LINK: LinkItem = {
  id: 'l1',
  title: 'Lista VIP',
  url: null,
  highlighted: false,
  highlightOnlyWhenOpen: false,
  kind: 'link',
  locked: true,
  lockHint: 'o código está no cupom',
};

describe('LockedLinkCard', () => {
  it('mostra cadeado, dica e nenhuma URL', () => {
    render(<LockedLinkCard link={LINK} />);
    expect(screen.getByText('Lista VIP')).toBeTruthy();
    expect(screen.getByText(/o código está no cupom/i)).toBeTruthy();
    expect(document.querySelector('a')).toBeNull();
  });

  it('código errado mostra mensagem gentil', async () => {
    const onUnlock = vi.fn().mockResolvedValue(null);
    render(<LockedLinkCard link={LINK} onUnlock={onUnlock} />);
    fireEvent.change(screen.getByLabelText(/código de acesso/i), { target: { value: 'chute' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir/i }));
    await waitFor(() => expect(screen.getByText('Código não confere.')).toBeTruthy());
    expect(onUnlock).toHaveBeenCalledWith(LINK, 'chute');
  });

  it('código certo abre a URL em nova aba', async () => {
    const onUnlock = vi.fn().mockResolvedValue('https://exemplo.com.br/vip');
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<LockedLinkCard link={LINK} onUnlock={onUnlock} />);
    fireEvent.change(screen.getByLabelText(/código de acesso/i), { target: { value: 'vip2026' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir/i }));
    await waitFor(() => expect(open).toHaveBeenCalledWith('https://exemplo.com.br/vip', '_blank', 'noopener'));
    open.mockRestore();
  });

  it('sem onUnlock (preview do painel) abre a própria URL direto', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<LockedLinkCard link={{ ...LINK, url: 'https://exemplo.com.br/vip' }} />);
    fireEvent.change(screen.getByLabelText(/código de acesso/i), { target: { value: 'qualquer' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir/i }));
    expect(open).toHaveBeenCalledWith('https://exemplo.com.br/vip', '_blank', 'noopener');
    open.mockRestore();
  });

  it('429 mostra o aviso de espera vindo do client', async () => {
    const onUnlock = vi
      .fn()
      .mockRejectedValue(new Error('Muitas tentativas. Aguarde um instante e tente de novo.'));
    render(<LockedLinkCard link={LINK} onUnlock={onUnlock} />);
    fireEvent.change(screen.getByLabelText(/código de acesso/i), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir/i }));
    await waitFor(() => expect(screen.getByText(/aguarde um instante/i)).toBeTruthy());
  });

  it('falha de rede NÃO vira "muitas tentativas"', async () => {
    const onUnlock = vi
      .fn()
      .mockRejectedValue(new Error('Não deu para abrir agora. Tente de novo em instantes.'));
    render(<LockedLinkCard link={LINK} onUnlock={onUnlock} />);
    fireEvent.change(screen.getByLabelText(/código de acesso/i), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir/i }));
    await waitFor(() => expect(screen.getByText(/não deu para abrir agora/i)).toBeTruthy());
    expect(screen.queryByText(/muitas tentativas/i)).toBeNull();
  });
});
