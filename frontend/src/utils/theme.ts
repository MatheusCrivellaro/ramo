import type { CSSProperties } from 'react';
import type { PageBackground, PageCover, PageDetails, PageTheme } from '../types/page';
import {
  contrastRatio,
  ensureReadable,
  isHex,
  mixHex,
  readableTextColor,
  TINTA_CLARA,
  TINTA_ESCURA,
} from './contrast';
import { DEGRADES_PRONTOS } from '../data/degrades';
import {
  azulejoPattern,
  estampaCss,
  floresPattern,
  folhasPattern,
  ladrilhoPattern,
  papelPattern,
  raminhosPattern,
} from './svgPatterns';

/** Cor de fundo efetiva de cada preset (themes.css) — base dos cálculos de contraste. */
const PRESET_BASE: Record<PageTheme['preset'], string> = {
  vitrine: '#ffffff',
  lousa: '#20322d',
  bala: '#ffe1ea',
  mata: '#f1f4ec',
  noite: '#111c15',
  areia: '#f5f1e8',
  ipe: '#fbf0f4',
};

const DEGRADE_FALLBACK = ['#ffe9a7', '#e2557b'];

/** Cor efetiva do cartão elevado de cada preset (themes.css) — aproximação hex
    do color-mix do preset noite; usada para calcular o texto do cartão. */
const PRESET_ELEVATED: Record<PageTheme['preset'], string> = {
  vitrine: '#f3f4fd',
  lousa: '#2b413b',
  bala: '#ffffff',
  mata: '#ffffff',
  noite: '#1c2a21',
  areia: '#fffdf8',
  ipe: '#ffffff',
};

