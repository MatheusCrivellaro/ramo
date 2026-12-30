import { buildWaMeUrl } from './waMe';

/** "seusite.com.br" vira "https://seusite.com.br"; o que já tem esquema fica como está. */
export function completarUrl(v: string): string {
  const t = v.trim();
  return /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
}

/** Endereço de site com domínio completo. */
export const pareceSite = (url: string) => /^https?:\/\/[^\s/]+\.[^\s]+/i.test(url);

const PERFIL: Record<string, string> = {
  instagram: 'https://www.instagram.com/',
  tiktok: 'https://www.tiktok.com/@',
  youtube: 'https://www.youtube.com/@',
  x: 'https://x.com/',
};

const DOMINIO: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)(x|twitter)\.com$/, 'x'],
  [/(^|\.)(wa\.me|whatsapp\.com)$/, 'whatsapp'],
];

/** De qual rede é o link colado; null se não der para saber. */
export function redeDoLink(digitado: string): string | null {
  const dominio = digitado.trim().toLowerCase().match(/^(?:https?:\/\/)?([^/?#\s]+)[/?#]/)?.[1];
  return (dominio && DOMINIO.find(([re]) => re.test(dominio))?.[1]) || null;
}

/** O que a pessoa digitou numa rede vira o endereço dela: aceita "@loja", o telefone no WhatsApp ou o link. */
export function urlDaRede(plataforma: string, digitado: string): string {
  const t = digitado.trim();
  if (t === '') return '';
  if (plataforma === 'whatsapp') {
    const wa = /[a-z]|^\+(?!\s*55)/i.test(t) ? null : buildWaMeUrl(t, '');
    if (wa) return wa;
  }
  const nome = t.replace(/^@/, '');
  // "loja.doce" é um perfil; "loja.com.br" e "instagram.com/loja" são endereços.
  const ehPerfil = t.startsWith('@') || (/^[\w.]+$/.test(t) && !/\.(com|br|net|me|bio|app|tv)$/i.test(t));
  if (PERFIL[plataforma] && ehPerfil && /^[\w.-]+$/.test(nome)) return PERFIL[plataforma] + nome;
  return completarUrl(t);
}
