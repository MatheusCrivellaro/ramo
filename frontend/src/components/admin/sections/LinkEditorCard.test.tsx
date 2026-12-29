// @vitest-environment jsdom
import { cleanup, render as renderizar, screen, fireEvent, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, test, vi } from 'vitest';
import { LinkEditorCard } from './LinkEditorCard';
import * as api from '../../../api/adminClient';
import type { LinkResponse, Plan } from '../../../types/admin';

let plano: Plan = 'PRO';
vi.mock('../../../admin/PainelContext', async (original) => ({
  ...(await original<typeof import('../../../admin/PainelContext')>()),
  usePlano: () => plano,
}));
const render = (ui: ReactElement) => renderizar(ui, { wrapper: MemoryRouter });

// Sem `globals: true` no vitest.config, a limpeza automática do Testing
// Library entre testes não é registrada — precisa ser explícita aqui.
afterEach(() => {
  cleanup();
});

const baseLink: LinkResponse = {
  id: 'l1',
  groupId: 'g1',
  title: 'Cardápio',
  url: 'https://x.com',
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

const noop = () => {};

function renderCard(
  overrides: Partial<LinkResponse> = {},
  opts: {
    onChangeLocal?: (patch: Partial<LinkResponse>) => void;
    onSaved?: (updated: LinkResponse) => void;
    isLast?: boolean;
  } = {},
) {
  return render(
    <LinkEditorCard
      link={{ ...baseLink, ...overrides }}
      groupOptions={[{ id: 'g1', label: 'Grupo' }]}
      isFirst
      isLast={opts.isLast ?? true}
      onMoveUp={noop}
      onMoveDown={noop}
      onChangeLocal={opts.onChangeLocal ?? noop}
      onSaved={opts.onSaved ?? noop}
      onMoveGroup={noop}
      onDelete={noop}
    />,
  );
}

describe('LinkEditorCard — switch Ativo', () => {
  it('mostra o switch marcado quando o link está ativo', () => {
    renderCard(baseLink);
    expect(screen.getByRole('switch', { name: /ativo/i })).toBeChecked();
  });

  it('mostra o switch desmarcado e a classe --off quando o link está inativo', () => {
    const { container } = renderCard({ ...baseLink, enabled: false });
    expect(screen.getByRole('switch', { name: /ativo/i })).not.toBeChecked();
    expect(container.querySelector('.link-editor-card')).toHaveClass('link-editor-card--off');
  });
});

test('mostra contagem de cliques quando fornecida', () => {
  render(
    <LinkEditorCard link={baseLink} clicks7d={132} groupOptions={[{ id: 'g1', label: 'Grupo' }]}
      isFirst isLast onMoveUp={noop} onMoveDown={noop}
      onChangeLocal={noop} onSaved={noop} onMoveGroup={noop} onDelete={noop} />
  );
  expect(screen.getByText('132 cliques · 7 dias')).toBeInTheDocument();
});

test('mostra "0 cliques · 7 dias" quando a contagem é zero (analytics já carregou)', () => {
  render(
    <LinkEditorCard link={baseLink} clicks7d={0} groupOptions={[{ id: 'g1', label: 'Grupo' }]}
      isFirst isLast onMoveUp={noop} onMoveDown={noop}
      onChangeLocal={noop} onSaved={noop} onMoveGroup={noop} onDelete={noop} />
  );
  expect(screen.getByText('0 cliques · 7 dias')).toBeInTheDocument();
});

test('não mostra contagem de cliques quando ainda não carregou (clicks7d ausente)', () => {
  render(
    <LinkEditorCard link={baseLink} groupOptions={[{ id: 'g1', label: 'Grupo' }]}
      isFirst isLast onMoveUp={noop} onMoveDown={noop}
      onChangeLocal={noop} onSaved={noop} onMoveGroup={noop} onDelete={noop} />
  );
  expect(screen.queryByText(/cliques · 7 dias/)).not.toBeInTheDocument();
});

test('botão compartilhar copia a URL do link', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  render(
    <LinkEditorCard link={baseLink} groupOptions={[{ id: 'g1', label: 'Grupo' }]}
      isFirst isLast onMoveUp={noop} onMoveDown={noop}
      onChangeLocal={noop} onSaved={noop} onMoveGroup={noop} onDelete={noop} />
  );
  fireEvent.click(screen.getByRole('button', { name: /compartilhar "cardápio"/i }));
  await waitFor(() => {
    expect(writeText).toHaveBeenCalledWith('https://x.com');
  });
});