/** Só http/https vira estilo — qualquer outro esquema é ignorado. */
function urlSegura(url: string | null | undefined): string | null {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  return url.replace(/"/g, '%22');
}

function corValida(cor: string | null | undefined, fallback: string): string {
  return cor && isHex(cor) ? cor : fallback;
}

/** Só o que foge do padrão vira classe (styles/page-theme/detalhes.css). */
function classesDosDetalhes(d: PageDetails): string[] {
  const classes: string[] = [];
  if (d.nameSize && d.nameSize !== 'medio') classes.push(`nome-${d.nameSize}`);
  if (d.nameCase === 'maiusculas') classes.push('nome-maiusculas');
  if (d.align === 'esquerda') classes.push('alinha-esquerda');
  if (d.avatarSize && d.avatarSize !== 'medio') classes.push(`foto-${d.avatarSize}`);
  if (d.buttonText === 'centro') classes.push('botao-centro');
  if (d.buttonArrow === false) classes.push('botao-sem-seta');
  if (d.spacing && d.spacing !== 'medio') classes.push(`espaco-${d.spacing}`);
  if (d.socialStyle && d.socialStyle !== 'contorno') classes.push(`redes-${d.socialStyle}`);
  if (d.entrance && d.entrance !== 'subir') classes.push(`entrada-${d.entrance}`);
  return classes;
}

/** Monta as classes do motor de tema a partir das preferências do dono da página. */
export function themeClassName(theme: PageTheme): string {
  const classes = [
    'ramo-page',
    `theme-${theme.preset}`,
    `shape-${theme.buttonShape}`,
    `font-${theme.fontPair}`,
    `btn-${theme.buttonStyle ?? 'cartao'}`,
    `hover-${theme.buttonHover ?? 'elevar'}`,
    `size-${theme.buttonSize ?? 'medio'}`,
  ];
  const bg = theme.background;
  if (bg) {
    classes.push(`bg-${bg.type}`);
    if (bg.estilo && (bg.type === 'textura' || bg.type === 'botanico' || bg.type === 'animado')) {
      classes.push(`bg-estilo-${bg.estilo}`);
    }
  }
  if (theme.avatarShape && theme.avatarShape !== 'circulo') classes.push(`avatar-${theme.avatarShape}`);
  if (theme.avatarFrame) classes.push('avatar-moldura');
  const { cover } = theme;
  if (cover) {
    // Sem foto não há o que apoiar na borda do banner.
    const sobre = cover.type !== 'toldo' && cover.avatar !== 'abaixo' && theme.avatarShape !== 'nenhuma';
    classes.push(cover.type === 'toldo' ? 'ramo-page--com-toldo' : sobre ? 'ramo-page--com-capa' : 'ramo-page--com-banner');
  }
  if (theme.details) classes.push(...classesDosDetalhes(theme.details));
  return classes.join(' ');
}

/** Véu que aproxima o fundo da tinta oposta até o texto passar de 4,5 em todas as cores do degradê (teto de 0,6). */
function reforcar(texto: string, paradas: string[], vars: Record<string, string>): string[] {
  if (paradas.every((c) => contrastRatio(texto, c) >= 4.5)) return paradas;
  const escurece = texto === TINTA_CLARA;
  const veu = (alfa: number) => paradas.map((c) => mixHex(c, escurece ? '#0a0e0c' : '#ffffff', alfa));
  let alfa = 0.12;
  while (alfa < 0.6 && veu(alfa).some((c) => contrastRatio(texto, c) < 4.5)) alfa += 0.06;
  vars['--page-reforco'] = `rgba(${escurece ? '10, 14, 12' : '255, 255, 255'}, ${alfa.toFixed(2)})`;
  return veu(alfa);
}

/** `cores`: todas as que o texto atravessa, num degradê. */
function aplicarTexto(texto: string, base: string, vars: Record<string, string>, cores: string[] = [base]) {
  vars['--color-text'] = texto;
  // Texto secundário (bio, rótulos de grupo): opaco em vez de 62% transparente.
  // Sobre fundos vívidos/escolhidos a transparência afundava o contraste abaixo
  // do AA; aqui parte suave rumo ao fundo e recua até passar 4.5:1 contra a base.
  let muted = mixHex(texto, base, 0.42);
  for (let i = 0; i < 8 && cores.some((c) => contrastRatio(muted, c) < 4.5); i++) {
    muted = mixHex(muted, texto, 0.4);
  }
  vars['--color-text-muted'] = muted;
  vars['--color-border'] = `color-mix(in srgb, ${texto} 22%, transparent)`;
  vars['--color-focus-ring'] = texto;
}

/** Devolve a base sólida representativa e a cor de texto calculada (ou null p/ manter o preset). */
function aplicarFundo(
  bg: PageBackground,
  acento: string,
  vars: Record<string, string>,
): { base: string; texto: string | null; cores?: string[] } {
  switch (bg.type) {
    case 'solido': {
      const cor = corValida(bg.cor, '#f1f4ec');
      vars['--color-bg'] = cor;
      return { base: cor, texto: readableTextColor(cor) };
    }
    case 'degrade': {
      const preset = DEGRADES_PRONTOS.find((g) => g.id === bg.estilo) ?? DEGRADES_PRONTOS[0];
      vars['--page-bg-image'] = preset.css;
      vars['--color-bg'] = preset.base;
      const texto = preset.tinta === 'clara' ? TINTA_CLARA : TINTA_ESCURA;
      return { base: preset.base, texto, cores: reforcar(texto, preset.css.match(/#[0-9a-f]{6}/gi) ?? [], vars) };
    }
    case 'degrade-custom': {
      const cores = (bg.cores ?? []).filter(isHex).slice(0, 3);
      const paradas = cores.length >= 2 ? cores : DEGRADE_FALLBACK;
      const dir = bg.direcao ?? 180;
      vars['--page-bg-image'] =
        dir === 'radial'
          ? `radial-gradient(circle at 50% 20%, ${paradas.join(', ')})`
          : `linear-gradient(${dir}deg, ${paradas.join(', ')})`;
      vars['--color-bg'] = paradas[0];
      const media = paradas.reduce((acc, c) => mixHex(acc, c, 0.5));
      const texto = readableTextColor(media);
      return { base: media, texto, cores: reforcar(texto, paradas, vars) };
    }
    case 'textura': {
      const cor = corValida(bg.cor, '#f1f4ec');
      const tinta = readableTextColor(cor);
      vars['--color-bg'] = cor;
      vars['--page-tinta'] = tinta;
      if (bg.estilo === 'papel') vars['--page-bg-image'] = papelPattern();
      if (bg.estilo === 'azulejo') vars['--page-bg-image'] = azulejoPattern(tinta);
      if (bg.estilo === 'ladrilho') vars['--page-bg-image'] = ladrilhoPattern(tinta);
      if (bg.estilo === 'listras') vars['--page-listra'] = mixHex(cor, tinta, 0.08);
      return { base: cor, texto: tinta };
    }
    case 'botanico': {
      const cor = corValida(bg.cor, '#e4f0e8');
      const tinta = readableTextColor(cor);
      vars['--color-bg'] = cor;
      vars['--page-bg-image'] =
        bg.estilo === 'raminhos'
          ? raminhosPattern(tinta, acento)
          : bg.estilo === 'flores'
            ? floresPattern(acento)
            : folhasPattern(tinta);
      return { base: cor, texto: tinta };
    }
    case 'animado': {
      if (bg.estilo === 'respira') {
        const cores = (bg.cores ?? []).filter(isHex).slice(0, 3);
        const paradas = cores.length >= 2 ? cores : DEGRADE_FALLBACK;
        vars['--page-bg-image'] = `linear-gradient(130deg, ${paradas.join(', ')})`;
        vars['--color-bg'] = paradas[0];
        const media = paradas.reduce((acc, c) => mixHex(acc, c, 0.5));
        return { base: media, texto: readableTextColor(media) };
      }
      // aurora
      const cor = corValida(bg.cor, '#101c2e');
      vars['--color-bg'] = cor;
      return { base: cor, texto: readableTextColor(cor) };
    }
    case 'imagem': {
      const cor = corValida(bg.cor, '#1a1a1a');
      vars['--color-bg'] = cor;
      const url = urlSegura(bg.imagemUrl);
      if (url) {
        vars['--page-bg-media'] = `url("${url}")`;
        // Véu forte por padrão (50%) e piso alto (45%): a imagem é do dono e não
        // dá para medir o brilho dela em tempo de tema, então garantimos a
        // legibilidade do texto claro escurecendo bastante. Fotos quase brancas
        // no piso ainda são um limite conhecido (ver docs/personalizacao-pagina.md).
        const veu = Math.min(Math.max(bg.veu ?? 50, 45), 70);
        vars['--page-veu'] = String(veu / 100);
      }
      // Com véu escuro forte, o texto é sempre claro.
      return { base: '#1a1a1a', texto: TINTA_CLARA };
    }
  }
}

/** Escurece uma cor até o texto branco passar AA sobre ela (botão degradê). */
function ajustarParaTextoBranco(cor: string): string {
  let c = cor;
  for (let i = 0; i < 10 && contrastRatio('#ffffff', c) < 4.5; i++) {
    c = mixHex(c, '#000000', 0.12);
  }
  return c;
}

function aplicarCapa(cover: PageCover, acento: string, vars: Record<string, string>) {
  if (cover.type === 'toldo') {
    const cores = (cover.cores ?? []).filter(isHex);
    vars['--toldo-a'] = cores[0] ?? acento;
    vars['--toldo-b'] = cores[1] ?? '#ffffff';
  } else if (cover.type === 'imagem') {
    const url = urlSegura(cover.imagemUrl);
    if (url) vars['--cover-media'] = `url("${url}")`;
    vars['--cover-cor'] = corValida(cover.cor, acento);
    vars['--cover-veu'] = String(Math.min(Math.max(cover.veu ?? 25, 0), 70) / 100);
  } else if (cover.type === 'estampa') {
    const cores = (cover.cores ?? []).filter(isHex);
    const fundo = cores[0] ?? acento;
    vars['--cover-cor'] = estampaCss(cover.estilo ?? 'listras', fundo, cores[1] ?? mixHex(fundo, '#ffffff', 0.35));
  } else if (cover.type === 'degrade') {
    const cores = (cover.cores ?? []).filter(isHex);
    const [c0, c1] =
      cores.length >= 2 ? [cores[0], cores[1]] : [acento, mixHex(acento, '#ffffff', 0.35)];
    vars['--cover-cor'] = `linear-gradient(135deg, ${c0}, ${c1})`;
  } else {
    vars['--cover-cor'] = corValida(cover.cor, acento);
    vars['--cover-tinta'] = readableTextColor(vars['--cover-cor']);
  }
}

/** Estilo inline com todas as custom properties livres do tema do dono. */
export function themeStyle(theme: PageTheme): CSSProperties {
  const vars: Record<string, string> = {};
  const acento = corValida(theme.accentColor, '#2340e0');
  if (theme.accentColor) {
    vars['--color-accent'] = acento;
    // O contraste do preset foi afinado para o acento do preset — um acento
    // livre precisa do seu próprio texto legível (ex.: botão Cheio claro
    // ficaria com texto branco do preset).
    vars['--color-accent-contrast'] = ensureReadable(readableTextColor(acento), acento);
  }
  const acento2 = corValida(theme.accentColor2, mixHex(acento, '#ffffff', 0.3));
  vars['--color-accent-2'] = acento2;

  let basePagina = PRESET_BASE[theme.preset] ?? PRESET_BASE.vitrine;
  let textoPagina: string | null = null;
  let cores: string[] | undefined;

  if (theme.background) {
    const r = aplicarFundo(theme.background, acento, vars);
    basePagina = r.base;
    textoPagina = r.texto;
    cores = r.cores;
  }
  if (theme.textColor && isHex(theme.textColor)) {
    textoPagina = ensureReadable(theme.textColor, basePagina);
  }
  if (textoPagina) aplicarTexto(textoPagina, basePagina, vars, cores);

  // Cartão de link: cor livre + texto sempre legível sobre ela.
  if (theme.cardColor && isHex(theme.cardColor)) {
    vars['--color-bg-elevated'] = theme.cardColor;
    vars['--card-text'] =
      theme.cardTextColor && isHex(theme.cardTextColor)
        ? ensureReadable(theme.cardTextColor, theme.cardColor)
        : readableTextColor(theme.cardColor);
  } else if (theme.cardTextColor && isHex(theme.cardTextColor)) {
    // Cartão do preset é claro (#fff / próximo) — corrige contra branco.
    vars['--card-text'] = ensureReadable(theme.cardTextColor, '#ffffff');
  } else if (theme.background) {
    // Fundo escolhido pelo dono pode inverter a tinta da página (ex.: imagem
    // escura → texto claro), mas o cartão continua o do preset (claro). Sem
    // cor de cartão escolhida, o texto do cartão precisa ser legível sobre o
    // cartão do preset — não herdar a tinta da página.
    vars['--card-text'] = readableTextColor(PRESET_ELEVATED[theme.preset] ?? '#ffffff');
  }

  // Botão vidro: tinta legível do fundo por trás do blur.
  if (theme.buttonStyle === 'vidro') {
    vars['--btn-vidro-text'] =
      theme.background?.type === 'imagem' ? TINTA_CLARA : readableTextColor(basePagina);
  }

  // Botão degradê: as duas paradas precisam segurar texto branco.
  if (theme.buttonStyle === 'degrade') {
    vars['--btn-grad-0'] = ajustarParaTextoBranco(acento);
    vars['--btn-grad-1'] = ajustarParaTextoBranco(acento2);
  }

  if (theme.cover) aplicarCapa(theme.cover, acento, vars);

  if (theme.details?.nameColor && isHex(theme.details.nameColor)) {
    vars['--nome-cor'] = ensureReadable(theme.details.nameColor, basePagina);
  }

  return vars as CSSProperties;
}
