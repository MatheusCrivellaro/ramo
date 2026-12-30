// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProfileSection } from './ProfileSection';
import type { ProfileSlice } from './ProfileSection';

afterEach(() => {
  cleanup();
});

const baseValue: ProfileSlice = {
  displayName: 'Café Jardim',
  bio: 'Um café de bairro.',
  avatarUrl: '',
  published: true,
  seoTitle: '',
  seoDescription: '',
};

const noop = () => {};

describe('ProfileSection — campos de SEO', () => {
  it('mostra os rótulos e os contadores de caracteres em 0/70 e 0/160 quando vazios', () => {
    render(
      <ProfileSection value={baseValue} onChange={noop} status="idle" onRetry={noop} />,
    );

    expect(screen.getByLabelText('Título nos buscadores')).toBeInTheDocument();
    expect(screen.getByLabelText('Descrição nos buscadores')).toBeInTheDocument();
    expect(screen.getByText('0/70')).toBeInTheDocument();
    expect(screen.getByText('0/160')).toBeInTheDocument();
  });

  it('atualiza o contador conforme o valor cresce', () => {
    render(
      <ProfileSection 
        value={{ ...baseValue, seoTitle: 'Café Jardim', seoDescription: 'Cardápio e horários do Café Jardim.' }}
        onChange={noop}
        status="idle"
        onRetry={noop}
      />,
    );

    expect(screen.getByText('11/70')).toBeInTheDocument();
    expect(screen.getByText('35/160')).toBeInTheDocument();
  });

  it('chama onChange com o novo seoTitle ao digitar', () => {
    let received: Partial<ProfileSlice> | null = null;
    render(
      <ProfileSection 
        value={baseValue}
        onChange={(patch) => {
          received = patch;
        }}
        status="idle"
        onRetry={noop}
      />,
    );

    fireEvent.change(screen.getByLabelText('Título nos buscadores'), {
      target: { value: 'Novo título' },
    });

    expect(received).toEqual({ seoTitle: 'Novo título' });
  });

  it('respeita maxLength de 70 e 160 nos campos de SEO', () => {
    render(
      <ProfileSection value={baseValue} onChange={noop} status="idle" onRetry={noop} />,
    );

    expect(screen.getByLabelText('Título nos buscadores')).toHaveAttribute('maxLength', '70');
    expect(screen.getByLabelText('Descrição nos buscadores')).toHaveAttribute('maxLength', '160');
  });
});
