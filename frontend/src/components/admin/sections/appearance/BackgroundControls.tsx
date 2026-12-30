import { useId } from 'react';
import {
  ANIMADOS,
  BOTANICOS,
  DEGRADES_PRONTOS,
  DIRECOES_DEGRADE,
  SUGESTOES_SOLIDOS,
  TEXTURAS,
} from '../../../../data/themeCatalog';
import type { BackgroundKind, PageBackground, PageTheme } from '../../../../types/page';
import { useRovingRadio } from '../../../../hooks/useRovingRadio';
import { ChipGroup } from '../../ChipGroup/ChipGroup';
import { PRESET_OPTIONS } from './presetColors';
import { VisualPicker } from '../../VisualPicker/VisualPicker';
import type { VisualOption } from '../../VisualPicker/VisualPicker';
import { Amostra } from './Amostra';
import { ImageField } from '../../ImageField/ImageField';
import { ColorField } from './ColorField';
import './BackgroundControls.css';

type TipoFundo = BackgroundKind | 'preset';

const TIPOS: VisualOption<TipoFundo>[] = [
  { value: 'preset', label: 'Pronto' },
  { value: 'solido', label: 'Cor sólida' },
  { value: 'degrade', label: 'Degradê' },
  { value: 'degrade-custom', label: 'Degradê próprio', pro: true },
  { value: 'textura', label: 'Textura' },
  { value: 'botanico', label: 'Botânico', pro: true },
  { value: 'animado', label: 'Animado', pro: true },
  { value: 'imagem', label: 'Foto', pro: true },
];

const TEXTURA_LABELS: Record<string, string> = {
  pontinhos: 'Pontinhos', grade: 'Grade', listras: 'Listras', ondas: 'Ondas', papel: 'Papel',
  azulejo: 'Azulejo', ladrilho: 'Ladrilho', xadrez: 'Xadrez',
};
const BOTANICO_LABELS: Record<string, string> = { folhas: 'Folhas', raminhos: 'Raminhos', flores: 'Flores' };
const ANIMADO_LABELS: Record<string, string> = { aurora: 'Aurora', respira: 'Respira' };

/** 0deg = para cima (semântica do linear-gradient), seguindo o motor de tema. */
const SETAS: Record<string, string> = {
  '0': '↑', '45': '↗', '90': '→', '135': '↘', '180': '↓', '225': '↙', '270': '←', '315': '↖', radial: '◎',
};

/** Defaults sensatos ao trocar de tipo — preserva a cor base quando faz sentido. */
function defaultsFor(kind: BackgroundKind, prev?: PageBackground): PageBackground {
  switch (kind) {
    case 'solido':
      return { type: 'solido', cor: prev?.cor ?? '#f1f4ec' };
    case 'degrade':
      return { type: 'degrade', estilo: 'ipe-ao-sol' };
    case 'degrade-custom':
      return { type: 'degrade-custom', cores: ['#ffe9a7', '#e2557b'], direcao: 180 };
    case 'textura':
      return { type: 'textura', estilo: 'pontinhos', cor: prev?.cor ?? '#f1f4ec' };
    case 'botanico':
      return { type: 'botanico', estilo: 'folhas', cor: prev?.cor ?? '#1f3327' };
    case 'animado':
      return { type: 'animado', estilo: 'aurora', cor: prev?.cor ?? '#0f1b33' };
    case 'imagem':
      // cor de fallback evita página quase preta enquanto a URL não é colada
      return { type: 'imagem', imagemUrl: prev?.imagemUrl ?? '', veu: 50, cor: prev?.cor };
  }
}

interface BackgroundControlsProps {
  value: PageTheme;
  onChange: (patch: Partial<PageTheme>) => void;
}

