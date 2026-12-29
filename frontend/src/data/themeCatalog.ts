import { DEGRADES_PRONTOS } from './degrades';
import type { GradientePronto } from './degrades';
import type { CoverEstampa, FontPair, PageTheme } from '../types/page';
import { luminance } from '../utils/contrast';

/*
 * Catálogo de personalização da página pública — fonte única dos ids e valores
 * que o painel (futuro) e o backend (futuro) vão validar/exibir.
 * Ver docs/personalizacao-pagina.md.
 */

export { DEGRADES_PRONTOS };
export type { GradientePronto };

/** 24 sugestões de cor sólida (o dono também pode escolher qualquer cor livre). */
export const SUGESTOES_SOLIDOS: string[] = [
  // claros
  '#ffffff', '#f1f4ec', '#f5f1e8', '#fbf0f4', '#ffe9ec', '#fdf3d8', '#e4f0e8', '#dceef7', '#ece5f9', '#fde8d7',
  // vivos
  '#e63946', '#f4a261', '#f3c862', '#2a9d8f', '#2bb673', '#457b9d', '#7b2cbf', '#d8517e',
  // escuros
  '#1f3327', '#111c15', '#0f1b33', '#2d1420', '#1a1a2e', '#101010',
];

export const TEXTURAS = ['pontinhos', 'grade', 'listras', 'ondas', 'papel', 'azulejo', 'ladrilho', 'xadrez'] as const;
export const BOTANICOS = ['folhas', 'raminhos', 'flores'] as const;
export const ANIMADOS = ['aurora', 'respira'] as const;
export const DIRECOES_DEGRADE = [0, 45, 90, 135, 180, 225, 270, 315, 'radial'] as const;

export interface TemaCurado {
  id: string;
  nome: string;
  theme: Partial<PageTheme>;
}

