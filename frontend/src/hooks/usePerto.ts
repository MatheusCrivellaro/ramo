import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

/** Vira verdadeiro quando o elemento está a menos de uma tela de aparecer: hora de baixar o que só ele usa. */
export function usePerto(ref: RefObject<Element | null>): boolean {
  const [perto, setPerto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) return setPerto(true);
    const olho = new IntersectionObserver(([e]) => e.isIntersecting && setPerto(true), { rootMargin: '100% 0px' });
    olho.observe(el);
    return () => olho.disconnect();
  }, [ref]);
  return perto;
}