/** Controles de fundo da página: tipo + subcontroles condicionais por tipo. */
export function BackgroundControls({ value, onChange }: BackgroundControlsProps) {
  const bg = value.background;
  const active: TipoFundo = bg?.type ?? 'preset';
  const veuId = useId();

  function patchBg(patch: Partial<PageBackground>) {
    if (!bg) return;
    onChange({ background: { ...bg, ...patch } });
  }

  function switchType(kind: TipoFundo) {
    if (kind === 'preset') {
      // Re-clique no tipo já ativo é no-op — um patch vazio limparia namedTheme.
      if (!bg) return;
      onChange({ background: undefined });
      return;
    }
    if (bg?.type === kind) return;
    onChange({ background: defaultsFor(kind, bg) });
  }

  // Swatches (cores sugeridas e degradês prontos): mesmos radiogroups com
  // navegação por setas dos chips, só que com visual próprio.
  const solidoIdx = bg?.type === 'solido' ? SUGESTOES_SOLIDOS.indexOf(bg.cor ?? '') : -1;
  const rovingSolidos = useRovingRadio(SUGESTOES_SOLIDOS.length, solidoIdx, (i) =>
    patchBg({ cor: SUGESTOES_SOLIDOS[i] }),
  );
  const degradeIdx = bg?.type === 'degrade' ? DEGRADES_PRONTOS.findIndex((d) => d.id === bg.estilo) : -1;
  const rovingDegrades = useRovingRadio(DEGRADES_PRONTOS.length, degradeIdx, (i) =>
    patchBg({ estilo: DEGRADES_PRONTOS[i].id }),
  );

  function amostraDoFundo(background: PageBackground | undefined, preset = value.preset) {
    if (background?.type === 'animado') {
      return <span className="bg-animado-amostra" />;
    }
    return (
      <Amostra theme={{ ...value, preset, background, cover: undefined }} tipo="fundo">
        {background?.type === 'imagem' ? <span className="amostra__foto-vazia" /> : null}
      </Amostra>
    );
  }

  return (
    <div className="adm-field">
      <VisualPicker
        label="Fundo"
        options={TIPOS}
        selected={active}
        onSelect={switchType}
        amostra={(tipo) =>
          amostraDoFundo(tipo === 'preset' ? undefined : tipo === active ? bg : defaultsFor(tipo, tipo === 'imagem' ? undefined : bg))
        }
      />

      <div className="bg-subcontrols">
        {active === 'preset' ? (
          <>
            <VisualPicker
              label="Cores de base"
              options={PRESET_OPTIONS}
              selected={value.preset}
              onSelect={(p) => onChange({ preset: p, background: undefined })}
              amostra={(p) => amostraDoFundo(undefined, p)}
            />
          </>
        ) : null}

        {bg?.type === 'solido' ? (
          <div className="bg-row">
            <input
              type="color"
              className="bg-color-input"
              aria-label="Cor do fundo"
              value={bg.cor ?? '#f1f4ec'}
              onChange={(e) => patchBg({ cor: e.target.value })}
            />
            <div
              className="swatch-grid"
              role="radiogroup"
              aria-label="Sugestões de cor"
              ref={rovingSolidos.containerRef}
              onKeyDown={rovingSolidos.onKeyDown}
            >
              {SUGESTOES_SOLIDOS.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={bg.cor === c}
                  tabIndex={rovingSolidos.tabIndex(i)}
                  className={`swatch${bg.cor === c ? ' is-selected' : ''}`}
                  style={{ background: c }}
                  aria-label={`Cor ${c}`}
                  onClick={() => patchBg({ cor: c })}
                />
              ))}
            </div>
          </div>
        ) : null}

        {bg?.type === 'degrade' ? (
          <div
            className="bg-swatch-grid"
            role="radiogroup"
            aria-label="Degradê pronto"
            ref={rovingDegrades.containerRef}
            onKeyDown={rovingDegrades.onKeyDown}
          >
            {DEGRADES_PRONTOS.map((d, i) => (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={bg.estilo === d.id}
                tabIndex={rovingDegrades.tabIndex(i)}
                className={`bg-gradient-swatch${bg.estilo === d.id ? ' is-selected' : ''}`}
                style={{ background: d.css }}
                title={d.nome}
                aria-label={d.nome}
                onClick={() => patchBg({ estilo: d.id })}
              />
            ))}
          </div>
        ) : null}

        {bg?.type === 'degrade-custom' ? (
          <>
            <div className="bg-row">
              {(bg.cores ?? []).map((c, i) => (
                <input
                  key={i}
                  type="color"
                  className="bg-color-input"
                  aria-label={`Cor ${i + 1} do degradê`}
                  value={c}
                  onChange={(e) => {
                    const next = (bg.cores ?? []).slice();
                    next[i] = e.target.value;
                    patchBg({ cores: next });
                  }}
                />
              ))}
              {(bg.cores ?? []).length < 3 ? (
                <button
                  type="button"
                  className="adm-btn adm-btn--ghost adm-btn--sm"
                  onClick={() => patchBg({ cores: [...(bg.cores ?? []), '#2a9d8f'] })}
                >
                  + 3ª cor
                </button>
              ) : (
                <button
                  type="button"
                  className="adm-btn adm-btn--ghost adm-btn--sm"
                  onClick={() => patchBg({ cores: (bg.cores ?? []).slice(0, 2) })}
                >
                  Remover 3ª cor
                </button>
              )}
            </div>
            <span className="adm-label">Direção</span>
            <ChipGroup
              ariaLabel="Direção do degradê"
              chipClassName="choice-chip--icon"
              options={DIRECOES_DEGRADE.map((d) => ({
                value: String(d),
                label: SETAS[String(d)],
                ariaLabel: d === 'radial' ? 'Radial' : `${d} graus`,
              }))}
              selected={String(bg.direcao ?? 180)}
              onSelect={(v) => patchBg({ direcao: v === 'radial' ? 'radial' : Number(v) })}
            />
          </>
        ) : null}

        {bg?.type === 'textura' || bg?.type === 'botanico' ? (
          <>
            <ColorField label="Cor do fundo" value={bg.cor} fallback="#f1f4ec" onChange={(cor) => patchBg({ cor })} />
            <VisualPicker
              label={bg.type === 'textura' ? 'Textura' : 'Desenho'}
              options={
                bg.type === 'textura'
                  ? [...TEXTURAS].map((s) => ({ value: s as string, label: TEXTURA_LABELS[s] }))
                  : [...BOTANICOS].map((s) => ({ value: s as string, label: BOTANICO_LABELS[s] }))
              }
              selected={bg.estilo}
              onSelect={(s) => patchBg({ estilo: s })}
              amostra={(s) => amostraDoFundo({ ...bg, estilo: s })}
            />
          </>
        ) : null}

        {bg?.type === 'animado' ? (
          <>
            <ChipGroup
              ariaLabel="Estilo animado"
              options={ANIMADOS.map((s) => ({ value: s as string, label: ANIMADO_LABELS[s] }))}
              selected={bg.estilo}
              onSelect={(s) =>
                s === 'aurora'
                  ? patchBg({ estilo: 'aurora', cor: bg.cor ?? '#0f1b33', cores: undefined })
                  : patchBg({ estilo: 'respira', cores: bg.cores ?? ['#14281e', '#3e6b4f'] })
              }
            />
            {bg.estilo === 'aurora' ? (
              <div className="bg-row">
                <input
                  type="color"
                  className="bg-color-input"
                  aria-label="Cor base da aurora"
                  value={bg.cor ?? '#0f1b33'}
                  onChange={(e) => patchBg({ cor: e.target.value })}
                />
              </div>
            ) : (
              <div className="bg-row">
                {(bg.cores ?? ['#14281e', '#3e6b4f']).map((c, i) => (
                  <input
                    key={i}
                    type="color"
                    className="bg-color-input"
                    aria-label={`Cor ${i + 1} do respira`}
                    value={c}
                    onChange={(e) => {
                      const next = (bg.cores ?? ['#14281e', '#3e6b4f']).slice();
                      next[i] = e.target.value;
                      patchBg({ cores: next });
                    }}
                  />
                ))}
              </div>
            )}
            <p className="adm-help">Animações respeitam quem prefere menos movimento no aparelho.</p>
          </>
        ) : null}

        {bg?.type === 'imagem' ? (
          <>
            <ImageField
              label="Foto de fundo"
              value={bg.imagemUrl ?? ''}
              onChange={(imagemUrl) => patchBg({ imagemUrl })}
              help="Escurecemos um pouco a foto para o texto continuar legível."
            />
            <div className="adm-field">
              <label className="adm-label" htmlFor={veuId}>
                Escurecer a foto: {bg.veu ?? 50}%
              </label>
              <input
                id={veuId}
                type="range"
                min={45}
                max={70}
                step={1}
                value={bg.veu ?? 50}
                onChange={(e) => patchBg({ veu: Number(e.target.value) })}
              />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
