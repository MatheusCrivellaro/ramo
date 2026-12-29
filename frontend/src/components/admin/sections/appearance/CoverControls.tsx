import { useId } from 'react';
import type { CoverForma, PageCover, PageTheme } from '../../../../types/page';
import { ESTAMPAS } from '../../../../data/themeCatalog';
import { mixHex } from '../../../../utils/contrast';
import { Banner } from '../../../Banner/Banner';
import { ChipGroup } from '../../ChipGroup/ChipGroup';
import { ImageField } from '../../ImageField/ImageField';
import { VisualPicker } from '../../VisualPicker/VisualPicker';
import type { VisualOption } from '../../VisualPicker/VisualPicker';
import { Amostra } from './Amostra';
import { ColorField } from './ColorField';
import './ColorField.css';

type TipoCapa = PageCover['type'] | 'nenhuma';

const TIPOS: VisualOption<TipoCapa>[] = [
  { value: 'nenhuma', label: 'Sem banner' },
  { value: 'cor', label: 'Cor' },
  { value: 'degrade', label: 'Degradê' },
  { value: 'estampa', label: 'Estampa' },
  { value: 'imagem', label: 'Foto', pro: true },
  { value: 'toldo', label: 'Toldo' },
];

const FORMAS: VisualOption<CoverForma>[] = [
  { value: 'reto', label: 'Reto' },
  { value: 'curva', label: 'Curva' },
  { value: 'onda', label: 'Onda' },
  { value: 'diagonal', label: 'Diagonal' },
  { value: 'cartao', label: 'Solto' },
];

const ROTULOS_CORES: Partial<Record<PageCover['type'], [string, string]>> = {
  degrade: ['Começa em', 'Termina em'],
  estampa: ['Fundo da estampa', 'Desenho'],
  toldo: ['Listra 1', 'Listra 2'],
};

const MAX_FRASE = 60;

/** Troca o tipo mantendo altura, recorte, frase e, quando cabe, as cores. */
function trocarTipo(type: PageCover['type'], theme: PageTheme): PageCover {
  const atual = theme.cover;
  const acento = theme.accentColor;
  const base: PageCover = {
    type,
    altura: atual?.altura,
    forma: atual?.forma,
    avatar: atual?.avatar,
    texto: atual?.texto,
  };
  switch (type) {
    case 'cor':
      return { ...base, cor: atual?.cores?.[0] ?? atual?.cor ?? acento };
    case 'imagem':
      return { ...base, imagemUrl: atual?.imagemUrl ?? '', cor: atual?.cor ?? acento };
    case 'toldo':
      return { ...base, cores: [atual?.cores?.[0] ?? acento, '#ffffff'] };
    default:
      return {
        ...base,
        cores: atual?.cores ?? [acento, theme.accentColor2 ?? mixHex(acento, '#ffffff', 0.4)],
        estilo: type === 'estampa' ? 'listras' : undefined,
      };
  }
}

interface CoverControlsProps {
  value: PageTheme;
  onChange: (patch: Partial<PageTheme>) => void;
}

