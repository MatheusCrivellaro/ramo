// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MyPageResponse } from '../../types/admin';

const basePage = {
  slug: 'cafejardim',
  displayName: 'Café Jardim',
  bio: '',
  avatarUrl: null,
  published: true,
  seoTitle: null,
  seoDescription: null,
  theme: {
    preset: 'mata',
    accentColor: '#D8517E',
    buttonShape: 'arredondado',
    fontPair: 'organico',
    showStem: false,
    livingTheme: true,
  },
  openNow: { enabled: false, timezone: 'America/Sao_Paulo' },
  pix: { enabled: false, keyType: null, key: null, merchantName: null, suggestedAmounts: [] },
  vcard: { enabled: false, phone: null, email: null },
  social: [],
  hours: [],
  pause: { enabled: false, message: null, until: null },
} as unknown as MyPageResponse;

vi.mock('../../api/adminClient', async () => {
  const real = await vi.importActual<typeof import('../../api/adminClient')>('../../api/adminClient');
  return { ...real, getMyPage: vi.fn(async () => basePage) };
});

import * as api from '../../api/adminClient';
import { DivulgacaoPage } from './DivulgacaoPage';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('DivulgacaoPage', () => {
  it('renderiza os três formatos de impressão com QR e endereço da página', async () => {
    render(<DivulgacaoPage />);
    await waitFor(() => {
      expect(screen.getAllByRole('img', { name: /qr code da sua página/i })).toHaveLength(3);
    });
    expect(document.querySelectorAll('.print-sheet')).toHaveLength(3);
    expect(screen.getAllByText(/cafejardim/i).length).toBeGreaterThanOrEqual(3);
    const imprimir = vi.fn(() => expect(document.querySelectorAll('.print-sheet--fora')).toHaveLength(2));
    vi.stubGlobal('print', imprimir);
    fireEvent.click(screen.getByRole('button', { name: /imprimir o cartaz a5/i }));
    expect(imprimir).toHaveBeenCalledOnce();
    imprimir.mockImplementation(() => expect(document.querySelectorAll('.print-sheet--fora')).toHaveLength(0));
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir os três' }));
    expect(imprimir).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it('avisa quando a página não está publicada (o QR exige página publicada)', async () => {
    vi.mocked(api.getMyPage).mockResolvedValueOnce({ ...basePage, published: false } as MyPageResponse);
    render(<DivulgacaoPage />);
    await waitFor(() => {
      expect(screen.getByText(/publique sua página para gerar o qr/i)).toBeInTheDocument();
    });
    expect(document.querySelectorAll('.print-sheet')).toHaveLength(0);
  });
});
