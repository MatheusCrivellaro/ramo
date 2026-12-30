import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { useContaAberta, usePlano } from '../../../admin/PainelContext';
import { usesProLook } from '../../../utils/themePro';
import type {
  AvatarShape,
  ButtonHover,
  ButtonShape,
  ButtonStyle,
  PageDetails,
  PageTheme,
  StemStyle,
} from '../../../types/page';
import { LETRAS } from '../../../data/themeCatalog';
import type { TemaCurado } from '../../../data/themeCatalog';
import type { SaveStatus } from '../../../hooks/useAutosave';
import { contrastRatio, meetsAA } from '../../../utils/contrast';
import { SaveIndicator } from '../SaveIndicator/SaveIndicator';
import { ChipGroup } from '../ChipGroup/ChipGroup';
import { VisualPicker } from '../VisualPicker/VisualPicker';
import type { VisualOption } from '../VisualPicker/VisualPicker';
import { Amostra } from './appearance/Amostra';
import { ColorField } from './appearance/ColorField';
import { PalettePicker } from './appearance/PalettePicker';
import { ThemeGallery } from './appearance/ThemeGallery';
import { BackgroundControls } from './appearance/BackgroundControls';
import { CoverControls } from './appearance/CoverControls';
import { baseBackgroundColor } from './appearance/presetColors';
import './sections.css';
import './AppearanceSection.css';

const PARTES = [
  { id: 'prontas', label: 'Modelos' },
  { id: 'cores', label: 'Cores' },
  { id: 'letras', label: 'Letras' },
  { id: 'banner', label: 'Banner' },
  { id: 'fundo', label: 'Fundo' },
  { id: 'botoes', label: 'Botões' },
  { id: 'perfil', label: 'Foto e nome' },
  { id: 'detalhes', label: 'Detalhes' },
] as const;
type Parte = (typeof PARTES)[number]['id'];

const SHAPES: VisualOption<ButtonShape>[] = [
  { value: 'arredondado', label: 'Arredondado' },
  { value: 'pilula', label: 'Pílula' },
  { value: 'reto', label: 'Reto' },
  { value: 'folha', label: 'Folha' },
];

const BUTTON_STYLES: VisualOption<ButtonStyle>[] = [
  { value: 'cartao', label: 'Cartão' },
  { value: 'cheio', label: 'Cheio' },
  { value: 'contorno', label: 'Contorno' },
  { value: 'sombra-dura', label: 'Sombra dura' },
  { value: 'flutuante', label: 'Flutuante' },
  { value: 'vidro', label: 'Vidro', pro: true },
  { value: 'degrade', label: 'Degradê', pro: true },
];

const HOVERS: { value: ButtonHover; label: string }[] = [
  { value: 'elevar', label: 'Elevar' },
  { value: 'encher', label: 'Encher' },
  { value: 'brilho', label: 'Brilho' },
  { value: 'pressionar', label: 'Clicar' },
];

const FOTOS: VisualOption<AvatarShape>[] = [
  { value: 'circulo', label: 'Círculo' },
  { value: 'quadrado', label: 'Quadrada' },
  { value: 'arco', label: 'Arco' },
  { value: 'folha', label: 'Folha' },
  { value: 'nenhuma', label: 'Sem foto' },
];

const STEM_STYLES: { value: StemStyle; label: string }[] = [
  { value: 'broto', label: 'Broto' },
  { value: 'trepadeira', label: 'Trepadeira' },
  { value: 'bambu', label: 'Bambu' },
  { value: 'orvalho', label: 'Orvalho' },
];

export interface AppearanceSectionProps {
  value: PageTheme;
  /** Nome do negócio: é ele que aparece nas amostras de letra. */
  nome: string;
  onChange: (patch: Partial<PageTheme>) => void;
  onApplyCurated: (curado: TemaCurado) => void;
  status: SaveStatus;
  onRetry: () => void;
  /** O visual da tela usa o Pro, e a página no ar segue com o anterior. */
  soNaPrevia?: boolean;
  onVoltar?: () => void;
  /** Parte tocada na prévia. */
  foco?: { alvo?: string; vez: number };
}

