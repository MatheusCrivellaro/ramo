// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PauseBanner } from './PauseBanner';

afterEach(() => {
  cleanup();
});

describe('PauseBanner', () => {
  it('mostra a mensagem do dono e a data de retorno', () => {
    render(<PauseBanner pause={{ active: true, message: 'Fomos respirar mato.', until: '2026-07-20' }} />);
    expect(screen.getByText('Fomos respirar mato.')).toBeInTheDocument();
    expect(screen.getByText('Voltamos em 20/07')).toBeInTheDocument();
  });

  it('usa a mensagem padrão quando o dono não escreveu e omite a linha de data sem until', () => {
    render(<PauseBanner pause={{ active: true, message: null, until: null }} />);
    expect(screen.getByText('Estamos em uma pausa. Voltamos em breve.')).toBeInTheDocument();
    expect(screen.queryByText(/^Voltamos em/)).not.toBeInTheDocument();
  });
});
