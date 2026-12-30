import { useId } from 'react';
import './ColorField.css';

interface ColorFieldProps {
  label: string;
  value: string | null | undefined;
  /** Cor mostrada enquanto nada foi escolhido. */
  fallback: string;
  onChange: (cor: string) => void;
  /** Presente quando a cor é opcional: volta ao valor automático. */
  onClear?: () => void;
  help?: string;
}

/** Um quadrado de cor com nome. Opcional: sem escolha, a cor é calculada para ficar legível. */
export function ColorField({ label, value, fallback, onChange, onClear, help }: ColorFieldProps) {
  const id = useId();
  return (
    <div className="cor-campo">
      <input id={id} type="color" value={value ?? fallback} onChange={(e) => onChange(e.target.value)} />
      <div>
        <label htmlFor={id}>{label}</label>
        {help ? <p className="adm-help">{help}</p> : null}
        {onClear ? (
          value ? (
            <button type="button" className="cor-campo__auto" aria-label={`${label}: voltar ao automático`} onClick={onClear}>
              Voltar ao automático
            </button>
          ) : (
            <span className="adm-help">Automática</span>
          )
        ) : (
          <span className="cor-campo__hex">{(value ?? fallback).toUpperCase()}</span>
        )}
      </div>
    </div>
  );
}