/** Aba Visual: uma parte da página por vez, sempre com amostras das cores e letras dela. */
export function AppearanceSection(props: AppearanceSectionProps) {
  const { value, nome, onChange, onApplyCurated, status, onRetry, foco, soNaPrevia, onVoltar } = props;
  const gratis = usePlano() === 'GRATIS';
  const conta = useContaAberta();
  const [parte, setParte] = useState<Parte>('prontas');
  useEffect(() => {
    const alvo = PARTES.find((p) => p.id === foco?.alvo);
    if (alvo) setParte(alvo.id);
  }, [foco]);
  const abas = useRef<HTMLDivElement>(null);
  const id = useId();

  const detalhes = value.details ?? {};
  const setDetalhe = (patch: Partial<PageDetails>) => onChange({ details: { ...detalhes, ...patch } });

  function teclaNasAbas(e: KeyboardEvent) {
    const passo = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const i = (PARTES.findIndex((p) => p.id === parte) + passo + PARTES.length) % PARTES.length;
    setParte(PARTES[i].id);
    abas.current?.querySelectorAll<HTMLElement>('[role="tab"]')[i]?.focus();
  }

  const buttonStyle = value.buttonStyle ?? 'cartao';
  const ratio = contrastRatio(value.accentColor, baseBackgroundColor(value));
  // Nos estilos Cheio e Degradê o acento vira o fundo do botão com texto
  // calculado legível; nos demais, ele pinta detalhes direto sobre o fundo.
  const acentoSobreFundo = buttonStyle !== 'cheio' && buttonStyle !== 'degrade';
  const lowContrast = acentoSobreFundo && !meetsAA(ratio);

  function setButtonStyle(estilo: ButtonStyle) {
    // O efeito de clicar é intrínseco à sombra dura: é ela que o clique comprime.
    onChange(estilo === 'sombra-dura' ? { buttonStyle: estilo, buttonHover: 'pressionar' } : { buttonStyle: estilo });
  }

  const botao = (patch: Partial<PageTheme>) => (
    <Amostra theme={{ ...value, ...patch }} tipo="botao">
      <span className="link-card">
        <span className="link-card__title">Cardápio</span>
      </span>
    </Amostra>
  );

  return (
    <div className="adm-card adm-panel fachada-editor">
      <div className="section-header">
        <div>
          <h2 className="adm-section-title">Visual</h2>
          <p className="adm-section-help">Comece por um modelo pronto e mude o que quiser.</p>
        </div>
        <SaveIndicator status={status} onRetry={onRetry} />
      </div>

      {gratis && usesProLook(value) ? (
        <p className={`aviso-plano${soNaPrevia ? ' aviso-plano--preso' : ''}`}>
          {soNaPrevia ? (
            <>
              <span>Você está só experimentando: sua página continua com o visual de antes. Este precisa do Pro.</span>
              <button type="button" onClick={onVoltar}>Voltar ao meu visual</button>
              <Link to={conta ? `/admin/contas/${conta.id}#plano` : '/painel/plano?assinar=PRO&ciclo=MENSAL'}>{conta ? 'Ceder plano' : 'Ver o Pro'}</Link>
            </>
          ) : conta ? (
            <>
              <span>Este visual usa recursos do Pro. Ele só aparece na página se a conta tiver o plano.</span>
              <Link to={`/admin/contas/${conta.id}#plano`}>Ceder plano</Link>
            </>
          ) : (
            <>
              <span>Este visual usa recursos do Pro. Monte à vontade: ele aparece na sua página quando você assinar.</span>
              <Link to="/painel/plano?assinar=PRO&ciclo=MENSAL">Ver o Pro</Link>
            </>
          )}
        </p>
      ) : null}

      <div className="fachada-editor__abas" role="tablist" aria-label="Partes do visual" ref={abas} onKeyDown={teclaNasAbas}>
        {PARTES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`${id}-${p.id}`}
            aria-selected={parte === p.id}
            aria-controls={`${id}-painel`}
            tabIndex={parte === p.id ? 0 : -1}
            onClick={() => setParte(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${id}-painel`} aria-labelledby={`${id}-${parte}`}>
        {parte === 'prontas' ? <ThemeGallery value={value} onApplyCurated={onApplyCurated} /> : null}

        {parte === 'cores' ? (
          <>
            <PalettePicker value={value} onChange={onChange} />
            <h3 className="adm-label fachada-editor__titulo">Cor por cor</h3>
            <div className="cor-grade">
              <ColorField
                label="Cor principal"
                help="Destaques, foto sem imagem e detalhes."
                value={value.accentColor}
                fallback="#2340e0"
                onChange={(accentColor) => onChange({ accentColor })}
              />
              <ColorField
                label="Segunda cor"
                help="Aparece no botão em degradê."
                value={value.accentColor2}
                fallback={value.accentColor}
                onChange={(accentColor2) => onChange({ accentColor2 })}
                onClear={() => onChange({ accentColor2: undefined })}
              />
              <ColorField
                label="Nome do negócio"
                value={detalhes.nameColor}
                fallback={value.textColor ?? '#141a3a'}
                onChange={(nameColor) => setDetalhe({ nameColor })}
                onClear={() => setDetalhe({ nameColor: undefined })}
              />
              <ColorField
                label="Textos da página"
                value={value.textColor}
                fallback="#141a3a"
                onChange={(textColor) => onChange({ textColor })}
                onClear={() => onChange({ textColor: undefined })}
              />
              <ColorField
                label="Botões"
                help="Cartão, Sombra dura e Flutuante."
                value={value.cardColor}
                fallback="#ffffff"
                onChange={(cardColor) => onChange({ cardColor })}
                onClear={() => onChange({ cardColor: undefined })}
              />
              <ColorField
                label="Texto dos botões"
                value={value.cardTextColor}
                fallback="#141a3a"
                onChange={(cardTextColor) => onChange({ cardTextColor })}
                onClear={() => onChange({ cardTextColor: undefined })}
              />
            </div>
            {lowContrast ? (
              <p className="contrast-warning">A cor principal pode ficar difícil de ver sobre este fundo.</p>
            ) : null}
            <p className="adm-help">Se um texto ficar ilegível, ajustamos o tom na página.</p>
          </>
        ) : null}

        {parte === 'letras' ? (
          <>
            <VisualPicker
              label="Letra"
              min={150}
              options={LETRAS}
              selected={value.fontPair}
              onSelect={(fontPair) => onChange({ fontPair })}
              amostra={(fontPair) => (
                <Amostra theme={{ ...value, fontPair, details: { nameCase: detalhes.nameCase, nameColor: detalhes.nameColor } }} tipo="letra">
                  <span className="profile-header__name">{nome || 'Seu negócio'}</span>
                  <small>Aberto até as 18h</small>
                </Amostra>
              )}
            />
            <ChipGroup
              label="Tamanho do nome"
              options={[
                { value: 'pequeno', label: 'Pequeno' },
                { value: 'medio', label: 'Médio' },
                { value: 'grande', label: 'Grande' },
                { value: 'enorme', label: 'Enorme' },
              ]}
              selected={detalhes.nameSize ?? 'medio'}
              onSelect={(nameSize) => setDetalhe({ nameSize })}
            />
            <label className="adm-toggle">
              <input
                type="checkbox"
                checked={detalhes.nameCase === 'maiusculas'}
                onChange={(e) => setDetalhe({ nameCase: e.target.checked ? 'maiusculas' : 'normal' })}
              />
              <span>Nome em letras maiúsculas</span>
            </label>
          </>
        ) : null}

        {parte === 'banner' ? <CoverControls value={value} onChange={onChange} /> : null}

        {parte === 'fundo' ? <BackgroundControls value={value} onChange={onChange} /> : null}

        {parte === 'botoes' ? (
          <>
            <VisualPicker
              label="Estilo"
              min={150}
              options={BUTTON_STYLES}
              selected={buttonStyle}
              onSelect={setButtonStyle}
              amostra={(s) => botao({ buttonStyle: s })}
            />
            <VisualPicker
              label="Forma"
              min={150}
              options={SHAPES}
              selected={value.buttonShape}
              onSelect={(buttonShape) => onChange({ buttonShape })}
              amostra={(s) => botao({ buttonShape: s })}
            />
            <ChipGroup
              label="Tamanho"
              options={[
                { value: 'compacto', label: 'Compacto' },
                { value: 'medio', label: 'Médio' },
                { value: 'confortavel', label: 'Confortável' },
              ]}
              selected={value.buttonSize ?? 'medio'}
              onSelect={(buttonSize) => onChange({ buttonSize })}
            />
            <ChipGroup
              label="Texto"
              options={[
                { value: 'esquerda', label: 'À esquerda' },
                { value: 'centro', label: 'No centro' },
              ]}
              selected={detalhes.buttonText ?? 'esquerda'}
              onSelect={(buttonText) => setDetalhe({ buttonText })}
            />
            <ChipGroup
              label="Espaço entre os botões"
              options={[
                { value: 'junto', label: 'Juntos' },
                { value: 'medio', label: 'Médio' },
                { value: 'solto', label: 'Soltos' },
              ]}
              selected={detalhes.spacing ?? 'medio'}
              onSelect={(spacing) => setDetalhe({ spacing })}
            />
            {buttonStyle === 'sombra-dura' ? (
              <p className="adm-help">Na sombra dura, o toque aperta o botão contra a sombra.</p>
            ) : (
              <ChipGroup
                label="Efeito ao tocar"
                options={HOVERS}
                selected={value.buttonHover ?? 'elevar'}
                onSelect={(buttonHover) => onChange({ buttonHover })}
              />
            )}
            <label className="adm-toggle">
              <input
                type="checkbox"
                checked={detalhes.buttonArrow !== false}
                onChange={(e) => setDetalhe({ buttonArrow: e.target.checked })}
              />
              <span>Seta no fim do botão</span>
            </label>
          </>
        ) : null}

        {parte === 'perfil' ? (
          <>
            <VisualPicker
              label="Forma da foto"
              options={FOTOS}
              selected={value.avatarShape ?? 'circulo'}
              onSelect={(avatarShape) => onChange({ avatarShape })}
              amostra={(avatarShape) => (
                <Amostra theme={{ ...value, avatarShape, details: undefined }} tipo="foto">
                  {avatarShape === 'nenhuma' ? null : (
                    <span className="profile-header__avatar">{(nome || 'S').trim()[0]?.toUpperCase()}</span>
                  )}
                </Amostra>
              )}
            />
            {value.avatarShape === 'nenhuma' ? null : (
              <>
                <ChipGroup
                  label="Tamanho da foto"
                  options={[
                    { value: 'pequeno', label: 'Pequena' },
                    { value: 'medio', label: 'Média' },
                    { value: 'grande', label: 'Grande' },
                  ]}
                  selected={detalhes.avatarSize ?? 'medio'}
                  onSelect={(avatarSize) => setDetalhe({ avatarSize })}
                />
                <label className="adm-toggle fachada-editor__chave">
                  <input
                    type="checkbox"
                    checked={value.avatarFrame ?? false}
                    onChange={(e) => onChange({ avatarFrame: e.target.checked })}
                  />
                  <span>Moldura na cor principal</span>
                </label>
              </>
            )}
            <ChipGroup
              label="Alinhamento"
              options={[
                { value: 'centro', label: 'No centro' },
                { value: 'esquerda', label: 'À esquerda' },
              ]}
              selected={detalhes.align ?? 'centro'}
              onSelect={(align) => setDetalhe({ align })}
            />
          </>
        ) : null}

        {parte === 'detalhes' ? (
          <>
            <ChipGroup
              label="Ícones das redes sociais"
              options={[
                { value: 'contorno', label: 'Contorno' },
                { value: 'cheio', label: 'Cheios' },
                { value: 'simples', label: 'Simples' },
              ]}
              selected={detalhes.socialStyle ?? 'contorno'}
              onSelect={(socialStyle) => setDetalhe({ socialStyle })}
            />
            <ChipGroup
              label="Onde ficam as redes"
              options={[
                { value: 'fim', label: 'No fim da página' },
                { value: 'topo', label: 'Logo abaixo do nome' },
              ]}
              selected={detalhes.socialPosition ?? 'fim'}
              onSelect={(socialPosition) => setDetalhe({ socialPosition })}
            />
            <ChipGroup
              label="Entrada dos links"
              help="Quem prefere menos movimento no aparelho não vê a animação."
              options={[
                { value: 'subir', label: 'Subir' },
                { value: 'surgir', label: 'Surgir' },
                { value: 'deslizar', label: 'Deslizar' },
                { value: 'nenhuma', label: 'Sem animação' },
              ]}
              selected={detalhes.entrance ?? 'subir'}
              onSelect={(entrance) => setDetalhe({ entrance })}
            />
            <label className="adm-toggle fachada-editor__chave">
              <input type="checkbox" checked={value.livingTheme} onChange={(e) => onChange({ livingTheme: e.target.checked })} />
              <span>Tema Vivo: as cores mudam de leve com a hora do dia</span>
            </label>
            <label className="adm-toggle fachada-editor__chave">
              <input type="checkbox" checked={value.showStem} onChange={(e) => onChange({ showStem: e.target.checked })} />
              <span>Caule: uma linha que liga os links</span>
            </label>
            {value.showStem ? (
              <ChipGroup
                label="Estilo do Caule"
                options={STEM_STYLES}
                selected={value.stemStyle ?? 'broto'}
                onSelect={(stemStyle) => onChange({ stemStyle })}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
