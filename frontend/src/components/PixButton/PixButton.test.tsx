// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PixButton } from './PixButton';
import type { ReactElement } from 'react';
import type { PixInfo } from '../../types/page';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const pix: PixInfo = {
  enabled: true,
  keyType: 'EMAIL',
  key: 'oi@cafejardim.com.br',
  merchantName: 'Café Jardim',
  suggestedAmounts: ['10.00', '25.00'],
};

function abrir(botao: ReactElement) {
  render(botao);
  fireEvent.click(screen.getByRole('button', { name: 'Pagar com Pix' }));
}

describe('PixButton — QR de pagamento', () => {
  it('começa recolhido e só mostra a chave depois do toque', () => {
    render(<PixButton pix={pix} slug="cafejardim" />);
    expect(screen.queryByRole('button', { name: 'Copiar chave' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pagar com Pix' }));
    expect(screen.getByRole('button', { name: 'Copiar chave' })).toBeInTheDocument();
  });

  it('mantém o botão de copiar a chave e mostra o gerador de QR', () => {
    abrir(<PixButton pix={pix} slug="cafejardim" />);
    expect(screen.getByRole('button', { name: 'Copiar chave' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gerar QR Code' })).toBeInTheDocument();
    expect(screen.getByLabelText('Valor (opcional)')).toBeInTheDocument();
  });

  it('mostra as sugestões de valor como atalhos e preenche o campo ao tocar', () => {
    abrir(<PixButton pix={pix} slug="cafejardim" />);
    fireEvent.click(screen.getByRole('button', { name: /^R\$\s25,00$/ }));
    expect(screen.getByLabelText('Valor (opcional)')).toHaveValue('25,00');
  });

  it('não mostra atalhos quando não há sugestões', () => {
    abrir(<PixButton pix={{ ...pix, suggestedAmounts: [] }} slug="cafejardim" />);
    expect(screen.queryByRole('button', { name: /R\$/ })).not.toBeInTheDocument();
  });

  it('busca o BR Code e exibe QR + copia e cola', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ payload: '000201...6304ABCD', qrSvg: '<svg data-testid="qr"></svg>' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    abrir(<PixButton pix={pix} slug="cafejardim" />);
    fireEvent.change(screen.getByLabelText('Valor (opcional)'), { target: { value: '12,50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar QR Code' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Copiar código Pix' })).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[0][0]).toContain('/public/pages/cafejardim/pix/brcode?valor=12.50');
  });

  it('mostra mensagem amigável quando a API está indisponível (modo demo)', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
    abrir(<PixButton pix={pix} slug="cafejardim" />);
    fireEvent.click(screen.getByRole('button', { name: 'Gerar QR Code' }));
    await waitFor(() => {
      expect(screen.getByText(/Não foi possível gerar o QR agora\./)).toBeInTheDocument();
    });
  });

  it('mudar o valor tira da tela o QR do valor antigo', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ payload: 'P', qrSvg: '<svg></svg>' }), { status: 200 }));
    abrir(<PixButton pix={pix} slug="cafejardim" />);
    fireEvent.click(screen.getByRole('button', { name: /^R\$\s25,00$/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Gerar QR Code' }));
    expect(await screen.findByText(/Pix de/)).toHaveTextContent('Pix de R$ 25,00');
    fireEvent.click(screen.getByRole('button', { name: /^R\$\s10,00$/ }));
    expect(screen.queryByRole('button', { name: 'Copiar código Pix' })).not.toBeInTheDocument();
  });

  it('entende ponto de milhar e explica valor inválido', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ payload: 'P', qrSvg: '<svg></svg>' }), { status: 200 }));
    abrir(<PixButton pix={pix} slug="cafejardim" />);
    const campo = screen.getByLabelText('Valor (opcional)');
    fireEvent.change(campo, { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar QR Code' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Digite um valor como 25,00.');
    expect(f).not.toHaveBeenCalled();
    fireEvent.change(campo, { target: { value: 'R$ 1.500,00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar QR Code' }));
    await screen.findByText(/Pix de/);
    expect(String(f.mock.calls[0][0])).toContain('1500.00');
  });
});