/** Combos completos: a porta de entrada da personalização. O toldo não entra em nenhuma: quem quiser liga no banner. */
export const TEMAS_CURADOS: TemaCurado[] = [
  {
    id: 'esquina',
    nome: 'Esquina',
    theme: {
      namedTheme: 'esquina',
      preset: 'vitrine',
      accentColor: '#2340e0',
      fontPair: 'popular',
      cover: { type: 'cor', cor: '#ff5a3c', forma: 'curva' },
    },
  },
  {
    id: 'feira',
    nome: 'Feira livre',
    theme: {
      namedTheme: 'feira',
      preset: 'vitrine',
      accentColor: '#1f6b4a',
      fontPair: 'popular',
      background: { type: 'textura', estilo: 'xadrez', cor: '#f1f8e6' },
      cardColor: '#ffffff',
      cover: { type: 'estampa', estilo: 'xadrez', cores: ['#1f6b4a', '#2f8a61'], altura: 'baixa' },
    },
  },
  {
    id: 'barbeiro',
    nome: 'Barbeiro',
    theme: {
      namedTheme: 'barbeiro',
      preset: 'lousa',
      accentColor: '#ffc933',
      fontPair: 'impacto',
      buttonShape: 'reto',
      avatarShape: 'quadrado',
      cover: { type: 'estampa', estilo: 'listras', cores: ['#d8352a', '#f6f3e8'], altura: 'baixa' },
    },
  },
  {
    id: 'salao',
    nome: 'Salão',
    theme: {
      namedTheme: 'salao',
      preset: 'bala',
      accentColor: '#c2185b',
      fontPair: 'amigavel',
      buttonShape: 'pilula',
      cover: { type: 'degrade', cores: ['#c2185b', '#ff8fb3'], forma: 'onda' },
    },
  },
  {
    id: 'confeitaria',
    nome: 'Confeitaria',
    theme: {
      namedTheme: 'confeitaria',
      preset: 'vitrine',
      accentColor: '#b3261e',
      textColor: '#4a2114',
      fontPair: 'popular',
      background: { type: 'textura', estilo: 'xadrez', cor: '#fff4e0' },
      cardColor: '#ffffff',
      cardTextColor: '#4a2114',
      cover: { type: 'estampa', estilo: 'confete', cores: ['#b3261e', '#ffe3b8'], forma: 'curva' },
    },
  },
  {
    id: 'azulejaria',
    nome: 'Azulejaria',
    theme: {
      namedTheme: 'azulejaria',
      preset: 'vitrine',
      accentColor: '#1d4ed8',
      fontPair: 'classico',
      background: { type: 'textura', estilo: 'azulejo', cor: '#eaf1ff' },
      cardColor: '#ffffff',
      cover: { type: 'estampa', estilo: 'azulejo', cores: ['#1d4ed8', '#dbe6ff'] },
    },
  },
  {
    id: 'academia',
    nome: 'Academia',
    theme: {
      namedTheme: 'academia',
      preset: 'vitrine',
      accentColor: '#141a3a',
      fontPair: 'moderno',
      buttonStyle: 'sombra-dura',
      buttonShape: 'reto',
      background: { type: 'solido', cor: '#ffc933' },
      cardColor: '#ffffff',
      cover: { type: 'cor', cor: '#141a3a', forma: 'diagonal' },
    },
  },
  {
    id: 'forro',
    nome: 'Noite de forró',
    theme: {
      namedTheme: 'forro',
      preset: 'noite',
      accentColor: '#ff7a5c',
      textColor: '#fff3e4',
      fontPair: 'editorial',
      background: { type: 'solido', cor: '#1b1440' },
      cardColor: '#2b2160',
      cardTextColor: '#fff3e4',
      cover: { type: 'degrade', cores: ['#ff5a3c', '#ffc933'], forma: 'cartao' },
    },
  },
  {
    id: 'atelie',
    nome: 'Ateliê',
    theme: {
      namedTheme: 'atelie',
      preset: 'areia',
      accentColor: '#8a4b2a',
      fontPair: 'manuscrito',
      buttonStyle: 'contorno',
      buttonShape: 'pilula',
      avatarShape: 'arco',
      background: { type: 'solido', cor: '#f7efe4' },
      details: { nameSize: 'grande', buttonText: 'centro', buttonArrow: false },
    },
  },
  {
    id: 'diner',
    nome: 'Lanchonete',
    theme: {
      namedTheme: 'diner',
      preset: 'vitrine',
      accentColor: '#c8102e',
      fontPair: 'letreiro',
      buttonStyle: 'cheio',
      background: { type: 'solido', cor: '#fff6e5' },
      cardColor: '#ffffff',
      cover: { type: 'estampa', estilo: 'xadrez', cores: ['#c8102e', '#ffffff'], altura: 'baixa' },
      details: { nameSize: 'grande', buttonText: 'centro' },
    },
  },
  {
    id: 'galeria',
    nome: 'Galeria',
    theme: {
      namedTheme: 'galeria',
      preset: 'vitrine',
      accentColor: '#111111',
      textColor: '#111111',
      fontPair: 'autoral',
      buttonStyle: 'contorno',
      buttonShape: 'reto',
      avatarShape: 'nenhuma',
      details: { nameSize: 'enorme', align: 'esquerda', socialStyle: 'simples' },
    },
  },
  {
    id: 'estudio',
    nome: 'Estúdio',
    theme: {
      namedTheme: 'estudio',
      preset: 'noite',
      accentColor: '#c6f24e',
      fontPair: 'geometrico',
      buttonShape: 'arredondado',
      background: { type: 'solido', cor: '#14161c' },
      cardColor: '#23262f',
      cardTextColor: '#f4f6f1',
      cover: { type: 'cor', cor: '#c6f24e', forma: 'cartao', altura: 'baixa' },
      details: { align: 'esquerda', socialStyle: 'cheio' },
    },
  },
  {
    id: 'jardim',
    nome: 'Jardim',
    theme: {
      namedTheme: 'jardim',
      preset: 'mata',
      accentColor: '#d8517e',
      buttonShape: 'arredondado',
      fontPair: 'organico',
      buttonStyle: 'cartao',
      buttonHover: 'elevar',
    },
  },
  {
    id: 'serrado',
    nome: 'Cerrado',
    theme: {
      namedTheme: 'serrado',
      background: { type: 'degrade', estilo: 'cerrado' },
      buttonStyle: 'sombra-dura',
      buttonShape: 'reto',
      buttonHover: 'pressionar',
      fontPair: 'impacto',
      accentColor: '#1f3327',
      cardColor: '#fdfbf3',
    },
  },
  {
    id: 'fim-de-tarde',
    nome: 'Fim de tarde',
    theme: {
      namedTheme: 'fim-de-tarde',
      background: { type: 'degrade', estilo: 'ipe-ao-sol' },
      buttonStyle: 'vidro',
      buttonShape: 'pilula',
      buttonHover: 'elevar',
      fontPair: 'moderno',
      accentColor: '#e2557b',
    },
  },
  {
    id: 'neon-tropical',
    nome: 'Neon Tropical',
    theme: {
      namedTheme: 'neon-tropical',
      background: { type: 'solido', cor: '#101010' },
      buttonStyle: 'degrade',
      buttonShape: 'pilula',
      buttonHover: 'brilho',
      fontPair: 'moderno',
      accentColor: '#2bb673',
      accentColor2: '#d8517e',
    },
  },
  {
    id: 'papelaria',
    nome: 'Papelaria',
    theme: {
      namedTheme: 'papelaria',
      background: { type: 'textura', estilo: 'papel', cor: '#f3f0e1' },
      buttonStyle: 'sombra-dura',
      buttonShape: 'folha',
      buttonHover: 'pressionar',
      fontPair: 'organico',
      accentColor: '#d8517e',
      cardColor: '#ffffff',
    },
  },
  {
    id: 'madrugada',
    nome: 'Madrugada',
    theme: {
      namedTheme: 'madrugada',
      background: { type: 'degrade', estilo: 'madrugada' },
      buttonStyle: 'vidro',
      buttonShape: 'arredondado',
      buttonHover: 'elevar',
      fontPair: 'editorial',
      accentColor: '#c9b8f0',
    },
  },
  {
    id: 'picnic',
    nome: 'Picnic',
    theme: {
      namedTheme: 'picnic',
      background: { type: 'textura', estilo: 'listras', cor: '#fdf3d8' },
      buttonStyle: 'flutuante',
      buttonShape: 'arredondado',
      buttonHover: 'elevar',
      fontPair: 'amigavel',
      accentColor: '#e8734a',
    },
  },
  {
    id: 'orquidea',
    nome: 'Orquídea',
    theme: {
      namedTheme: 'orquidea',
      background: { type: 'degrade', estilo: 'orquidea' },
      buttonStyle: 'contorno',
      buttonShape: 'pilula',
      buttonHover: 'encher',
      fontPair: 'elegante',
      accentColor: '#ffd9e8',
    },
  },
  {
    id: 'caderno',
    nome: 'Caderno',
    theme: {
      namedTheme: 'caderno',
      background: { type: 'textura', estilo: 'grade', cor: '#eef4fb' },
      buttonStyle: 'contorno',
      buttonShape: 'reto',
      buttonHover: 'encher',
      fontPair: 'tecnico',
      accentColor: '#0f1b33',
    },
  },
  {
    id: 'mata-alta',
    nome: 'Mata Alta',
    theme: {
      namedTheme: 'mata-alta',
      background: { type: 'botanico', estilo: 'raminhos', cor: '#1f3327' },
      buttonStyle: 'cheio',
      buttonShape: 'folha',
      buttonHover: 'brilho',
      fontPair: 'organico',
      accentColor: '#d8517e',
    },
  },
];

