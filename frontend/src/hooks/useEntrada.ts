import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

interface Opcoes {
  /** Quanto da altura da tela a peça precisa subir antes de começar, em %. */
  margem?: number;
  /** `false` quando a peça fica à espera, fora da tela; `true` quando entra. */
  aoMudar?: (entrou: boolean) => void;
}

/**
 * Animação que toca sozinha, uma vez, quando a peça aparece. Escreve `--e`: 0 à espera, 1 depois de entrar;
 * o ritmo é do `transition` no CSS. Para o que precisa acompanhar a rolagem, use `useCena`.
 * Quem já está na tela (ou acima dela) ao abrir fica pronto. Sem JavaScript ou com movimento reduzido, `--e` não
 * existe: o CSS precisa ter o valor final em cada `var(--e, 1)`.
 */
export function useEntrada(ref: RefObject<HTMLElement | null>, { margem = 18, aoMudar }: Opcoes = {}) {
  const reduzido = usePrefersReducedMotion();
  const ultimo = useRef(aoMudar);
  useEffect(() => {
    ultimo.current = aoMudar;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || reduzido) return;
    let espera = false;
    const observador = new IntersectionObserver(
      (avisos) => {
        const { isIntersecting, boundingClientRect } = avisos[avisos.length - 1];
        const entrou = isIntersecting || boundingClientRect.top < 0;
        el.style.setProperty('--e', entrou ? '1' : '0');
        if (entrou) observador.disconnect();
        if (entrou === espera) ultimo.current?.(entrou);
        espera = !entrou;
      },
      { rootMargin: `0px 0px -${margem}% 0px` },
    );
    observador.observe(el);
    return () => {
      observador.disconnect();
      el.style.removeProperty('--e');
    };
  }, [ref, margem, reduzido]);
}