/** O banner do alto da página. Vem desligado; o toldo é uma das opções. */
export function CoverControls({ value, onChange }: CoverControlsProps) {
  const cover = value.cover;
  const active: TipoCapa = cover?.type ?? 'nenhuma';
  const veuId = useId();
  const fraseId = useId();

  function patchCover(patch: Partial<PageCover>) {
    if (cover) onChange({ cover: { ...cover, ...patch } });
  }

  const cores = cover?.cores ?? [value.accentColor, '#ffffff'];
  const rotulos = cover ? ROTULOS_CORES[cover.type] : undefined;

  /** Miniatura com o renderer de verdade: o que aparece aqui é o que vai para a página. */
  function miniatura(c: PageCover | undefined) {
    return (
      <Amostra theme={{ ...value, cover: c, details: undefined }} tipo="banner">
        {c ? <Banner cover={{ ...c, texto: null, altura: 'baixa' }} /> : null}
      </Amostra>
    );
  }

  return (
    <>
      <VisualPicker
        label="Banner"
        help="A faixa no alto da página, atrás da sua foto."
        options={TIPOS}
        selected={active}
        onSelect={(tipo) => onChange({ cover: tipo === 'nenhuma' ? undefined : trocarTipo(tipo, value) })}
        amostra={(tipo) => {
          if (tipo === 'imagem' && !cover?.imagemUrl) {
            return (
              <Amostra theme={{ ...value, cover: undefined }} tipo="banner-foto">
                <span className="amostra__foto-vazia" />
              </Amostra>
            );
          }
          return miniatura(tipo === 'nenhuma' ? undefined : { ...(tipo === active ? cover! : trocarTipo(tipo, value)), forma: 'reto' });
        }}
      />

      {cover?.type === 'imagem' ? (
        <ImageField
          label="Foto do banner"
          value={cover.imagemUrl ?? ''}
          onChange={(imagemUrl) => patchCover({ imagemUrl })}
          help="Fotos deitadas funcionam melhor."
        />
      ) : null}

      {cover?.type === 'cor' ? (
        <div className="cor-grade">
          <ColorField label="Cor do banner" value={cover.cor} fallback={value.accentColor} onChange={(cor) => patchCover({ cor })} />
        </div>
      ) : null}

      {cover && rotulos ? (
        <div className="cor-grade">
          {rotulos.map((rotulo, i) => (
            <ColorField
              key={rotulo}
              label={rotulo}
              value={cores[i]}
              fallback="#ffffff"
              onChange={(cor) => patchCover({ cores: cores.map((c, j) => (j === i ? cor : c)) })}
            />
          ))}
        </div>
      ) : null}

      {cover?.type === 'estampa' ? (
        <VisualPicker
          label="Desenho da estampa"
          options={ESTAMPAS}
          selected={cover.estilo ?? 'listras'}
          onSelect={(estilo) => patchCover({ estilo })}
          amostra={(estilo) => miniatura({ ...cover, estilo, forma: 'reto' })}
        />
      ) : null}

      {cover && cover.type !== 'toldo' ? (
        <>
          <VisualPicker
            label="Recorte"
            options={FORMAS}
            selected={cover.forma ?? 'reto'}
            onSelect={(forma) => patchCover({ forma })}
            amostra={(forma) => miniatura({ ...cover, forma })}
          />

          <ChipGroup
            label="Altura"
            options={[
              { value: 'baixa', label: 'Baixa' },
              { value: 'media', label: 'Média' },
              { value: 'alta', label: 'Alta' },
            ]}
            selected={cover.altura ?? 'media'}
            onSelect={(altura) => patchCover({ altura })}
          />

          {cover.type === 'imagem' ? (
            <>
              <ChipGroup
                label="Parte da foto que aparece"
                options={[
                  { value: 'topo', label: 'De cima' },
                  { value: 'centro', label: 'Do meio' },
                  { value: 'base', label: 'De baixo' },
                ]}
                selected={cover.foco ?? 'centro'}
                onSelect={(foco) => patchCover({ foco })}
              />
              <div className="adm-field">
                <label className="adm-label" htmlFor={veuId}>
                  Escurecer a foto: {cover.veu ?? 25}%
                </label>
                <input
                  id={veuId}
                  type="range"
                  min={0}
                  max={70}
                  step={5}
                  value={cover.veu ?? 25}
                  onChange={(e) => patchCover({ veu: Number(e.target.value) })}
                />
              </div>
            </>
          ) : null}

          {value.avatarShape === 'nenhuma' ? null : (
            <ChipGroup
              label="Sua foto"
              options={[
                { value: 'sobre', label: 'Sobre o banner' },
                { value: 'abaixo', label: 'Abaixo do banner' },
              ]}
              selected={cover.avatar ?? 'sobre'}
              onSelect={(avatar) => patchCover({ avatar })}
            />
          )}

          <div className="adm-field">
            <label className="adm-label" htmlFor={fraseId}>
              Frase no banner
            </label>
            <input
              id={fraseId}
              className="adm-input"
              maxLength={MAX_FRASE}
              placeholder="Encomendas de Natal até dia 20"
              value={cover.texto ?? ''}
              onChange={(e) => patchCover({ texto: e.target.value })}
            />
            <p className="adm-help">Opcional, até {MAX_FRASE} letras.</p>
          </div>
        </>
      ) : null}
    </>
  );
}
