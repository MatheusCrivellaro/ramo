// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SetupChecklist } from './SetupChecklist';
import type { GroupResponse, MyPageResponse, MySocialLink } from '../../../types/admin';

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  localStorage.clear();
});

function pageFixture(overrides: Partial<MyPageResponse> = {}): MyPageResponse {
  return {
    slug: 'cafejardim',
    displayName: 'Café Jardim',
    bio: '',
    avatarUrl: null,
    published: false,
    suspended: null,
    seoTitle: null,
    seoDescription: null,
    theme: {
      preset: 'vitrine',
      accentColor: '#2340e0',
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
    google: { enabled: false, rating: null, reviewUrl: null },
    contactCapture: { enabled: false },
    ...overrides,
  };
}

function linkFixture(id: string): GroupResponse['links'][number] {
  return {
    id,
    groupId: 'g1',
    title: `Link ${id}`,
    url: 'https://exemplo.com',
    emoji: null,
    highlighted: false,
    highlightOnlyWhenOpen: false,
    badge: null,
    publishAt: null,
    expireAt: null,
    position: 0,
    healthStatus: 'UNCHECKED',
    lastCheckedAt: null,
    imageUrl: null,
    appearance: null,
    enabled: true,
    kind: 'link',
    body: null,
    priceCents: null,
    embedEnabled: false,
    locked: false,
    lockHint: null,
  };
}

function groupFixture(links: GroupResponse['links']): GroupResponse {
  return { id: 'g1', title: null, collapsible: false, layout: null, position: 0, links };
}

const noSocials: MySocialLink[] = [];

describe('SetupChecklist', () => {
  it('conta passos concluídos e mostra progresso', () => {
    render(
      <SetupChecklist
        page={pageFixture({ avatarUrl: 'https://x/a.png', bio: 'Oi', published: false })}
        groups={[groupFixture([linkFixture('1'), linkFixture('2'), linkFixture('3')])]}
        socials={noSocials}
      />,
    );

    expect(screen.getByText(/3 de 6/i)).toBeInTheDocument();
  });

  it('dispensar esconde e persiste', () => {
    render(<SetupChecklist page={pageFixture()} groups={[]} socials={noSocials} />);

    fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }));
    fireEvent.click(screen.getByRole('button', { name: /dispensar/i }));

    expect(localStorage.getItem('ramo.checklist.dismissed')).toBe('1');
    expect(screen.queryByText(/de 6/i)).not.toBeInTheDocument();
  });

  it('some quando os 6 passos estão concluídos', () => {
    render(
      <SetupChecklist
        page={pageFixture({
          avatarUrl: 'https://x/a.png',
          bio: 'Oi, bem-vindo!',
          published: true,
          theme: {
            preset: 'noite',
            accentColor: '#d8517e',
            buttonShape: 'arredondado',
            fontPair: 'organico',
            showStem: false,
            livingTheme: true,
          },
        })}
        groups={[groupFixture([linkFixture('1'), linkFixture('2'), linkFixture('3')])]}
        socials={[{ platform: 'instagram', url: 'https://instagram.com/cafejardim' }]}
      />,
    );

    expect(screen.queryByText(/de 6/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /dispensar/i })).not.toBeInTheDocument();
  });

  it('blocos de texto não contam como links', () => {
    render(
      <SetupChecklist
        page={pageFixture()}
        groups={[
          groupFixture([
            { ...linkFixture('1'), kind: 'texto', url: null, body: 'Aviso' },
            { ...linkFixture('2'), kind: 'texto', url: null, body: 'Aviso' },
            { ...linkFixture('3'), kind: 'texto', url: null, body: 'Aviso' },
          ]),
        ]}
        socials={noSocials}
      />,
    );

    expect(screen.getByText(/0 de 6/i)).toBeInTheDocument();
  });

  it('lista os passos pendentes como links âncora para a seção correspondente', () => {
    render(<SetupChecklist page={pageFixture()} groups={[]} socials={noSocials} />);

    expect(screen.getAllByRole('link')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }));
    expect(screen.getByRole('link', { name: 'Foto do perfil' })).toHaveAttribute('href', '#secao-perfil');
    expect(screen.getByRole('link', { name: 'Pelo menos 3 itens' })).toHaveAttribute('href', '#secao-links');
    expect(screen.getByRole('link', { name: 'Uma rede social conectada' })).toHaveAttribute(
      'href',
      '#secao-extras',
    );
    expect(screen.getByRole('link', { name: 'Um toque de estilo' })).toHaveAttribute('href', '#secao-aparencia');
  });

  it('chama onNavigate com a âncora ao clicar em um passo pendente', () => {
    const calls: string[] = [];
    render(
      <SetupChecklist
        page={pageFixture()}
        groups={[]}
        socials={noSocials}
        onNavigate={(anchor) => calls.push(anchor)}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }));
    fireEvent.click(screen.getByRole('link', { name: 'Descrição curta' }));

    expect(calls).toEqual(['secao-perfil']);
  });
});
