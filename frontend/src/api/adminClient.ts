// Cliente HTTP para a API autenticada do painel (/api/v1/auth, /me, /my/**).
// Injeta o access token em memória, sempre manda credentials:'include' (para
// o cookie ramo_refresh) e, em 401, tenta um refresh único antes de repetir
// a chamada — ver docs/api-painel.md.
import { TERMOS_VERSAO } from '../data/legal';
import { API_URL, PUBLIC_HOST } from '../config';
import { ApiError } from '../types/admin';
import type {
  AnalyticsResponse,
  BillingResponse,
  Cycle,
  DomainResponse,
  PaidPlan,
  PlaceResponse,
  ContactResponse,
  GroupResponse,
  LinkHealthResponse,
  LinkResponse,
  LoginRequest,
  LoginResponse,
  MeResponse,
  MyPageResponse,
  ProblemDetails,
  RegisterRequest,
  RegisterResponse,
  ReorderRequest,
  UpdateGroupRequest,
  UpdateHoursRequest,
  UpdateLinkRequest,
  UpdateMeRequest,
  UpdatePageRequest,
  CreateGroupRequest,
  CreateLinkRequest,
} from '../types/admin';

const BASE = `${API_URL}/api/v1`;

/** Guarda o access token atual em memória (nunca em localStorage) e permite
 * que o resto do app (fora do React) saiba quando a sessão cai. */
let currentToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  currentToken = token;
}

export function getAccessToken(): string | null {
  return currentToken;
}

/** Registrado pelo AuthProvider para reagir quando o refresh falha de vez. */
export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

async function parseProblem(res: Response): Promise<ProblemDetails | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as ProblemDetails;
  } catch {
    return null;
  }
}

/**
 * Só uma pista de que este navegador já entrou alguma vez (nunca o token): evita que cada visitante
 * de página pública dispare uma renovação de sessão que não existe.
 */
const PISTA = 'ramo_sessao';

export function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(PISTA) === '1';
  } catch {
    return true; // armazenamento bloqueado: na dúvida, tenta renovar
  }
}

function setSessionHint(on: boolean) {
  try {
    if (on) localStorage.setItem(PISTA, '1');
    else localStorage.removeItem(PISTA);
  } catch {
    /* sem armazenamento: segue sem a pista */
  }
}

/** Endereços do Brasil: pelo texto, perto de um ponto, ou os dois. */
export function searchPlaces(filtro: { q?: string; lat?: number; lng?: number }): Promise<PlaceResponse[]> {
  const params = new URLSearchParams(Object.entries(filtro).map(([k, v]) => [k, String(v)]));
  return request(`/my/places?${params}`);
}

let onPlanRequired: ((problem: ProblemDetails) => void) | null = null;

/** Chamado em toda resposta 402: o painel mostra, num lugar só, qual plano libera o recurso. */
export function setPlanRequiredHandler(handler: ((problem: ProblemDetails) => void) | null) {
  onPlanRequired = handler;
}

let onAdminCode: (() => void) | null = null;

/** A sessão de admin acabou ou ainda não começou: a API pede o código do e-mail. */
export function setAdminCodeHandler(handler: (() => void) | null) {
  onAdminCode = handler;
}

/** Lê o corpo do erro e, se for 402, aciona o convite para assinar. */
async function toApiError(res: Response): Promise<ApiError> {
  const problem = await parseProblem(res);
  if (res.status === 403 && problem?.codigo) onAdminCode?.();
  if (res.status === 402 && problem) onPlanRequired?.(problem);
  return new ApiError(res.status, problem, `Erro inesperado (${res.status}).`);
}

let refreshPromise: Promise<string | null> | null = null;

/** Faz POST /auth/refresh no máximo uma vez concorrentemente (várias
 * chamadas 401 simultâneas compartilham a mesma promise). Devolve null só quando
 * a sessão acabou; internet caída ou servidor ocupado lançam erro. */
