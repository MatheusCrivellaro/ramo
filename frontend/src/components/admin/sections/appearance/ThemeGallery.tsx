import { DEGRADES_PRONTOS, TEMAS_CURADOS } from '../../../../data/themeCatalog';
import type { TemaCurado } from '../../../../data/themeCatalog';
import type { PageCover, PageTheme } from '../../../../types/page';
import { estampaCss } from '../../../../utils/svgPatterns';
import { useRovingRadio } from '../../../../hooks/useRovingRadio';
import { PRESET_BG } from './presetColors';
import { usesProLook } from '../../../../utils/themePro';
import './ThemeGallery.css';

/** CSS de fundo do cartão-preview, derivado do próprio combo curado. */
function previewBackground(t: TemaCurado['theme']): string {
  const bg = t.background;
  if (!bg) return PRESET_BG[t.preset ?? 'vitrine'];
  if (bg.type === 'degrade') {
    return DEGRADES_PRONTOS.find((d) => d.id === bg.estilo)?.css ?? PRESET_BG.vitrine;
  }
  return bg.cor ?? PRESET_BG.vitrine;
}

function corDoBanner(c: PageCover, acento: string): string {
  const [a, b] = c.cores ?? [c.cor ?? acento, acento];
  if (c.type === 'estampa') return estampaCss(c.estilo ?? 'listras', a, b);
  return c.type === 'degrade' ? `linear-gradient(135deg, ${a}, ${b})` : a;
}

interface ThemeGalleryProps {
  value: PageTheme;
  onApplyCurated: (curado: TemaCurado) => void;
}

/** Galeria "Modelos prontos": um clique aplica o combo inteiro e grava namedTheme. */
export function ThemeGallery({ value, onApplyCurated }: ThemeGalleryProps) {
  const selectedIdx = TEMAS_CURADOS.findIndex((c) => c.id === value.namedTheme);
  const roving = useRovingRadio(TEMAS_CURADOS.length, selectedIdx, (i) => onApplyCurated(TEMAS_CURADOS[i]));

  return (
    <div className="adm-field">
      <span className="adm-label">Modelos prontos</span>
      <div
        className="theme-gallery"
        role="radiogroup"
        aria-label="Modelos prontos"
        ref={roving.containerRef}
        onKeyDown={roving.onKeyDown}
      >
        {TEMAS_CURADOS.map((c, i) => {
          const selected = value.namedTheme === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={roving.tabIndex(i)}
              className={`theme-gallery__card${selected ? ' is-selected' : ''}`}
              onClick={() => onApplyCurated(c)}
            >
              <span className="theme-gallery__preview" style={{ background: previewBackground(c.theme) }} aria-hidden="true">
                {c.theme.cover ? (
                  <span className="theme-gallery__banner" style={{ background: corDoBanner(c.theme.cover, c.theme.accentColor!) }} />
                ) : null}
                <span className="theme-gallery__dot" style={{ background: c.theme.accentColor }} />
                <span className="theme-gallery__bar" style={{ background: c.theme.cardColor ?? '#ffffff' }} />
              </span>
              <span className="theme-gallery__name">
                {c.nome}
                {usesProLook(c.theme) ? <small>Pro</small> : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
