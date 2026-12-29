// Chamadas do painel de admin. A sessão é o token normal mais um cookie próprio, que a API cria com o código do e-mail.
import type { Alvo, Cessao, Ficha, Filtro, Grupo, ListaDeContas, Numeros, Registro } from '../types/gestao';
import { request } from './adminClient';

const conta = (id: string) => `/admin/accounts/${id}`;
const post = <T = void>(caminho: string, body?: unknown) => request<T>(`/admin${caminho}`, { method: 'POST', body });

export const getSessao = () => request<{ email: string; displayName: string }>('/admin/session');
export const enviarCodigo = () => post<{ sent: boolean }>('/session/code');
export const entrar = (code: string) => post('/session', { code });
export const sair = () => request<void>('/admin/session', { method: 'DELETE' });

export const getNumeros = (filtro: Filtro & { account?: string }, from: string, to: string) =>
  request<Numeros>('/admin/overview', { query: { ...filtro, from, to } });
export const getContas = (filtro: Filtro, page: number) =>
  request<ListaDeContas>('/admin/accounts', { query: { ...filtro, page: String(page) } });
export const getFicha = (id: string) => request<Ficha>(conta(id));

export const salvarDados = (id: string, dados: { email?: string; displayName?: string }) =>
  request<Ficha>(conta(id), { method: 'PATCH', body: dados });
export const enviarLinkDeSenha = (id: string) => post(`/accounts/${id}/password-reset`);
export const bloquear = (id: string, reason: string) =>
  post<Ficha & { renewalPending: boolean }>(`/accounts/${id}/block`, { reason });
export const desbloquear = (id: string) => post<Ficha>(`/accounts/${id}/unblock`);
export const pararCobranca = (id: string) => post<Ficha>(`/accounts/${id}/cancel-renewal`);
export type MotivoDeExclusao = 'PEDIDO' | 'JUSTICA' | 'BLOQUEIO';
export const excluirConta = (id: string, slug: string, why: MotivoDeExclusao) => post(`/accounts/${id}/delete`, { slug, why });
export const enviarCopiaDosDados = (id: string) => post(`/accounts/${id}/data-copy`);

export const cederPlano = (cessao: Cessao) => post<{ granted: number; until: string | null }>('/grants', cessao);
export const retirarPlano = (id: string) => request<Ficha>(`${conta(id)}/grant`, { method: 'DELETE' });

export const getGrupos = () => request<Grupo[]>('/admin/groups');
export const criarGrupo = (name: string) => post<Grupo>('/groups', { name });
export const renomearGrupo = (id: string, name: string) => request<void>(`/admin/groups/${id}`, { method: 'PATCH', body: { name } });
export const excluirGrupo = (id: string) => request<void>(`/admin/groups/${id}`, { method: 'DELETE' });
export const porNoGrupo = (id: string, alvo: Alvo) => post<{ added: number }>(`/groups/${id}/members`, alvo);
export const tirarDoGrupo = (id: string, alvo: Alvo) => post<{ removed: number }>(`/groups/${id}/members/remove`, alvo);

export const getRegistro = (account?: string, before?: string) => request<Registro>('/admin/log', { query: { account, before } });
