import type { PublicPageData } from '../types/page';
import { API_URL, PUBLIC_HOST } from '../config';

export type PageResult =
  | { status: 'ok'; data: PublicPageData; isMock: boolean }
  | { status: 'not-found' }
  | { status: 'error' };

/**
 * Busca a página pública. 404 é "não existe"; qualquer outra falha é erro de verdade, com botão de
 * tentar de novo. Só as páginas de exemplo do site caem nos dados embutidos.
 */
export async function fetchPublicPage(slug: string): Promise<PageResult> {
  try {
    const res = await fetch(`${API_URL}/api/v1/public/pages/${encodeURIComponent(slug)}`, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) return { status: 'ok', data: (await res.json()) as PublicPageData, isMock: false };
    if (res.status === 404) return (await exemplo(slug)) ?? { status: 'not-found' };
  } catch {
    // rede fora do ar ou resposta inválida: cai no erro abaixo
  }
  return (await exemplo(slug)) ?? { status: 'error' };
}

async function exemplo(slug: string): Promise<PageResult | null> {
  const { EXEMPLOS } = await import('../data/exemplos');
  const data = EXEMPLOS.find((e) => e.slug === slug);
  return data ? { status: 'ok', data, isMock: true } : null;
}

/** Este navegador abriu um domínio próprio de cliente, e não o site do Ramo? */
export function isCustomHost(host = window.location.hostname): boolean {
  return (
    host !== PUBLIC_HOST &&
    host !== `www.${PUBLIC_HOST}` &&
    host !== 'localhost' &&
    !/^[\d.]+$/.test(host) &&
    !host.includes(':') &&
    import.meta.env.PROD
  );
}

/** Qual página um domínio próprio mostra. null = domínio desconhecido; lança em falha de rede. */
export async function fetchSlugForHost(host: string): Promise<string | null> {
  const res = await fetch(`${API_URL}/api/v1/public/domains/${encodeURIComponent(host)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Domínio indisponível: ${res.status}`);
  return ((await res.json()) as { slug: string }).slug;
}

/** O endereço está livre? null quando não deu para saber (formato inválido ou rede fora). */
export async function isSlugAvailable(slug: string, signal?: AbortSignal): Promise<boolean | null> {
  try {
    const res = await fetch(`${API_URL}/api/v1/public/slugs/${encodeURIComponent(slug)}`, { signal });
    return res.ok ? ((await res.json()) as { available: boolean }).available : null;
  } catch {
    return null;
  }
}

export interface PixBrCode {
  payload: string;
  qrSvg: string;
}

/** Busca o "PIX copia e cola" + QR. Lança em erro de rede/HTTP (o chamador trata). */
export async function fetchPixBrCode(slug: string, valor?: string): Promise<PixBrCode> {
  const query = valor ? `?valor=${encodeURIComponent(valor)}` : '';
  const res = await fetch(
    `${API_URL}/api/v1/public/pages/${encodeURIComponent(slug)}/pix/brcode${query}`,
    { headers: { Accept: 'application/json' } },
  );
  if (!res.ok) {
    throw new Error(`BR Code indisponível: ${res.status}`);
  }
  return (await res.json()) as PixBrCode;
}

function beacon(url: string) {
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([], { type: 'application/json' }));
      return;
    }
  } catch {
    // segue para o fallback
  }
  fetch(url, { method: 'POST', keepalive: true }).catch(() => {});
}

/** Registra uma visualização, com a origem (só a categoria, nunca o endereço de onde veio). */
export function trackView(slug: string, origem: string) {
  beacon(`${API_URL}/api/v1/public/pages/${encodeURIComponent(slug)}/views?origem=${origem}`);
}

/** Registra o clique num link. Fire-and-forget — nunca bloqueia a navegação. */
export function trackClick(slug: string, linkId: string) {
  beacon(
    `${API_URL}/api/v1/public/pages/${encodeURIComponent(slug)}/links/${encodeURIComponent(linkId)}/clicks`,
  );
}

/**
 * Tenta abrir um link protegido. Devolve a URL no sucesso, null quando o
 * código não confere (403); lança nos demais casos. O 429 tem mensagem
 * própria ("aguarde") — rede fora do ar não pode virar "muitas tentativas".
 */
export async function unlockLink(slug: string, linkId: string, code: string): Promise<string | null> {
  const res = await fetch(
    `${API_URL}/api/v1/public/pages/${encodeURIComponent(slug)}/links/${encodeURIComponent(linkId)}/unlock`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ code }),
    },
  );
  if (res.status === 403) return null;
  if (res.status === 429) {
    throw new Error('Muitas tentativas. Aguarde um instante e tente de novo.');
  }
  if (!res.ok) throw new Error('Não deu para abrir agora. Tente de novo em instantes.');
  return ((await res.json()) as { url: string }).url;
}

export interface ContactSubmission {
  name: string;
  email?: string;
  phone?: string;
  consent: boolean;
  /** Honeypot — sempre '' para humanos. */
  website: string;
}

export interface ReportSubmission {
  url: string;
  kind: string;
  description: string;
  name?: string;
  email?: string;
  /** Honeypot: sempre '' para pessoas. */
  website: string;
}

/** Envia uma denúncia e devolve o número de protocolo. Lança Error com o detail da API. */
export async function submitReport(payload: ReportSubmission): Promise<string> {
  const res = await enviar('/api/v1/public/reports', payload);
  return ((await res.json()) as { protocol: string }).protocol;
}

/** Envia um contato para o bloco "Receber novidades". Lança Error com o detail da API. */
export async function submitContact(slug: string, payload: ContactSubmission): Promise<void> {
  await enviar(`/api/v1/public/pages/${encodeURIComponent(slug)}/contacts`, payload);
}

async function enviar(caminho: string, payload: unknown): Promise<Response> {
  const res = await fetch(API_URL + caminho, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail: string | undefined;
    try {
      detail = ((await res.json()) as { detail?: string }).detail;
    } catch {
      /* corpo não-JSON */
    }
    throw new Error(detail ?? 'Não deu para enviar agora. Tente de novo em instantes.');
  }
  return res;
}
