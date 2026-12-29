import { mesesDeEconomia } from '../../data/plans';
import type { Cycle } from '../../types/admin';
import './CicloToggle.css';

const OPCOES: { v: Cycle; label: string; extra?: string }[] = [
  { v: 'MENSAL', label: 'Por mês' },
  { v: 'ANUAL', label: 'Por ano', extra: `economize ${Math.min(mesesDeEconomia('PRO'), mesesDeEconomia('NEGOCIOS'))} meses` },
];

/** Mensal ou anual; o mensal vem primeiro. */
export function CicloToggle({ ciclo, onChange }: { ciclo: Cycle; onChange: (c: Cycle) => void }) {
  return (
    <fieldset className="ciclo">
      <legend className="sr-only">Forma de pagamento</legend>
      {OPCOES.map((o) => (
        <label key={o.v} className={ciclo === o.v ? 'is-on' : ''}>
          <input type="radio" name="ciclo" checked={ciclo === o.v} onChange={() => onChange(o.v)} />
          {o.label}
          {o.extra ? <small>{o.extra}</small> : null}
        </label>
      ))}
    </fieldset>
  );
}