/**
 * Aplica um tema curado sobre o tema atual: zera os campos opcionais (para o
 * combo valer por inteiro) e preserva o que é do dono (stem, tema vivo).
 */
export function aplicarTemaCurado(base: PageTheme, curado: TemaCurado): PageTheme {
  return {
    preset: 'vitrine',
    accentColor: base.accentColor,
    buttonShape: 'arredondado',
    fontPair: 'organico',
    showStem: base.showStem,
    livingTheme: base.livingTheme,
    buttonStyle: 'cartao',
    buttonHover: 'elevar',
    buttonSize: 'medio',
    avatarShape: 'circulo',
    avatarFrame: false,
    ...curado.theme,
  };
}

export const ESTAMPAS: { value: CoverEstampa; label: string }[] = [
  { value: 'listras', label: 'Listras' },
  { value: 'xadrez', label: 'Xadrez' },
  { value: 'bolinhas', label: 'Bolinhas' },
  { value: 'ondas', label: 'Ondas' },
  { value: 'confete', label: 'Confete' },
  { value: 'azulejo', label: 'Azulejo' },
];

/** Letras das páginas, das mais lidas às mais decorativas. */
export const LETRAS: { value: FontPair; label: string }[] = [
  { value: 'popular', label: 'Popular' },
  { value: 'limpo', label: 'Limpa' },
  { value: 'geometrico', label: 'Geométrica' },
  { value: 'moderno', label: 'Moderna' },
  { value: 'organico', label: 'Orgânica' },
  { value: 'amigavel', label: 'Amigável' },
  { value: 'autoral', label: 'Autoral' },
  { value: 'impacto', label: 'Impacto' },
  { value: 'cartaz', label: 'Cartaz' },
  { value: 'retro', label: 'Retrô' },
  { value: 'tecnico', label: 'Técnica' },
  { value: 'classico', label: 'Clássica' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'revista', label: 'Revista' },
  { value: 'elegante', label: 'Elegante' },
  { value: 'vintage', label: 'Vintage' },
  { value: 'letreiro', label: 'Letreiro' },
  { value: 'manuscrito', label: 'Manuscrita' },
  { value: 'delicado', label: 'Delicada' },
];

