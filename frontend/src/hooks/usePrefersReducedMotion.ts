import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function assinar(avisar: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener('change', avisar);
  return () => mql.removeEventListener('change', avisar);
}

/** Espelha a media query de reduced motion (com update ao vivo). No HTML gerado no build vale false. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(assinar, () => window.matchMedia(QUERY).matches, () => false);
}
