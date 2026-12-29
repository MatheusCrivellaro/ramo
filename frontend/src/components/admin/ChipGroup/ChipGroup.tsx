import type { ReactNode } from 'react';
import { useRovingRadio } from '../../../hooks/useRovingRadio';

export interface ChipOption<T extends string> {
  value: T;
  label: ReactNode;
  /** aria-label quando o conteúdo visível não é textual (ex.: setas de direção). */
  ariaLabel?: string;
  disabled?: boolean;
  /** Tooltip (title) opcional. */
  hint?: string;
}

interface ChipGroupProps<T extends string> {
  /** Rótulo visível do campo. Omitido → renderiza só o radiogroup (use ariaLabel). */
  label?: string;
  /** aria-label do radiogroup quando não há rótulo visível. */
  ariaLabel?: string;
  options: ChipOption<T>[];
  selected: T | undefined;
  onSelect: (value: T) => void;
  help?: string;
  /** Classe extra por chip (ex.: choice-chip--icon). */
  chipClassName?: string;
}

/**
 * Radiogroup de chips — o padrão de escolha do painel (estilos, formas,
 * fundos, layouts). Teclado: setas movem a seleção (roving tabindex).
 */
export function ChipGroup<T extends string>(props: ChipGroupProps<T>) {
  const { label, ariaLabel, options, selected, onSelect, help, chipClassName } = props;
  const selectedIndex = options.findIndex((o) => o.value === selected);
  const roving = useRovingRadio(
    options.length,
    selectedIndex,
    (i) => onSelect(options[i].value),
    (i) => !!options[i].disabled,
  );

  const group = (
    <div
      className="choice-grid"
      role="radiogroup"
      aria-label={ariaLabel ?? label}
      ref={roving.containerRef}
      onKeyDown={roving.onKeyDown}
    >
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={selected === o.value}
          aria-label={o.ariaLabel}
          title={o.hint}
          disabled={o.disabled}
          tabIndex={roving.tabIndex(i)}
          className={`choice-chip${chipClassName ? ` ${chipClassName}` : ''}${selected === o.value ? ' is-selected' : ''}`}
          onClick={() => onSelect(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );

  if (!label) return group;

  return (
    <div className="adm-field">
      <span className="adm-label">{label}</span>
      {help ? <p className="adm-help">{help}</p> : null}
      {group}
    </div>
  );
}
