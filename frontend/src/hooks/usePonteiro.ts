import { useEffect } from 'react';
import type { RefObject } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/** Escreve em `--mx` e `--my` (de -1 a 1) onde o mouse está sobre o elemento. Em tela de toque não faz nada. */
export function usePonteiro(ref: RefObject<HTMLElement | null>) {
  const reduzido = usePrefersReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduzido || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let quadro = 0;
    let [x, y, alvoX, alvoY] = [0, 0, 0, 0];
    const tique = () => {
      x += (alvoX - x) * 0.09;
      y += (alvoY - y) * 0.09;
      el.style.setProperty('--mx', x.toFixed(3));
      el.style.setProperty('--my', y.toFixed(3));
      quadro = Math.abs(alvoX - x) + Math.abs(alvoY - y) > 0.004 ? requestAnimationFrame(tique) : 0;
    };
    const ir = (nx: number, ny: number) => {
      alvoX = nx;
      alvoY = ny;
      if (!quadro) quadro = requestAnimationFrame(tique);
    };
    const mover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ir(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };
    const sair = () => ir(0, 0);
    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerleave', sair);
    return () => {
      cancelAnimationFrame(quadro);
      el.removeEventListener('pointermove', mover);
      el.removeEventListener('pointerleave', sair);
    };
  }, [ref, reduzido]);
}