describe('LinkEditorCard — bloco de texto', () => {
  const textoLink: LinkResponse = {
    ...baseLink,
    id: 't1',
    title: 'Aviso',
    url: null,
    kind: 'texto',
    body: 'Fechados para reforma.',
  };

  it('mostra a textarea do texto e esconde URL, imagem/apresentação e compartilhar', () => {
    renderCard(textoLink);
    expect(screen.getByRole('textbox', { name: /texto do bloco "aviso"/i })).toHaveValue(
      'Fechados para reforma.',
    );
    expect(screen.getByRole('textbox', { name: /texto do bloco "aviso"/i })).toHaveAttribute('maxlength', '500');
    expect(screen.queryByPlaceholderText('https://…')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /compartilhar/i })).not.toBeInTheDocument();
  });

  it('mantém switch, mover e excluir visíveis para o bloco de texto', () => {
    renderCard(textoLink, { isLast: false });
    expect(screen.getByRole('switch', { name: /ativo/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /excluir "aviso"/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /mover "aviso" para baixo/i })).toBeInTheDocument();
  });

  it('item sozinho na seção não tem para onde mover', () => {
    renderCard(textoLink);
    expect(screen.queryByRole('button', { name: /mover/i })).not.toBeInTheDocument();
  });
});

describe('LinkEditorCard — gerador de link do WhatsApp', () => {
  it('abre o mini-form com o telefone pré-preenchido e escreve a URL no campo', () => {
    const onChangeLocal = vi.fn();
    render(
      <LinkEditorCard
        link={baseLink}
        defaultWhatsPhone="+5511999990000"
        groupOptions={[{ id: 'g1', label: 'Grupo' }]}
        isFirst
        isLast
        onMoveUp={noop}
        onMoveDown={noop}
        onChangeLocal={onChangeLocal}
        onSaved={noop}
        onMoveGroup={noop}
        onDelete={noop}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /gerar link do whatsapp/i }));
    expect(screen.getByLabelText('Telefone (com DDD)')).toHaveValue('+5511999990000');
    fireEvent.change(screen.getByLabelText('Mensagem pronta (opcional)'), {
      target: { value: 'Olá! Quero agendar.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /usar este link/i }));
    expect(onChangeLocal).toHaveBeenCalledWith({
      url: 'https://wa.me/5511999990000?text=Ol%C3%A1!%20Quero%20agendar.',
    });
  });

  it('mostra erro claro para telefone inválido e não escreve a URL', () => {
    const onChangeLocal = vi.fn();
    render(
      <LinkEditorCard
        link={baseLink}
        groupOptions={[{ id: 'g1', label: 'Grupo' }]}
        isFirst
        isLast
        onMoveUp={noop}
        onMoveDown={noop}
        onChangeLocal={onChangeLocal}
        onSaved={noop}
        onMoveGroup={noop}
        onDelete={noop}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /gerar link do whatsapp/i }));
    fireEvent.change(screen.getByLabelText('Telefone (com DDD)'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: /usar este link/i }));
    expect(screen.getByText('Confira o DDD e o número — ex.: (11) 99999-0000.')).toBeInTheDocument();
    expect(onChangeLocal).not.toHaveBeenCalled();
  });

  it('não mostra o gerador em blocos de texto', () => {
    renderCard({ ...baseLink, id: 't9', title: 'Aviso', url: null, kind: 'texto', body: 'x' });
    expect(screen.queryByRole('button', { name: /gerar link do whatsapp/i })).not.toBeInTheDocument();
  });
});

describe('LinkEditorCard — produto', () => {
  const produto: LinkResponse = {
    ...baseLink,
    id: 'p1',
    title: 'Bolo de fubá',
    url: null,
    kind: 'produto',
    body: null,
    priceCents: 1800,
  };

  it('mostra o campo de preço e esconde URL, apresentação, compartilhar e gerador de wa.me', () => {
    renderCard(produto);
    expect(screen.getByLabelText('Preço (R$)')).toHaveValue('18,00');
    expect(screen.queryByPlaceholderText('https://…')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /compartilhar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /gerar link do whatsapp/i })).not.toBeInTheDocument();
  });

  it('confirma o preço no blur e propaga em centavos', () => {
    const onChangeLocal = vi.fn();
    render(
      <LinkEditorCard
        link={produto}
        groupOptions={[{ id: 'g1', label: 'Grupo' }]}
        isFirst
        isLast
        onMoveUp={noop}
        onMoveDown={noop}
        onChangeLocal={onChangeLocal}
        onSaved={noop}
        onMoveGroup={noop}
        onDelete={noop}
      />,
    );
    const campo = screen.getByLabelText('Preço (R$)');
    fireEvent.change(campo, { target: { value: '25,50' } });
    fireEvent.blur(campo);
    expect(onChangeLocal).toHaveBeenCalledWith({ priceCents: 2550 });
  });

  it('mostra erro para preço inválido e não propaga', () => {
    const onChangeLocal = vi.fn();
    render(
      <LinkEditorCard
        link={produto}
        groupOptions={[{ id: 'g1', label: 'Grupo' }]}
        isFirst
        isLast
        onMoveUp={noop}
        onMoveDown={noop}
        onChangeLocal={onChangeLocal}
        onSaved={noop}
        onMoveGroup={noop}
        onDelete={noop}
      />,
    );
    const campo = screen.getByLabelText('Preço (R$)');
    fireEvent.change(campo, { target: { value: 'abc' } });
    fireEvent.blur(campo);
    expect(screen.getByText('Preço inválido. Use números como 18,00.')).toBeInTheDocument();
    expect(onChangeLocal).not.toHaveBeenCalledWith(expect.objectContaining({ priceCents: expect.anything() }));
  });
});

