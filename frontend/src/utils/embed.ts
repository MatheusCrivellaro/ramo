// Detecção de embed sob demanda (YouTube / Google Maps) a partir da URL do link.
// Privacidade por padrão: o iframe só é montado após o toque do visitante
// (EmbedFrame), e o YouTube entra via youtube-nocookie.com.

export interface EmbedInfo {
  type: 'youtube' | 'mapa';
  src: string;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export function detectEmbed(url: string | null | undefined): EmbedInfo | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www|m)\./, '');

  // youtube-nocookie.com: é a URL que o próprio YouTube entrega em
  // "Compartilhar → Incorporar" com privacidade reforçada — o dono pode colar essa.
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    let id: string | null = null;
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    const path = u.pathname.match(/^\/(shorts|live|embed)\/([^/]+)/);
    if (path) id = path[2];
    return id && YOUTUBE_ID.test(id)
      ? { type: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}` }
      : null;
  }
  if (host === 'youtu.be') {
    const id = u.pathname.slice(1);
    return YOUTUBE_ID.test(id)
      ? { type: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}` }
      : null;
  }

  if ((host === 'google.com' || host === 'maps.google.com') && u.pathname.startsWith('/maps')) {
    const q = u.searchParams.get('q') ?? u.searchParams.get('query');
    let query = q;
    if (!query) {
      const place = u.pathname.match(/\/maps\/place\/([^/]+)/);
      try {
        if (place) query = decodeURIComponent(place[1]).replace(/\+/g, ' ');
      } catch {
        return null; // endereço com % fora do padrão
      }
    }
    return query
      ? { type: 'mapa', src: `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed` }
      : null;
  }

  return null;
}
