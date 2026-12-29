/**
 * Normaliza telefone brasileiro para o formato do wa.me: 55 + DDD + número, só dígitos.
 * Aceita máscara, +55, o zero antes do DDD e número já internacionalizado. Retorna null se não parecer BR válido.
 */
export function normalizeBrPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '');
  const national = (digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits).replace(/^0+/, '');
  if (national.length < 10 || national.length > 11) return null;
  return `55${national}`;
}

/** Monta https://wa.me/55...?text=... com a mensagem URL-encoded. */
export function buildWaMeUrl(phone: string, text?: string): string | null {
  const normalized = normalizeBrPhone(phone);
  if (!normalized) return null;
  const message = text?.trim();
  return message
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${normalized}`;
}

/** Botão de WhatsApp com o número pela metade: existe só na tela, não é salvo. */
export const WHATS_SEM_NUMERO = 'https://wa.me/';

/** O telefone e a mensagem de um link wa.me brasileiro; null para qualquer outro endereço. */
export function lerWaMe(url: string | null | undefined): { telefone: string; mensagem: string } | null {
  const [, numero, busca] = url?.match(/^https?:\/\/wa\.me\/(55\d{10,11})\/?(?:\?(.*))?$/i) ?? [];
  if (!numero) return null;
  const n = numero.slice(2);
  const corte = n.length - 4;
  return {
    telefone: `(${n.slice(0, 2)}) ${n.slice(2, corte)}-${n.slice(corte)}`,
    mensagem: new URLSearchParams(busca).get('text') ?? '',
  };
}
