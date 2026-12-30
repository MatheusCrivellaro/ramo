// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Rotas } from '../../App';

/** A API inteira, imitada pelo endereço: o que interessa aqui é para onde cada chamada vai. */
interface Chamada {
  metodo: string;
  caminho: string;
  query: URLSearchParams;
  corpo: unknown;
}
let chamadas: Chamada[] = [];
let admin = true;
let sessao = true;
let respostas: Record<string, (c: Chamada) => [number, unknown]> = {};
let ir: NavigateFunction;

const pagina = (nome: string) => ({
  slug: nome.toLowerCase(), displayName: nome, bio: '', avatarUrl: null, published: true, suspended: null, seoTitle: null, seoDescription: null,
  theme: { preset: 'vitrine', accentColor: '#2340e0', buttonShape: 'arredondado', fontPair: 'popular', showStem: false, livingTheme: false },
  openNow: { enabled: false, timezone: 'America/Sao_Paulo' }, pix: { enabled: false, keyType: null, key: null, merchantName: null, suggestedAmounts: [] },
  vcard: { enabled: false, phone: null, email: null }, social: [], hours: [], pause: { enabled: false, message: null, until: null },
  google: { enabled: false, rating: null, reviewUrl: null }, contactCapture: { enabled: false },
});
const resumo = (id: string) => ({
  id, email: `${id}@exemplo.com`, displayName: `Loja ${id}`, slug: `loja-${id}`, createdAt: '2026-01-10T12:00:00Z', admin: false,
  status: 'NO_AR', plan: 'GRATIS', paidPlan: 'GRATIS', grantedPlan: 'GRATIS',
});
const ficha = (id: string) => ({
  ...resumo(id), blockedAt: null, blockedReason: null, suspendedReason: null, contacts: 3, links: 2, domain: null, lastSeen: null, grant: null,
  billing: { plan: 'GRATIS', grant: null, subscription: null, payments: [] }, groups: [],
});
const numeros = {
  from: '2026-12-01', to: '2026-12-02', accounts: 120, byPlan: { GRATIS: 100, PRO: 15, NEGOCIOS: 5 }, paying: 10, granted: 10, onAir: 80, blocked: 1,
  suspended: 0, contacts: 40, revenueCents: 12345, signups: [], views: [{ date: '2026-12-01', count: 7 }], clicks: [], topPages: [],
};

function responder(c: Chamada): [number, unknown] {
  const propria = respostas[`${c.metodo} ${c.caminho}`];
  if (propria) return propria(c);
  if (c.caminho === '/auth/refresh') return [200, { accessToken: 't', expiresIn: 900 }];
  if (c.caminho === '/me') return [200, { id: 'eu', email: 'chefe@exemplo.com', displayName: 'Chefe', slug: 'chefe', plan: 'GRATIS', weeklyReport: false, termsPending: false, admin }];
  if (c.caminho.startsWith('/admin') && c.caminho !== '/admin/session/code' && !sessao) return [403, { detail: 'Digite o código.', codigo: true }];
  if (c.caminho === '/admin/session') return [200, { email: 'chefe@exemplo.com', displayName: 'Chefe' }];
  if (c.caminho === '/admin/groups') return [200, []];
  if (c.caminho === '/admin/overview') return [200, numeros];
  if (c.caminho === '/admin/log') return [200, { entries: [], more: false }];
  if (c.caminho === '/admin/accounts') return [200, { total: 120, page: 1, pageSize: 50, accounts: ['a', 'b'].map((i) => ({ ...resumo(i), views30d: 5 })) }];
  const [, conta, resto] = /^(?:\/admin\/accounts\/(\w+))?(.*)$/.exec(c.caminho)!;
  if (conta && !resto) return [200, ficha(conta)];
  if (resto === '/my/page') return [200, pagina(conta ? `Loja ${conta}` : 'Minha')];
  if (resto === '/my/groups') return [200, []];
  if (resto === '/my/analytics') return [200, { views: [], clicks: [], from: '', to: '', maxDays: 7, sources: [], previous: null }];
  if (resto === '/my/domain') return [200, { host: null, verified: false, target: '', txtName: null, txtValue: null }];
  return [404, { detail: `sem resposta para ${c.metodo} ${c.caminho}` }];
}

