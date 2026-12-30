// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ContactCapture } from './ContactCapture';

afterEach(cleanup);

function abrir(bloco: ReactElement) {
  const r = render(bloco);
  fireEvent.click(screen.getByRole('button', { name: 'Deixar meu contato' }));
  return r;
}

function fill(nome: string, whats?: string, email?: string) {
  // /^nome$/i exato: a frase do consentimento (nome acessível do checkbox)
  // também contém "nome" e um regex frouxo casaria com os dois elementos.
  fireEvent.change(screen.getByLabelText(/^nome$/i), { target: { value: nome } });
  if (whats) fireEvent.change(screen.getByLabelText(/^whatsapp$/i), { target: { value: whats } });
  if (email) fireEvent.change(screen.getByLabelText(/^e-mail$/i), { target: { value: email } });
}

describe('ContactCapture', () => {
  // O que é MOSTRADO tem de ser exatamente o que o servidor GRAVA em
  // consent_text (ContactService.consentText) — é a prova do que o titular
  // consentiu. Se alguém reescrever a frase aqui, este teste quebra e lembra
  // de mudar o backend junto.
  it('frase de consentimento bate letra a letra com a canônica do servidor', () => {
    abrir(<ContactCapture displayName="Café Jardim" />);
    expect(
      screen.getByText(
        'Autorizo Café Jardim a guardar meu nome e contato para me enviar novidades. Posso pedir a exclusão quando quiser.',
      ),
    ).toBeTruthy();
  });

  it('checkbox de consentimento começa DESMARCADO e sem ele não envia', async () => {
    const onSubmit = vi.fn();
    abrir(<ContactCapture displayName="Café Jardim" onSubmit={onSubmit} />);
    const consent = screen.getByRole('checkbox', { name: /autorizo café jardim/i });
    expect((consent as HTMLInputElement).checked).toBe(false);
    fill('Ana', '(11) 99999-0001');
    fireEvent.click(screen.getByRole('button', { name: /quero receber/i }));
    await waitFor(() => expect(screen.getByText(/é preciso autorizar/i)).toBeTruthy());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('exige pelo menos um contato (WhatsApp ou e-mail)', async () => {
    const onSubmit = vi.fn();
    abrir(<ContactCapture displayName="Café Jardim" onSubmit={onSubmit} />);
    fill('Ana');
    fireEvent.click(screen.getByRole('checkbox', { name: /autorizo/i }));
    fireEvent.click(screen.getByRole('button', { name: /quero receber/i }));
    await waitFor(() => expect(screen.getByText(/informe um whatsapp ou um e-mail/i)).toBeTruthy());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('envia com honeypot vazio e mostra o estado de sucesso', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    abrir(<ContactCapture displayName="Café Jardim" onSubmit={onSubmit} />);
    fill('Ana', '(11) 99999-0001');
    fireEvent.click(screen.getByRole('checkbox', { name: /autorizo/i }));
    fireEvent.click(screen.getByRole('button', { name: /quero receber/i }));
    await waitFor(() => expect(screen.getByText(/pronto/i)).toBeTruthy());
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Ana',
      phone: '(11) 99999-0001',
      email: undefined,
      consent: true,
      website: '',
    });
  });

  it('honeypot fica fora da árvore de acessibilidade', () => {
    const { container } = abrir(<ContactCapture displayName="Café Jardim" onSubmit={vi.fn()} />);
    const hp = container.querySelector('.contact-capture__hp');
    expect(hp?.getAttribute('aria-hidden')).toBe('true');
  });

  it('sem onSubmit (exemplos e prévia) diz que é demonstração e não finge envio', async () => {
    abrir(<ContactCapture displayName="Café Jardim" />);
    expect(screen.getByText(/nada do que você digitar é enviado/i)).toBeTruthy();
    fill('Ana', '(11) 99999-0001');
    fireEvent.click(screen.getByRole('checkbox', { name: /autorizo/i }));
    fireEvent.click(screen.getByRole('button', { name: /quero receber/i }));
    await waitFor(() => expect(screen.getByText(/nada foi enviado/i)).toBeTruthy());
    expect(screen.queryByText(/pronto/i)).toBeNull();
  });

  it('antes de enviar, diz onde o contato fica e leva à política', () => {
    abrir(<ContactCapture displayName="Café Jardim" onSubmit={vi.fn()} />);
    expect(screen.getByText(/ficam guardados no Ramo/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Política de privacidade' })).toHaveAttribute('href', 'https://ramo.bio/privacidade');
  });

  it('erro da API aparece como mensagem gentil', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('Telefone inválido. Use DDD + número, como (11) 99999-0000.'));
    abrir(<ContactCapture displayName="Café Jardim" onSubmit={onSubmit} />);
    fill('Ana', '123');
    fireEvent.click(screen.getByRole('checkbox', { name: /autorizo/i }));
    fireEvent.click(screen.getByRole('button', { name: /quero receber/i }));
    await waitFor(() => expect(screen.getByText(/telefone inválido/i)).toBeTruthy());
  });
});