describe('LinkEditorCard — proteção leve (lock)', () => {
  it('define o código de proteção com ação imediata', async () => {
    const updateLink = vi.spyOn(api, 'updateLink').mockResolvedValue({} as never);
    const onSaved = vi.fn();
    renderCard({ url: 'https://exemplo.com.br/vip' }, { onSaved });
    fireEvent.click(screen.getByRole('button', { name: /mais opções/i }));
    fireEvent.click(screen.getByRole('button', { name: /proteger com código/i }));
    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: 'vip2026' } });
    fireEvent.change(screen.getByLabelText(/dica/i), { target: { value: 'está no cupom' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar código/i }));
    await waitFor(() =>
      expect(updateLink).toHaveBeenCalledWith(expect.any(String), { lockCode: 'vip2026', lockHint: 'está no cupom' }),
    );
    updateLink.mockRestore();
  });

  it('remove o lock com confirmação em duas etapas', async () => {
    const updateLink = vi.spyOn(api, 'updateLink').mockResolvedValue({} as never);
    renderCard({ url: 'https://exemplo.com.br/vip', locked: true, lockHint: 'está no cupom' });
    fireEvent.click(screen.getByRole('button', { name: /mais opções/i }));
    fireEvent.click(screen.getByRole('button', { name: /remover código/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirmar/i }));
    await waitFor(() => expect(updateLink).toHaveBeenCalledWith(expect.any(String), { lockCode: '' }));
    updateLink.mockRestore();
  });

  it('falha na remoção mostra o erro (não some em silêncio)', async () => {
    const updateLink = vi.spyOn(api, 'updateLink').mockRejectedValue(new Error('rede'));
    renderCard({ url: 'https://exemplo.com.br/vip', locked: true, lockHint: null });
    fireEvent.click(screen.getByRole('button', { name: /mais opções/i }));
    fireEvent.click(screen.getByRole('button', { name: /remover código/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirmar/i }));
    await waitFor(() => expect(screen.getByText(/não deu para remover o código/i)).toBeTruthy());
    updateLink.mockRestore();
  });
});

describe('LinkEditorCard — toggle de embed', () => {
  it('mostra o toggle de embed quando a URL é do YouTube', () => {
    const onChangeLocal = vi.fn();
    renderCard({ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', embedEnabled: false }, { onChangeLocal });
    const toggle = screen.getByRole('checkbox', { name: /mostrar como player/i });
    fireEvent.click(toggle);
    expect(onChangeLocal).toHaveBeenCalledWith({ embedEnabled: true });
  });

  it('não mostra o toggle de embed para URL comum', () => {
    renderCard({ url: 'https://exemplo.com.br' });
    expect(screen.queryByRole('checkbox', { name: /mostrar como (player|mapa)/i })).toBeNull();
  });
});

it('fechado, mostra só a linha e avisa quando alguém toca para abrir', () => {
  const onAlternar = vi.fn();
  render(
    <LinkEditorCard
      link={baseLink} aberto={false} onAlternar={onAlternar} groupOptions={[]} isFirst isLast onMoveUp={noop} onMoveDown={noop}
      onChangeLocal={noop} onSaved={noop} onMoveGroup={noop} onDelete={noop}
    />,
  );
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByRole('switch')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^editar/i }));
  expect(onAlternar).toHaveBeenCalledOnce();
});

describe('LinkEditorCard: datas', () => {
  afterEach(() => {
    plano = 'PRO';
  });
  const abrir = (link: Partial<LinkResponse> = {}) => {
    renderCard(link);
    fireEvent.click(screen.getByRole('button', { name: /mais opções/i }));
  };

  it('no Pro, mostra as duas datas', () => {
    abrir();
    expect(screen.getByLabelText('Publicar em')).toBeInTheDocument();
    expect(screen.getByLabelText('Expirar em')).toBeInTheDocument();
  });

  it('no Grátis, explica que é do Pro em vez de deixar escolher', () => {
    plano = 'GRATIS';
    abrir();
    expect(screen.queryByLabelText('Publicar em')).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver o Pro' })).toHaveAttribute('href', '/painel/plano?assinar=PRO&ciclo=MENSAL');
  });

  it('no Grátis, quem já tinha data ainda pode mudar ou tirar', () => {
    plano = 'GRATIS';
    abrir({ expireAt: '2040-01-01T00:00:00Z' });
    expect(screen.getByLabelText('Expirar em')).toBeInTheDocument();
  });
});
