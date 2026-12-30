import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';

interface Arrasto {
  de: number;
  para: number;
  dy: number;
  altura: number;
}

/**
 * Arrastar para reordenar uma lista vertical, com mouse ou dedo. Os itens são os
 * filhos `[data-ordem]` do mais próximo `[data-lista]`; no teclado, quem ordena é a seta.
 */
export function useArrastar(onSoltar: (de: number, para: number) => void) {
  const [arrasto, setArrasto] = useState<Arrasto | null>(null);
  const inicio = useRef<{ y: number; meios: number[] } | null>(null);

  const alca = (i: number) => ({
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button !== 0) return;
      const itens = [...(e.currentTarget.closest('[data-lista]')?.querySelectorAll<HTMLElement>('[data-ordem]') ?? [])];
      const rects = itens.map((el) => el.getBoundingClientRect());
      e.currentTarget.setPointerCapture(e.pointerId);
      inicio.current = { y: e.clientY + window.scrollY, meios: rects.map((r) => r.top + r.height / 2 + window.scrollY) };
      const vao = rects.length > 1 ? Math.max(0, rects[1].top - rects[0].bottom) : 0;
      setArrasto({ de: i, para: i, dy: 0, altura: rects[i].height + vao });
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const s = inicio.current;
      if (!s) return;
      const dy = e.clientY + window.scrollY - s.y;
      const centro = s.meios[i] + dy;
      const para = s.meios.filter((m, k) => k !== i && m < centro).length;
      setArrasto((a) => a && { ...a, dy, para });
    },
    onPointerUp() {
      if (inicio.current && arrasto && arrasto.para !== arrasto.de) onSoltar(arrasto.de, arrasto.para);
      inicio.current = null;
      setArrasto(null);
    },
    onPointerCancel() {
      inicio.current = null;
      setArrasto(null);
    },
  });

  /** Desloca cada item enquanto um deles está na mão. */
  function estilo(i: number) {
    if (!arrasto) return undefined;
    const { de, para, dy, altura } = arrasto;
    if (i === de) return { transform: `translateY(${dy}px)`, zIndex: 3, position: 'relative' as const };
    const passo = i > de && i <= para ? -altura : i < de && i >= para ? altura : 0;
    return { transform: `translateY(${passo}px)`, transition: 'transform 180ms ease-out' };
  }

  return { alca, estilo, naMao: arrasto?.de ?? null };
}
