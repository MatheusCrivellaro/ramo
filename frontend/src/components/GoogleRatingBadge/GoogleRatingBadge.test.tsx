// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GoogleRatingBadge } from './GoogleRatingBadge';

afterEach(() => {
  cleanup();
});

describe('GoogleRatingBadge', () => {
  it('mostra a nota com vírgula, as estrelas acessíveis e o botão de avaliar', () => {
    render(
      <GoogleRatingBadge google={{ enabled: true, rating: 4.8, reviewUrl: 'https://g.page/r/x/review' }} />,
    );
    expect(screen.getByText('4,8')).toBeInTheDocument();
    expect(screen.getByText('no Google')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Nota 4,8 de 5' })).toBeInTheDocument();
    const avaliar = screen.getByRole('link', { name: 'Avalie no Google' });
    expect(avaliar).toHaveAttribute('href', 'https://g.page/r/x/review');
    expect(avaliar).toHaveAttribute('target', '_blank');
  });

  it('nota inteira também formata com vírgula', () => {
    render(
      <GoogleRatingBadge google={{ enabled: true, rating: 5, reviewUrl: 'https://g.page/r/x/review' }} />,
    );
    expect(screen.getByText('5,0')).toBeInTheDocument();
  });
});
