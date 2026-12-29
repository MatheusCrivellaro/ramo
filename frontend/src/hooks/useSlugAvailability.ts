import { useEffect, useState } from 'react';
import { isSlugAvailable } from '../api/client';
import { SLUG_PATTERN } from '../utils/slug';

export type SlugStatus = 'vazio' | 'curto' | 'checando' | 'livre' | 'ocupado' | 'desconhecido';

/** Consulta, enquanto a pessoa digita, se o endereço está livre. */
export function useSlugAvailability(slug: string): SlugStatus {
  const [resposta, setResposta] = useState<{ slug: string; livre: boolean | null } | null>(null);
  const valido = SLUG_PATTERN.test(slug);

  useEffect(() => {
    if (!valido) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      const livre = await isSlugAvailable(slug, ctrl.signal);
      if (!ctrl.signal.aborted) setResposta({ slug, livre });
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [slug, valido]);

  if (slug === '') return 'vazio';
  if (!valido) return 'curto';
  if (resposta?.slug !== slug) return 'checando';
  return resposta.livre === null ? 'desconhecido' : resposta.livre ? 'livre' : 'ocupado';
}
