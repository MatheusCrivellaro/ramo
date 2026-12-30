// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExtrasSection, type PixSlice, type VCardSlice } from './ExtrasSection';
import type { ComponentProps } from 'react';

afterEach(() => {
  cleanup();
});

const noop = () => {};
const basePix: PixSlice = {
  enabled: true,
  keyType: 'EMAIL',
  key: 'oi@loja.com',
  merchantName: 'Loja',
  suggestedAmounts: ['10.00', '', ''],
};
const baseVCard: VCardSlice = { enabled: false, phone: '', email: '' };

type ExtrasSectionProps = ComponentProps<typeof ExtrasSection>;

const defaultProps: ExtrasSectionProps = {
  pause: { enabled: false, message: '', until: '' },
  onPauseChange: noop,
  pauseStatus: 'idle',
  onRetryPause: noop,
  openNowEnabled: false,
  timezone: 'America/Sao_Paulo',
  hours: [],
  onOpenNowSettingsChange: noop,
  onHoursChange: noop,
  openNowStatus: 'idle',
  onRetryOpenNow: noop,
  pix: basePix,
  onPixChange: noop,
  pixStatus: 'idle',
  onRetryPix: noop,
  vcard: baseVCard,
  onVCardChange: noop,
  vcardStatus: 'idle',
  onRetryVCard: noop,
  google: { enabled: false, rating: '', reviewUrl: '' },
  onGoogleChange: noop,
  googleStatus: 'idle',
  onRetryGoogle: noop,
  contactCapture: { enabled: false },
  onContactCaptureChange: noop,
  contactCaptureStatus: 'idle',
  onRetryContactCapture: noop,
  social: [],
  onSocialChange: noop,
  socialStatus: 'idle',
  onRetrySocial: noop,
};

function renderExtras(overrides: Partial<ExtrasSectionProps> = {}) {
  return render(<ExtrasSection {...defaultProps} {...overrides} />);
}

describe('ExtrasSection — PIX com sugestões de valor', () => {
  it('usa os tipos de chave canônicos no select', () => {
    renderExtras({ pix: basePix, foco: { alvo: 'pix', vez: 1 } });
    const select = screen.getByLabelText(/tipo de chave/i) as HTMLSelectElement;
    const values = Array.from(select.options).map((o) => o.value);
    expect(values).toEqual(['ALEATORIA', 'CPF', 'CNPJ', 'EMAIL', 'TELEFONE']);
  });

  it('mostra os três campos de sugestão com os valores em reais', () => {
    renderExtras({ pix: basePix, foco: { alvo: 'pix', vez: 1 } });
    expect(screen.getByLabelText('Sugestão de valor 1')).toHaveValue('10.00');
    expect(screen.getByLabelText('Sugestão de valor 2')).toHaveValue('');
    expect(screen.getByLabelText('Sugestão de valor 3')).toHaveValue('');
  });

  it('propaga a edição de uma sugestão preservando as demais posições', () => {
    const onPixChange = vi.fn();
    renderExtras({ pix: basePix, onPixChange, foco: { alvo: 'pix', vez: 1 } });
    fireEvent.change(screen.getByLabelText('Sugestão de valor 2'), { target: { value: '25,50' } });
    expect(onPixChange).toHaveBeenCalledWith({ suggestedAmounts: ['10.00', '25,50', ''] });
  });
});

describe('ExtrasSection — recursos em linha', () => {
  it('mostra só as linhas e abre os campos ao ligar', () => {
    const onVCardChange = vi.fn();
    renderExtras({ onVCardChange });
    expect(screen.queryByLabelText('Telefone')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mostrar botão "Salvar contato"' }));
    expect(onVCardChange).toHaveBeenCalledWith({ enabled: true });
    expect(screen.getByLabelText('Telefone')).toBeInTheDocument();
  });

  it('preenche a semana inteira com um toque', () => {
    const onHoursChange = vi.fn();
    renderExtras({ onHoursChange, foco: { alvo: 'horario', vez: 1 } });
    fireEvent.click(screen.getByRole('button', { name: 'Todos os dias, 8h às 18h' }));
    expect(onHoursChange.mock.calls[0][0]).toHaveLength(7);
  });
});

describe('ExtrasSection — captura de contatos', () => {
  it('toggle da captura de contatos dispara onContactCaptureChange', () => {
    const onContactCaptureChange = vi.fn();
    renderExtras({ onContactCaptureChange });
    fireEvent.click(screen.getByRole('checkbox', { name: /mostrar bloco "receba novidades"/i }));
    expect(onContactCaptureChange).toHaveBeenCalledWith({ enabled: true });
  });
});