export async function refreshToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const tentar = () =>
      fetch(`${BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
    try {
      let res = await tentar();
      if (res.status === 401) {
        // Duas abas renovando juntas: a que perdeu a corrida tenta de novo com o cookie novo.
        await new Promise((r) => setTimeout(r, 300));
        res = await tentar();
      }
      if (res.status === 429 || res.status >= 500) throw await toApiError(res);
      if (!res.ok) {
        if (res.status === 401) setSessionHint(false);
        return null;
      }
      const data = (await res.json()) as LoginResponse;
      currentToken = data.accessToken;
      setSessionHint(true);
      return data.accessToken;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean; // se false, não manda Authorization nem tenta refresh (login/registro)
  query?: Record<string, string | undefined>;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, query } = opts;

  let url = `${BASE}${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined) params.set(k, v);
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  async function doFetch(): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth && currentToken) headers.Authorization = `Bearer ${currentToken}`;
    return fetch(url, {
      method,
      credentials: 'include',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      // Mutações sobrevivem ao fechamento da aba (flush do autosave no
      // pagehide). Payloads do painel são pequenos — bem abaixo da cota
      // de 64KB do keepalive.
      keepalive: method !== 'GET',
    });
  }

  let res = await doFetch();

  if (res.status === 401 && auth) {
    const newToken = await refreshToken();
    if (newToken) {
      res = await doFetch();
    } else {
      onSessionExpired?.();
    }
  }

  if (!res.ok) {
    if (res.status === 401) onSessionExpired?.();
    throw await toApiError(res);
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

// ---- Auth ----

export function register(payload: RegisterRequest): Promise<RegisterResponse> {
  return request('/auth/register', { method: 'POST', body: { ...payload, termsVersion: TERMOS_VERSAO }, auth: false });
}

export async function login(payload: LoginRequest): Promise<LoginResponse> {
  const res = await request<LoginResponse>('/auth/login', { method: 'POST', body: payload, auth: false });
  setSessionHint(true);
  return res;
}

export async function logout(): Promise<void> {
  setSessionHint(false);
  await request('/auth/logout', { method: 'POST', auth: false });
}

export function forgotPassword(email: string): Promise<void> {
  return request('/auth/forgot', { method: 'POST', body: { email }, auth: false });
}

export function resetPassword(token: string, password: string): Promise<void> {
  return request('/auth/reset', { method: 'POST', body: { token, password }, auth: false });
}

export function getMe(): Promise<MeResponse> {
  return request('/me');
}

export function updateMe(payload: UpdateMeRequest): Promise<MeResponse> {
  return request('/me', { method: 'PATCH', body: payload });
}

// ---- Endereços públicos ----

/** URL pública da página. Em desenvolvimento, a própria SPA local. */
export function publicPageUrl(slug: string): string {
  return import.meta.env.DEV ? `${window.location.origin}/${slug}` : `https://${PUBLIC_HOST}/${slug}`;
}

/** URL do QR code (endpoint público da API). */
export function qrCodeUrl(slug: string, format: 'svg' | 'png' = 'svg'): string {
  return `${BASE}/public/pages/${encodeURIComponent(slug)}/qr?format=${format}`;
}

// ---- Contatos ----

export function getContacts(): Promise<ContactResponse[]> {
  return request('/my/contacts');
}

export function deleteContact(id: string): Promise<void> {
  return request(`/my/contacts/${id}`, { method: 'DELETE' });
}

/** fetch autenticado para o que não é JSON (download, upload), com o mesmo retry único do request(). */
async function rawFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const doFetch = () =>
    fetch(`${BASE}${path}`, {
      ...init,
      credentials: 'include',
      headers: { ...init.headers, Authorization: `Bearer ${currentToken ?? ''}` },
    });
  let res = await doFetch();
  if (res.status === 401 && (await refreshToken())) res = await doFetch();
  if (!res.ok) {
    if (res.status === 401) onSessionExpired?.();
    throw await toApiError(res);
  }
  return res;
}

export async function fetchContactsCsv(): Promise<Blob> {
  return (await rawFetch('/my/contacts/export')).blob();
}

// ---- Conta ----

export function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  return request('/my/account/password', { method: 'POST', body: { currentPassword, newPassword } });
}

export async function exportAccount(): Promise<Blob> {
  return (await rawFetch('/my/account/export')).blob();
}

export async function deleteAccount(password: string): Promise<void> {
  await request('/my/account/delete', { method: 'POST', body: { password } });
  setSessionHint(false);
}

// ---- Assinatura ----

export function getBilling(): Promise<BillingResponse> {
  return request('/my/billing');
}

export function acceptTerms(): Promise<MeResponse> {
  return request('/my/account/terms', { method: 'POST', body: { version: TERMOS_VERSAO } });
}

/** Contesta a suspensão da página. */
export function appealSuspension(text: string): Promise<void> {
  return request('/my/page/appeal', { method: 'POST', body: { text } });
}

