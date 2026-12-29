export type Aba = 'perfil' | 'links' | 'aparencia' | 'extras';
export interface Destino {
  aba: Aba;
  alvo?: string;
}

/** Pedaços da página e onde cada um se edita. A ordem importa: do mais específico para o mais geral. */
const MAPA: [seletor: string, aba: Aba, alvo?: string][] = [
  ['.pause-banner', 'extras', 'ferias'],
  ['.open-now-badge', 'extras', 'horario'],
  ['.pix-card', 'extras', 'pix'],
  ['.google-badge', 'extras', 'google'],
  ['.contact-capture', 'extras', 'novidades'],
  ['.social-icons', 'extras', 'redes'],
  ['.balcao-botao', 'extras', 'contato'],
  ['.profile-header', 'perfil'],
  ['.ramo-cover, .ramo-toldo', 'aparencia', 'banner'],
];

export function destinoDoToque(el: Element): Destino {
  const item = el.closest<HTMLElement>('[data-item]');
  if (item) return { aba: 'links', alvo: item.dataset.item };
  for (const [seletor, aba, alvo] of MAPA) if (el.closest(seletor)) return { aba, alvo };
  if (el.closest('.link-group, .atalhos')) return { aba: 'links' };
  return { aba: 'aparencia', alvo: 'fundo' };
}