beforeEach(() => {
  chamadas = [];
  respostas = {};
  admin = sessao = true;
  localStorage.setItem('ramo_sessao', '1');
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  Element.prototype.scrollIntoView ??= () => undefined;
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('fetch', async (alvo: string, init: RequestInit = {}) => {
    const url = new URL(alvo);
    const c: Chamada = {
      metodo: init.method ?? 'GET', caminho: url.pathname.replace('/api/v1', ''), query: url.searchParams,
      corpo: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    chamadas.push(c);
    const [status, corpo] = responder(c);
    return new Response(status === 204 ? null : JSON.stringify(corpo), { status });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

function Leme() {
  ir = useNavigate();
  return null;
}
const abrir = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Leme />
      <Rotas />
    </MemoryRouter>,
  );
const achar = { timeout: 8000 };
const feitas = (metodo: string) => chamadas.filter((c) => c.metodo === metodo && c.caminho !== '/auth/refresh');

it('quem não é admin vê uma página que não existe, e nada é pedido à API de admin', async () => {
  admin = false;
  abrir('/admin/contas');
  expect(await screen.findByText('Não tem ninguém neste endereço', {}, achar)).toBeInTheDocument();
  expect(chamadas.some((c) => c.caminho.startsWith('/admin'))).toBe(false);
});

it('sem o código, pede um por e-mail e depois volta para a tela pedida', async () => {
  sessao = false;
  respostas['POST /admin/session/code'] = () => [200, { sent: true }];
  respostas['POST /admin/session'] = () => {
    sessao = true;
    return [204, null];
  };
  abrir('/admin/grupos');
  fireEvent.click(await screen.findByRole('button', { name: 'Mandar o código' }, achar));
  fireEvent.change(await screen.findByLabelText('Código'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  expect(await screen.findByRole('heading', { name: 'Grupos' }, achar)).toBeInTheDocument();
  expect(feitas('POST').at(-1)?.corpo).toEqual({ code: '123456' });
});

it.each([
  ['outra conta', '/admin/contas/b/pagina'],
  ['o painel do próprio admin', '/painel'],
])('salvamento pendente vai para a conta que estava aberta ao passar para %s', async (_, destino) => {
  abrir('/admin/contas/a/pagina');
  fireEvent.click(await screen.findByRole('button', { name: 'Perfil' }, achar));
  fireEvent.change(await screen.findByDisplayValue('Loja a'), { target: { value: 'Loja corrigida' } });
  expect(feitas('PATCH')).toEqual([]);
  act(() => void ir(destino));
  await waitFor(() => expect(feitas('PATCH')).toHaveLength(1));
  expect(feitas('PATCH')[0]).toMatchObject({ caminho: '/admin/accounts/a/my/page', corpo: { displayName: 'Loja corrigida' } });
  // Passado o tempo do salvamento automático, nada foi parar em outro lugar.
  await screen.findAllByText(destino === '/painel' ? /Sua página/ : /Loja b/, {}, achar);
  await act(() => new Promise((r) => setTimeout(r, 800)));
  expect(feitas('PATCH')).toHaveLength(1);
});

it('no editor do admin, a faixa diz de quem é a página e nada convida a assinar', async () => {
  respostas['GET /admin/accounts/a/my/page'] = () => {
    const p = pagina('Loja a');
    return [200, { ...p, theme: { ...p.theme, buttonStyle: 'vidro' } }];
  };
  abrir('/admin/contas/a/pagina');
  expect(await screen.findByText(/Você está editando a página de/, {}, achar)).toHaveTextContent('Loja a');
  fireEvent.click(await screen.findByRole('button', { name: 'Visual' }, achar));
  expect(screen.getByRole('link', { name: 'Ceder plano' })).toHaveAttribute('href', '/admin/contas/a#plano');
  for (const link of screen.getAllByRole('link')) {
    const href = link.getAttribute('href') ?? '';
    if (href.startsWith('/painel')) expect(link).toHaveTextContent('Meu painel');
  }
});

it('recurso de plano pago, no admin, leva a ceder plano', async () => {
  respostas['PUT /admin/accounts/a/my/domain'] = () => [402, { detail: 'Domínio próprio é do plano Negócios.', plano: 'NEGOCIOS' }];
  abrir('/admin/contas/a');
  fireEvent.change(await screen.findByLabelText('Seu domínio', {}, achar), { target: { value: 'www.loja.com.br' } });
  fireEvent.click(screen.getByRole('button', { name: 'Usar este domínio' }));
  const dialogo = await screen.findByRole('dialog');
  expect(dialogo).toHaveTextContent('Loja a está no plano Grátis.');
  expect(within(dialogo).getByRole('button', { name: 'Ceder plano' })).toBeInTheDocument();
  expect(dialogo).not.toHaveTextContent('por mês');
});

it('ceder plano a todas as contas do filtro manda o filtro e a quantidade mostrada', async () => {
  respostas['POST /admin/grants'] = () => [200, { granted: 120, until: null }];
  abrir('/admin/contas?plan=GRATIS');
  fireEvent.click(await screen.findByLabelText('Escolher todas desta tela', {}, achar));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher todas as 120 contas' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ceder plano' }));
  fireEvent.click(screen.getByRole('radio', { name: '3 meses' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ceder Pro' }));
  expect(feitas('POST')).toEqual([]); // o primeiro toque só pergunta
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
  expect(await screen.findByText('Plano Pro cedido a 120 contas.')).toBeInTheDocument();
  expect(feitas('POST')[0].corpo).toEqual({ filter: { plan: 'GRATIS' }, expected: 120, plan: 'PRO', months: 3, notify: true });
});

it('mudar o filtro desfaz a escolha', async () => {
  abrir('/admin/contas');
  fireEvent.click(await screen.findByLabelText('Escolher Loja a', {}, achar));
  expect(screen.getByText('1 conta escolhida')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'padaria' } });
  await waitFor(() => expect(screen.queryByText('1 conta escolhida')).toBeNull());
  await waitFor(() => expect(chamadas.at(-1)?.query.get('q')).toBe('padaria'));
});

it('bloquear pede motivo e confirmação, e avisa se a cobrança ainda não parou', async () => {
  respostas['POST /admin/accounts/a/block'] = () => [
    200, { ...ficha('a'), status: 'BLOQUEADA', blockedAt: '2026-12-22T12:00:00Z', blockedReason: 'Golpe.', renewalPending: true },
  ];
  abrir('/admin/contas/a');
  fireEvent.click(await screen.findByRole('button', { name: 'Bloquear a conta' }, achar));
  fireEvent.change(screen.getByLabelText(/Motivo, que vai por e-mail/), { target: { value: ' Golpe. ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Bloquear' }));
  expect(await screen.findByRole('button', { name: 'Desbloquear' })).toBeInTheDocument();
  expect(screen.getByText(/continua tentando parar a cobrança/)).toBeInTheDocument();
  expect(feitas('POST')[0]).toMatchObject({ caminho: '/admin/accounts/a/block', corpo: { reason: 'Golpe.' } });
});
