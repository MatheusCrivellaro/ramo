// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { PageRenderer } from './PageRenderer';
import type { LinkGroupData, PublicPageData } from '../../types/page';

// Sem `globals: true` no vitest.config, a limpeza automática do Testing
// Library entre testes não é registrada — precisa ser explícita aqui.
afterEach(() => {
  cleanup();
});

// LinksColumn mede posições via ResizeObserver (ausente no jsdom) e
// usePrefersReducedMotion consulta matchMedia (idem) — stubs mínimos.
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

function makePublicPageFixture(overrides: { groups: LinkGroupData[] }): PublicPageData {
  return {
    slug: 'cafejardim',
    displayName: 'Café Jardim',
    bio: 'Bio de teste',
    avatarUrl: null,
    theme: {
      preset: 'mata',
      accentColor: '#2f6b3f',
      buttonShape: 'arredondado',
      fontPair: 'organico',
      showStem: false,
      livingTheme: false,
    },
    openNow: { enabled: false, open: false, label: '', timezone: 'America/Sao_Paulo' },
    pix: { enabled: false, keyType: '', key: '', merchantName: '' },
    vcard: { enabled: false, phone: '', email: '' },
    social: [],
    groups: overrides.groups,
  };
}

describe('PageRenderer — bloco de texto', () => {
  test('renderiza bloco de texto com o corpo, sem virar link clicável', () => {
    const page = makePublicPageFixture({
      groups: [
        {
          id: 'g1',
          title: null,
          collapsible: false,
          layout: 'lista',
          links: [
            {
              id: 'l1',
              title: 'Aviso',
              url: null,
              emoji: null,
              highlighted: false,
              highlightOnlyWhenOpen: false,
              badge: null,
              imageUrl: null,
              appearance: undefined,
              kind: 'texto',
              body: 'Fechados para reforma.',
            },
          ],
        },
      ],
    });

    render(<PageRenderer data={page} />);

    expect(screen.getByText('Fechados para reforma.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /aviso/i })).not.toBeInTheDocument();
  });

  test('link comum continua clicável normalmente ao lado de um bloco de texto', () => {
    const page = makePublicPageFixture({
      groups: [
        {
          id: 'g1',
          title: null,
          collapsible: false,
          layout: 'lista',
          links: [
            {
              id: 'l1',
              title: 'Cardápio',
              url: 'https://cafejardim.com.br/cardapio',
              emoji: null,
              highlighted: false,
              highlightOnlyWhenOpen: false,
              badge: null,
              imageUrl: null,
              appearance: undefined,
              kind: 'link',
              body: null,
            },
            {
              id: 'l2',
              title: 'Aviso',
              url: null,
              emoji: '📢',
              highlighted: false,
              highlightOnlyWhenOpen: false,
              badge: null,
              imageUrl: null,
              appearance: undefined,
              kind: 'texto',
              body: 'Fechados de 12 a 20 de julho.',
            },
          ],
        },
      ],
    });

    render(<PageRenderer data={page} />);

    const link = screen.getByRole('link', { name: /cardápio/i });
    expect(link).toHaveAttribute('href', 'https://cafejardim.com.br/cardapio');
    expect(screen.getByText('Fechados de 12 a 20 de julho.')).toBeInTheDocument();
  });

  test('bloco de texto num grupo em grade ocupa a linha inteira, sem cortar o corpo', () => {
    const page = makePublicPageFixture({
      groups: [
        {
          id: 'g1',
          title: null,
          collapsible: false,
          layout: 'grade-2',
          links: [
            {
              id: 'l1',
              title: 'Foto',
              url: 'https://cafejardim.com.br/foto',
              emoji: null,
              highlighted: false,
              highlightOnlyWhenOpen: false,
              badge: null,
              imageUrl: null,
              appearance: undefined,
              kind: 'link',
              body: null,
            },
            {
              id: 'l2',
              title: 'Aviso',
              url: null,
              emoji: null,
              highlighted: false,
              highlightOnlyWhenOpen: false,
              badge: null,
              imageUrl: null,
              appearance: undefined,
              kind: 'texto',
              body: 'Fechados de 12 a 20 de julho.\nVoltamos dia 21.',
            },
          ],
        },
      ],
    });

    render(<PageRenderer data={page} />);

    const corpo = screen.getByText(
      (_, el) => el?.tagName === 'P' && el.textContent === 'Fechados de 12 a 20 de julho.\nVoltamos dia 21.',
    );
    expect(corpo).toBeInTheDocument();
    expect(corpo.className).toContain('grade-links__texto-corpo');
    expect(corpo.closest('.grade-links__celula')).toHaveClass('grade-links__celula--texto');
  });
});

function comProdutos(vcardPhone: string | null): PublicPageData {
  return {
    ...makePublicPageFixture({ groups: [] }),
    vcard: { enabled: vcardPhone !== null, phone: vcardPhone ?? '', email: '' },
    groups: [
      {
        id: 'g-cat',
        title: 'Para levar',
        collapsible: false,
        layout: 'grade-2',
        links: [
          {
            id: 'p1',
            title: 'Bolo de fubá',
            url: null,
            highlighted: false,
            highlightOnlyWhenOpen: false,
            kind: 'produto',
            priceCents: 1800,
          },
        ],
      },
      {
        id: 'g-lista',
        title: null,
        collapsible: false,
        links: [
          {
            id: 'p2',
            title: 'Trufa',
            url: null,
            highlighted: false,
            highlightOnlyWhenOpen: false,
            kind: 'produto',
            priceCents: 900,
          },
        ],
      },
    ],
  };
}

describe('PageRenderer — produto', () => {
  const enviar = () => decodeURIComponent(screen.getByRole('link', { name: 'Enviar pedido no WhatsApp' }).getAttribute('href')!);

  test('um toque em Pedir monta a mensagem do WhatsApp', () => {
    render(<PageRenderer data={comProdutos('11999990000')} />);
    expect(screen.getByText((t) => t.replace('\u00a0', ' ') === 'R$ 9,00')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Seu pedido' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pedir: Trufa' }));
    expect(enviar()).toContain('https://wa.me/5511999990000?text=');
    expect(enviar()).toContain('Olá! Quero pedir: Trufa — R$');
  });

  test('vários itens vão numa mensagem só, com total e observação, e o clique conta cada produto', () => {
    const onOpenLink = vi.fn();
    render(<PageRenderer data={comProdutos('11999990000')} onOpenLink={onOpenLink} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pedir: Trufa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais um: Trufa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pedir: Bolo de fubá' }));
    fireEvent.click(screen.getByRole('button', { name: /ver pedido/ }));
    fireEvent.change(screen.getByLabelText('Observação'), { target: { value: 'sem açúcar' } });
    const texto = enviar().replaceAll('\u00a0', ' ');
    expect(texto).toContain('2x Trufa — R$ 18,00');
    expect(texto).toContain('1x Bolo de fubá — R$ 18,00');
    expect(texto).toContain('Total: R$ 36,00');
    expect(texto).toContain('Observação: sem açúcar');
    fireEvent.click(screen.getByRole('link', { name: 'Enviar pedido no WhatsApp' }));
    expect(onOpenLink).toHaveBeenCalledTimes(2);
  });

  test('tirar o último item fecha o pedido', () => {
    render(<PageRenderer data={comProdutos('11999990000')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pedir: Trufa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tirar um: Trufa' }));
    expect(screen.queryByRole('region', { name: 'Seu pedido' })).not.toBeInTheDocument();
  });

  test('sem telefone o produto mostra o preço mas não o botão', () => {
    render(<PageRenderer data={comProdutos(null)} />);
    expect(screen.getByText((t) => t.replace('\u00a0', ' ') === 'R$ 9,00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pedir/i })).not.toBeInTheDocument();
  });

  test('produto em grade mostra título e preço na célula', () => {
    render(<PageRenderer data={comProdutos('11999990000')} />);
    expect(screen.getByText('Bolo de fubá')).toBeInTheDocument();
    expect(screen.getByText((t) => t.replace(' ', ' ') === 'R$ 18,00')).toBeInTheDocument();
  });
});

describe('PageRenderer — embed sob demanda', () => {
  test('link com embedEnabled vira placeholder de embed — sem iframe antes do toque', () => {
    const data = makePublicPageFixture({
      groups: [
        {
          id: 'g1',
          title: null,
          collapsible: false,
          layout: 'lista',
          links: [
            {
              id: 'l1',
              title: 'Clipe novo',
              url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
              highlighted: false,
              highlightOnlyWhenOpen: false,
              kind: 'link',
              embedEnabled: true,
            },
          ],
        },
      ],
    });
    const { container } = render(<PageRenderer data={data} />);
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('button', { name: /carregar o vídeo/i })).toBeTruthy();
    // o título continua visível no cartão
    expect(screen.getByText('Clipe novo')).toBeTruthy();
  });

  test('embedEnabled com URL não reconhecida degrada para cartão normal', () => {
    const data = makePublicPageFixture({
      groups: [
        {
          id: 'g1',
          title: null,
          collapsible: false,
          layout: 'lista',
          links: [
            {
              id: 'l1',
              title: 'Meu site',
              url: 'https://exemplo.com.br',
              highlighted: false,
              highlightOnlyWhenOpen: false,
              kind: 'link',
              embedEnabled: true,
            },
          ],
        },
      ],
    });
    render(<PageRenderer data={data} />);
    const anchor = screen.getByRole('link', { name: /meu site/i });
    expect(anchor.getAttribute('href')).toBe('https://exemplo.com.br');
  });
});

describe('PageRenderer — banner e detalhes', () => {
  const base = makePublicPageFixture({ groups: [] });

  test('sem banner escolhido, nada aparece no alto', () => {
    const { container } = render(<PageRenderer data={base} isMock />);
    expect(container.querySelector('.ramo-toldo, .ramo-cover')).toBeNull();
  });

  test('o toldo continua disponível para quem liga', () => {
    const { container } = render(
      <PageRenderer data={{ ...base, theme: { ...base.theme, cover: { type: 'toldo', cores: ['#112233', '#ffffff'] } } }} isMock />,
    );
    expect(container.querySelector('.ramo-toldo')).not.toBeNull();
  });

  test('banner com frase, recorte e campos nulos da API', () => {
    const cover = { type: 'estampa', estilo: 'confete', cores: ['#112233', '#ffffff'], forma: 'onda', altura: null, foco: null, veu: null, avatar: null, cor: null, imagemUrl: null, texto: 'Frete grátis' } as const;
    const { container } = render(
      <PageRenderer data={{ ...base, theme: { ...base.theme, cover: { ...cover, cores: [...cover.cores] } } }} isMock />,
    );
    expect(screen.getByText('Frete grátis')).toBeTruthy();
    expect(container.querySelector('.ramo-cover--media.corte-onda')).not.toBeNull();
  });

  test('sem foto e com as redes no topo', () => {
    const { container } = render(
      <PageRenderer
        data={{
          ...base,
          social: [{ platform: 'instagram', url: 'https://instagram.com/x' }],
          theme: { ...base.theme, avatarShape: 'nenhuma', details: { socialPosition: 'topo', align: 'esquerda' } },
        }}
        isMock
      />,
    );
    expect(container.querySelector('.profile-header__avatar')).toBeNull();
    expect(container.querySelector('.alinha-esquerda')).not.toBeNull();
    const redes = screen.getByRole('navigation', { name: 'Redes sociais' });
    const links = container.querySelector('.links-column')!;
    expect(redes.compareDocumentPosition(links) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
