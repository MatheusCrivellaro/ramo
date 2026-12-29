import type { PageTheme } from '../../../../types/page';
import { aplicarPaleta, paletaAtual, PALETAS } from '../../../../data/themeCatalog';
import { VisualPicker } from '../../VisualPicker/VisualPicker';
import './PalettePicker.css';

interface PalettePickerProps {
  value: PageTheme;
  onChange: (patch: Partial<PageTheme>) => void;
}

const OPCOES = PALETAS.map((p) => ({ value: p.id, label: p.nome }));

/** Paletas prontas: trocam todas as cores de uma vez, sem mexer no resto. */
export function PalettePicker({ value, onChange }: PalettePickerProps) {
  const achar = (id: string) => PALETAS.find((p) => p.id === id)!;
  return (
    <VisualPicker
      label="Paletas"
      help="Trocam as cores da página, dos botões e do banner."
      options={OPCOES}
      selected={paletaAtual(value)?.id}
      onSelect={(id) => onChange(aplicarPaleta(value, achar(id)))}
      amostra={(id) => {
        const p = achar(id);
        return (
          <span className="paleta" style={{ background: p.fundo }}>
            <span style={{ background: p.principal }} />
            <span style={{ background: p.segunda }} />
            <span style={{ background: p.botao }} />
            <span style={{ background: p.texto }} />
          </span>
        );
      }}
    />
  );
}
