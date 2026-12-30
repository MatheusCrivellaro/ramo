// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Footer } from './Footer';

afterEach(cleanup);

it('toda página de verdade tem denúncia e privacidade, até a paga e em domínio próprio', () => {
  render(<Footer slug="loja-x" isMock={false} branding={false} />);
  expect(screen.getByRole('link', { name: 'Denunciar' })).toHaveAttribute('href', 'https://ramo.bio/denunciar?pagina=loja-x');
  expect(screen.getByRole('link', { name: 'Privacidade' })).toHaveAttribute('href', 'https://ramo.bio/privacidade');
});

it('exemplo não se denuncia', () => {
  render(<Footer slug="cafejardim" isMock branding />);
  expect(screen.queryByRole('link', { name: 'Denunciar' })).toBeNull();
});
