// Endereço de um lugar: guardado como link do Google Maps, com o ponto exato na busca e o texto depois do #
// (o # não sai do navegador). Links antigos, só com o texto digitado, continuam valendo.

export interface Lugar {
  /** O endereço escrito, para mostrar a pessoas. */
  texto: string;
  ponto: { lat: number; lng: number } | null;
}

export function urlDoLugar(texto: string, lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}#${encodeURIComponent(texto)}`;
}

export function lerLugar(url: string | null | undefined): Lugar | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (!/^(www\.|maps\.)?google\.com$/.test(u.hostname) || !u.pathname.startsWith('/maps')) return null;
    const busca = u.searchParams.get('query') ?? u.searchParams.get('q');
    if (!busca) return null;
    const p = busca.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    const ponto = p ? { lat: Number(p[1]), lng: Number(p[2]) } : null;
    return { texto: decodeURIComponent(u.hash.slice(1)) || (ponto ? '' : busca), ponto };
  } catch {
    return null;
  }
}

export function urlDoWaze({ texto, ponto }: Lugar): string {
  return ponto
    ? `https://waze.com/ul?ll=${ponto.lat},${ponto.lng}&navigate=yes`
    : `https://waze.com/ul?q=${encodeURIComponent(texto)}&navigate=yes`;
}

/** "Rua Itapura 500" tem o número 500, mesmo que o mapa só conheça a rua. O 7 de "Rua 7 de Setembro" não conta. */
export function numeroDigitado(busca: string, rua: string): string {
  const daRua = new Set(rua.match(/\d+/g));
  const numeros = busca.replace(/\d{5}-?\d{3}/, '').matchAll(/[\s,](\d{1,5})\b(?!\s+de\s)/gi);
  return [...numeros].map((m) => m[1]).find((n) => !daRua.has(n)) ?? '';
}
