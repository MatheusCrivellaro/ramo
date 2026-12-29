import { useRef } from 'react';
import type { KeyboardEvent, RefObject } from 'react';

interface RovingRadio {
  containerRef: RefObject<HTMLDivElement | null>;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  /** tabindex rotativo: só o item selecionado (ou o primeiro) entra na ordem de Tab. */
  tabIndex: (index: number) => 0 | -1;
}

/**
 * Navegação por setas em role=radiogroup (padrão WAI-ARIA APG): as setas
 * movem seleção e foco juntos; Tab entra e sai do grupo por um único item.
 * `selected` é o índice do item marcado (-1 quando nada corresponde — ex.:
 * cor livre fora das sugestões).
 */
export function useRovingRadio(
  count: number,
  selected: number,
  onSelect: (index: number) => void,
  isDisabled?: (index: number) => boolean,
): RovingRadio {
  const containerRef = useRef<HTMLDivElement>(null);

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    let dir = 0;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') dir = 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') dir = -1;
    if (dir === 0 || count === 0) return;
    e.preventDefault();
    const base = selected >= 0 ? selected : 0;
    // avança até o próximo habilitado (no máximo uma volta completa)
    let next = base;
    for (let passo = 0; passo < count; passo++) {
      next = (next + dir + count) % count;
      if (!isDisabled?.(next)) break;
    }
    if (isDisabled?.(next)) return;
    onSelect(next);
    // move o foco junto com a seleção depois do re-render do tabindex
    requestAnimationFrame(() => {
      const radios = containerRef.current?.querySelectorAll<HTMLElement>('[role="radio"]');
      radios?.[next]?.focus();
    });
  }

  const tabIndex = (index: number): 0 | -1 => (index === (selected >= 0 ? selected : 0) ? 0 : -1);

  return { containerRef, onKeyDown, tabIndex };
}