export function openCheckout(plan: PaidPlan, cycle: Cycle, payerEmail: string): Promise<{ url: string }> {
  return request('/my/billing/checkout', { method: 'POST', body: { plan, cycle, payerEmail, termsVersion: TERMOS_VERSAO } });
}

export function syncBilling(): Promise<BillingResponse> {
  return request('/my/billing/sync', { method: 'POST' });
}

/** Aceita o mês grátis oferecido na desistência. */
export function acceptGift(): Promise<BillingResponse> {
  return request('/my/billing/gift', { method: 'POST' });
}

export function cancelBilling(refund: boolean): Promise<BillingResponse> {
  return request('/my/billing/cancel', { method: 'POST', body: { refund } });
}

// ---- Página, links, números, endereço e domínio ----

/**
 * O que se faz numa página. `conta` vazia é a de quem entrou; no admin é `/admin/accounts/{id}`, e tudo vai para a conta
 * escolhida. É um objeto por conta, e não uma variável do módulo: o salvamento automático ainda dispara ao sair da tela e,
 * com uma variável, poderia gravar na página errada.
 */
export function clienteDoPainel(conta = '') {
  return {
    getMyPage(): Promise<MyPageResponse> {
      return request(`${conta}/my/page`);
    },
    patchMyPage(payload: UpdatePageRequest): Promise<MyPageResponse> {
      return request(`${conta}/my/page`, { method: 'PATCH', body: payload });
    },
    putHours(payload: UpdateHoursRequest): Promise<MyPageResponse> {
      return request(`${conta}/my/page/hours`, { method: 'PUT', body: payload });
    },
    getMyGroups(): Promise<GroupResponse[]> {
      return request(`${conta}/my/groups`);
    },
    createGroup(payload: CreateGroupRequest): Promise<GroupResponse> {
      return request(`${conta}/my/groups`, { method: 'POST', body: payload });
    },
    updateGroup(id: string, payload: UpdateGroupRequest): Promise<GroupResponse> {
      return request(`${conta}/my/groups/${id}`, { method: 'PATCH', body: payload });
    },
    deleteGroup(id: string): Promise<void> {
      return request(`${conta}/my/groups/${id}`, { method: 'DELETE' });
    },
    createLink(payload: CreateLinkRequest): Promise<LinkResponse> {
      return request(`${conta}/my/links`, { method: 'POST', body: payload });
    },
    updateLink(id: string, payload: UpdateLinkRequest): Promise<LinkResponse> {
      return request(`${conta}/my/links/${id}`, { method: 'PATCH', body: payload });
    },
    reorderLinks(payload: ReorderRequest): Promise<void> {
      return request(`${conta}/my/links/reorder`, { method: 'PATCH', body: payload });
    },
    deleteLink(id: string): Promise<void> {
      return request(`${conta}/my/links/${id}`, { method: 'DELETE' });
    },
    getAnalytics(from?: string, to?: string): Promise<AnalyticsResponse> {
      return request(`${conta}/my/analytics`, { query: { from, to } });
    },
    getLinksHealth(): Promise<LinkHealthResponse[]> {
      return request(`${conta}/my/links/health`);
    },
    /** Envia uma foto e devolve o endereço dela. */
    async uploadImage(file: Blob): Promise<string> {
      const form = new FormData();
      form.append('file', file, 'foto.jpg');
      const res = await rawFetch(`${conta}/my/uploads`, { method: 'POST', body: form });
      return ((await res.json()) as { url: string }).url;
    },
    changeSlug(slug: string): Promise<{ slug: string }> {
      return request(`${conta}/my/account/slug`, { method: 'PUT', body: { slug } });
    },
    getDomain(): Promise<DomainResponse> {
      return request(`${conta}/my/domain`);
    },
    setDomain(host: string): Promise<DomainResponse> {
      return request(`${conta}/my/domain`, { method: 'PUT', body: { host } });
    },
    verifyDomain(): Promise<DomainResponse> {
      return request(`${conta}/my/domain/verify`, { method: 'POST' });
    },
    removeDomain(): Promise<void> {
      return request(`${conta}/my/domain`, { method: 'DELETE' });
    },
  };
}

export type PainelApi = ReturnType<typeof clienteDoPainel>;

export const {
  getMyPage,
  patchMyPage,
  putHours,
  getMyGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  createLink,
  updateLink,
  reorderLinks,
  deleteLink,
  getAnalytics,
  getLinksHealth,
  uploadImage,
  changeSlug,
  getDomain,
  setDomain,
  verifyDomain,
  removeDomain,
} = clienteDoPainel();
