const POR_HOST: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'],
  [/(^|\.)(facebook\.com|fb\.com|messenger\.com)$/, 'facebook'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)google\.[a-z.]+$/, 'google'],
];

const POR_APP: [RegExp, string][] = [
  [/Instagram/i, 'instagram'],
  [/FBAN|FBAV/i, 'facebook'],
  [/BytedanceWebview|musical_ly|TikTok/i, 'tiktok'],
  [/WhatsApp/i, 'whatsapp'],
];

/**
 * De onde a visita veio, em uma palavra. Usa o ?o=qr dos cartazes, o navegador embutido dos
 * aplicativos (que costuma esconder o referrer) e, por fim, o referrer.
 */
export function visitSource(search: string, referrer: string, userAgent: string, ownHost: string): string {
  if (new URLSearchParams(search).get('o') === 'qr') return 'qr';
  for (const [re, origem] of POR_APP) if (re.test(userAgent)) return origem;
  let host: string;
  try {
    host = new URL(referrer).hostname;
  } catch {
    return 'direto';
  }
  if (host === ownHost) return 'direto';
  for (const [re, origem] of POR_HOST) if (re.test(host)) return origem;
  return 'outros';
}
