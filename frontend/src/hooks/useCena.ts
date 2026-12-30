import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/**
 * Como medir o avanço (de 0 a 1):
 * - `presa`: seção alta com um filho grudado na tela; vai do começo ao fim do trecho preso.
 * - `passa`: do elemento apontar embaixo até sumir em cima.
 * - `sai`: do topo da página até o elemento ter rolado inteiro.
 */
type Modo = 'presa' | 'passa' | 'sai';
type Desenhar = (p: number, el: HTMLElement) => void;
interface Cena {
  el: HTMLElement;
  modo: Modo;
  desenhar: { current: Desenhar | undefined };
  atual: number;
}

export const limitar = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

/** Avanço dentro de um trecho da cena, com saída e chegada suaves. */
export const trecho = (p: number, de: number, ate: number) => {
  const t = limitar((p - de) / (ate - de));
  return t * t * (3 - 2 * t);
};

const cenas = new Set<Cena>();
let quadro = 0;
let antes = 0;

function medir({ el, modo }: Cena): number {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  if (modo === 'presa') return limitar(-r.top / Math.max(1, r.height - vh));
  if (modo === 'passa') return limitar((vh - r.top) / (vh + r.height));
  return limitar(-r.top / Math.max(1, r.height));
}

function tique(agora: number) {
  // O avanço persegue a rolagem: a roda do mouse anda aos trancos, a cena não.
  const passo = 1 - Math.exp(-Math.min(agora - antes, 64) / 90);
  antes = agora;
  quadro = 0;
  const alvos = [...cenas].map((c) => [c, medir(c)] as const);
  let falta = false;
  for (const [c, alvo] of alvos) {
    if (c.atual === alvo) continue;
    const seguir = c.atual >= 0 && Math.abs(alvo - c.atual) > 0.0008;
    c.atual = seguir ? c.atual + (alvo - c.atual) * passo : alvo;
    if (seguir) falta = true;
    if (c.desenhar.current) c.desenhar.current(c.atual, c.el);
    else c.el.style.setProperty('--p', c.atual.toFixed(4));
  }
  if (falta) quadro = requestAnimationFrame(tique);
}

function pedir() {
  if (quadro) return;
  antes = performance.now() - 16;
  quadro = requestAnimationFrame(tique);
}

/**
 * Liga um elemento à rolagem. É para o que conta uma história no ritmo de quem rola; o que só precisa aparecer
 * usa `useEntrada`. Sem `desenhar`, escreve o avanço em `--p`.
 * Com movimento reduzido não faz nada: o CSS precisa ter o valor final em cada `var(--p, …)`.
 */
export function useCena(ref: RefObject<HTMLElement | null>, modo: Modo, desenhar?: Desenhar) {
  const reduzido = usePrefersReducedMotion();
  const ultimo = useRef(desenhar);
  useEffect(() => {
    ultimo.current = desenhar;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || reduzido) return;
    const cena: Cena = { el, modo, desenhar: ultimo, atual: -1 };
    cenas.add(cena);
    if (cenas.size === 1) {
      window.addEventListener('scroll', pedir, { passive: true });
      window.addEventListener('resize', pedir);
    }
    pedir();
    return () => {
      cenas.delete(cena);
      if (cenas.size > 0) return;
      window.removeEventListener('scroll', pedir);
      window.removeEventListener('resize', pedir);
      cancelAnimationFrame(quadro);
      quadro = 0;
    };
  }, [ref, modo, reduzido]);
}
