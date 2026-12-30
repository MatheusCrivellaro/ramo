import { useId } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useRovingRadio } from '../../../hooks/useRovingRadio';
import './VisualPicker.css';

export interface VisualOption<T extends string> {
  value: T;
  label: string;
  pro?: boolean;
}

interface VisualPickerProps<T extends string> {
  label: string;
  options: VisualOption<T>[];
  selected: T | undefined;
  onSelect: (value: T) => void;
  /** A amostra de cada opção, desenhada com as cores e letras da própria página. */
  amostra: (value: T) => ReactNode;
  /** Largura mínima de cada quadro, em px. */
  min?: number;
  help?: string;
}

/** Radiogroup de amostras: a pessoa escolhe pelo que vê, e o nome só confirma. */
export function VisualPicker<T extends string>(props: VisualPickerProps<T>) {
  const { label, options, selected, onSelect, amostra, min = 104, help } = props;
  const id = useId();
  const roving = useRovingRadio(
    options.length,
    options.findIndex((o) => o.value === selected),
    (i) => onSelect(options[i].value),
  );

  return (
    <div className="adm-field">
      <span className="adm-label" id={id}>
        {label}
      </span>
      {help ? <p className="adm-help">{help}</p> : null}
      <div
        className="visual-picker"
        style={{ '--min': `${min}px` } as CSSProperties}
        role="radiogroup"
        aria-labelledby={id}
        ref={roving.containerRef}
        onKeyDown={roving.onKeyDown}
      >
        {options.map((o, i) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected === o.value}
            aria-label={o.pro ? `${o.label} (Pro)` : o.label}
            tabIndex={roving.tabIndex(i)}
            className={`visual-picker__opcao${selected === o.value ? ' is-selected' : ''}`}
            onClick={() => {
              if (selected !== o.value) onSelect(o.value);
            }}
          >
            <span className="visual-picker__amostra" aria-hidden="true">
              {amostra(o.value)}
            </span>
            <span className="visual-picker__nome">
              {o.label}
              {o.pro ? <small>Pro</small> : null}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