export interface Paleta {
  id: string;
  nome: string;
  fundo: string;
  texto: string;
  principal: string;
  segunda: string;
  botao: string;
  textoBotao: string;
}

function paleta(id: string, nome: string, fundo: string, texto: string, principal: string, segunda: string, botao: string, textoBotao = texto): Paleta {
  return { id, nome, fundo, texto, principal, segunda, botao, textoBotao };
}

/** Conjuntos de cores que já combinam e passam no contraste (ver themeCatalog.test.ts). */
export const PALETAS: Paleta[] = [
  paleta('papel', 'Papel', '#ffffff', '#141a3a', '#2340e0', '#ffc933', '#f3f4fd'),
  paleta('cafe', 'Café', '#f6ede1', '#3b2417', '#8a4b2a', '#d99a5b', '#ffffff'),
  paleta('hortela', 'Hortelã', '#e6f5ee', '#12382b', '#12704f', '#8fd6b4', '#ffffff'),
  paleta('ceu', 'Céu', '#e6f1fd', '#10294a', '#1c5fb8', '#8ec5ff', '#ffffff'),
  paleta('lavanda', 'Lavanda', '#efe9fb', '#2d1b52', '#6a3fc0', '#c7b0f5', '#ffffff'),
  paleta('rosa', 'Rosa', '#fde8ee', '#4a1231', '#b8175a', '#ff9dbd', '#ffffff'),
  paleta('pessego', 'Pêssego', '#ffeadd', '#4a2114', '#b84318', '#ffb38a', '#ffffff'),
  paleta('girassol', 'Girassol', '#ffc933', '#2a2005', '#2a2005', '#ffffff', '#fff8e1'),
  paleta('tomate', 'Tomate', '#d8352a', '#ffffff', '#ffffff', '#ffd2a8', '#ffffff', '#5a120d'),
  paleta('oceano', 'Oceano', '#0f2f4a', '#eaf4fc', '#6fd0ff', '#2a7fb0', '#1b4466'),
  paleta('floresta', 'Floresta', '#16352a', '#eef6ee', '#a8d86e', '#3d7a5c', '#21493a'),
  paleta('uva', 'Uva', '#2a1440', '#f6ecff', '#e59bff', '#7b3fb0', '#3f2260'),
  paleta('noite', 'Noite', '#14161c', '#f1f3f7', '#c6f24e', '#5b7cfa', '#23262f'),
  paleta('vinho', 'Vinho', '#3a0f1c', '#fdeee9', '#ffb59b', '#8c2f39', '#551a2b'),
];

/**
 * Troca só as cores: textura, forma, letras e tipo de banner continuam os do
 * dono. Fundo de foto ou degradê dá lugar à cor da paleta.
 */
export function aplicarPaleta(theme: PageTheme, p: Paleta): Partial<PageTheme> {
  const { background: bg, cover, details } = theme;
  const estampado = bg?.type === 'textura' || bg?.type === 'botanico';
  return {
    preset: luminance(p.fundo) < 0.18 ? 'noite' : 'vitrine',
    background: estampado ? { ...bg, cor: p.fundo } : { type: 'solido', cor: p.fundo },
    accentColor: p.principal,
    accentColor2: p.segunda,
    textColor: p.texto,
    cardColor: p.botao,
    cardTextColor: p.textoBotao,
    cover: cover && { ...cover, cor: p.principal, cores: cover.cores ? [p.principal, p.segunda] : cover.cores },
    details: details && { ...details, nameColor: undefined },
  };
}

/** A paleta em uso, se nenhuma cor foi mexida depois. */
export function paletaAtual(t: PageTheme): Paleta | undefined {
  return PALETAS.find(
    (p) =>
      t.background?.cor === p.fundo &&
      t.accentColor === p.principal &&
      t.textColor === p.texto &&
      t.cardColor === p.botao &&
      t.cardTextColor === p.textoBotao,
  );
}
