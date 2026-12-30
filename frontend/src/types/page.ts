// Tipos derivados de docs/api-contrato.md — GET /api/v1/public/pages/{slug}

export type ThemePreset = 'vitrine' | 'lousa' | 'bala' | 'mata' | 'noite' | 'areia' | 'ipe';
export type ButtonShape = 'arredondado' | 'folha' | 'reto' | 'pilula';
export type FontPair =
  | 'popular'
  | 'organico'
  | 'classico'
  | 'moderno'
  | 'editorial'
  | 'amigavel'
  | 'impacto'
  | 'tecnico'
  | 'elegante'
  | 'manuscrito'
  | 'delicado'
  | 'letreiro'
  | 'cartaz'
  | 'revista'
  | 'geometrico'
  | 'vintage'
  | 'retro'
  | 'autoral'
  | 'limpo';
export type ButtonStyle =
  | 'cartao'
  | 'cheio'
  | 'contorno'
  | 'sombra-dura'
  | 'vidro'
  | 'flutuante'
  | 'degrade';
export type ButtonHover = 'elevar' | 'encher' | 'brilho' | 'pressionar';
export type ButtonSize = 'compacto' | 'medio' | 'confortavel';
export type AvatarShape = 'circulo' | 'quadrado' | 'folha' | 'arco' | 'nenhuma';
export type StemStyle = 'broto' | 'trepadeira' | 'bambu' | 'orvalho';
export type LinkAppearance = 'padrao' | 'miniatura' | 'post' | 'destaque';
export type GroupLayout = 'lista' | 'grade-2' | 'grade-3';
export type LinkKind = 'link' | 'texto' | 'produto';

export type BackgroundKind =
  | 'solido'
  | 'degrade'
  | 'degrade-custom'
  | 'textura'
  | 'botanico'
  | 'animado'
  | 'imagem';

export interface PageBackground {
  type: BackgroundKind;
  /** Cor base: o sólido em si; a base tingida de texturas/botânicos; o fallback sob imagem/animado. */
  cor?: string;
  /** Id de catálogo: degradê pronto, textura, botânico ou animado (ver themeCatalog.ts). */
  estilo?: string;
  /** Degradê custom / respira: 2 ou 3 cores hex. */
  cores?: string[];
  /** Degradê custom: ângulo em graus (0|45|90|135|180|225|270|315) ou 'radial'. */
  direcao?: number | 'radial';
  /** Fundo de imagem (http/https). */
  imagemUrl?: string;
  /** Opacidade do véu escuro sobre a imagem: default 50, piso de legibilidade 45 (faixa 45–70 %). */
  veu?: number;
}

export type CoverEstampa = 'listras' | 'xadrez' | 'bolinhas' | 'ondas' | 'confete' | 'azulejo';
export type CoverAltura = 'baixa' | 'media' | 'alta';
export type CoverForma = 'reto' | 'curva' | 'onda' | 'diagonal' | 'cartao';
export type CoverFoco = 'topo' | 'centro' | 'base';

/** Banner no alto da página. Os opcionais chegam nulos da API quando não escolhidos. */
export interface PageCover {
  type: 'cor' | 'degrade' | 'estampa' | 'imagem' | 'toldo';
  cor?: string | null;
  /** 2 cores: degradê, estampa (fundo e desenho) ou listras do toldo. */
  cores?: string[] | null;
  imagemUrl?: string | null;
  estilo?: CoverEstampa | null;
  altura?: CoverAltura | null;
  /** Recorte da borda de baixo; 'cartao' solta o banner das laterais. */
  forma?: CoverForma | null;
  /** Parte da foto que aparece quando ela é cortada. */
  foco?: CoverFoco | null;
  /** Quanto escurecer a foto, 0–70 %. */
  veu?: number | null;
  /** Foto de perfil sobre a borda do banner (padrão) ou abaixo dele. */
  avatar?: 'sobre' | 'abaixo' | null;
  /** Frase curta escrita no banner (até 60). */
  texto?: string | null;
}

/** Ajustes finos; ausente ou nulo = padrão. */
export interface PageDetails {
  nameSize?: 'pequeno' | 'medio' | 'grande' | 'enorme' | null;
  nameCase?: 'normal' | 'maiusculas' | null;
  nameColor?: string | null;
  align?: 'centro' | 'esquerda' | null;
  avatarSize?: 'pequeno' | 'medio' | 'grande' | null;
  buttonText?: 'esquerda' | 'centro' | null;
  buttonArrow?: boolean | null;
  spacing?: 'junto' | 'medio' | 'solto' | null;
  socialStyle?: 'contorno' | 'cheio' | 'simples' | null;
  socialPosition?: 'fim' | 'topo' | null;
  entrance?: 'subir' | 'surgir' | 'deslizar' | 'nenhuma' | null;
}

export interface PageTheme {
  // ——— existentes, semântica inalterada ———
  preset: ThemePreset;
  accentColor: string;
  buttonShape: ButtonShape;
  fontPair: FontPair;
  showStem: boolean;
  livingTheme: boolean;
  /** Estilo do Caule quando showStem. Default 'broto' (o desenho padrão aprimorado). */
  stemStyle?: StemStyle;
  // ——— novos, todos opcionais (ausentes = página de hoje) ———
  background?: PageBackground;
  buttonStyle?: ButtonStyle;
  buttonHover?: ButtonHover;
  buttonSize?: ButtonSize;
  /** 2ª cor do estilo de botão 'degrade'. Default: accentColor clareada 30%. */
  accentColor2?: string;
  cardColor?: string;
  cardTextColor?: string;
  textColor?: string;
  avatarShape?: AvatarShape;
  avatarFrame?: boolean;
  cover?: PageCover;
  details?: PageDetails;
  /** Id do tema curado aplicado — rastreio para o painel futuro; o renderer ignora. */
  namedTheme?: string;
}

export interface OpenNow {
  enabled: boolean;
  open: boolean;
  label: string;
  timezone: string;
}

export type PixKeyType = 'CPF' | 'CNPJ' | 'EMAIL' | 'TELEFONE' | 'ALEATORIA';

export interface PixInfo {
  enabled: boolean;
  keyType: PixKeyType | string;
  key: string;
  merchantName: string;
  /** Sugestões de valor do BR Code ("10.00"), até 3. Ausente em páginas sem o recurso. */
  suggestedAmounts?: string[];
}

export interface VCardInfo {
  enabled: boolean;
  phone: string;
  email: string;
}

export interface PausePublic {
  active: boolean;
  message: string | null;
  until: string | null; // ISO "2026-07-20"
}

export interface GooglePublic {
  enabled: boolean;
  rating: number | null;
  reviewUrl: string | null;
}

export type SocialPlatform =
  | 'instagram'
  | 'whatsapp'
  | 'tiktok'
  | 'youtube'
  | 'x'
  | 'site';

export interface SocialLink {
  platform: SocialPlatform | string;
  url: string;
}

export interface LinkItem {
  id: string;
  title: string;
  /** Ausente/nulo quando kind==='texto' (bloco de texto não tem URL). */
  url: string | null;
  emoji?: string | null;
  highlighted: boolean;
  highlightOnlyWhenOpen: boolean;
  badge?: string | null;
  /** Imagem do link (http/https). Não se aplica a kind==='texto'. */
  imageUrl?: string | null;
  /** Apresentação do link. Default 'padrao' (cartão atual). Não se aplica a kind==='texto'. */
  appearance?: LinkAppearance;
  /** 'link' (default) ou 'texto' — um bloco de texto sem URL, com `body`. Imutável após criado. */
  kind: LinkKind;
  /** Texto do bloco (max500). Só relevante quando kind==='texto'. */
  body?: string | null;
  /** Preço em centavos. Só relevante quando kind==='produto'. */
  priceCents?: number | null;
  /** Embed sob demanda: o dono optou por mostrar este link como player/mapa. Só kind==='link'. */
  embedEnabled?: boolean;
  /** Link protegido por código: a URL NÃO vem no payload — abre via POST /unlock. */
  locked?: boolean;
  /** Dica opcional mostrada no cadeado ("o código está no cupom"). */
  lockHint?: string | null;
}

export interface LinkGroupData {
  id: string;
  title?: string | null;
  collapsible: boolean;
  /** Default 'lista'. Grades ignoram o appearance individual dos links e ficam fora do Caule. */
  layout?: GroupLayout;
  links: LinkItem[];
}

export interface ContactCapturePublic {
  enabled: boolean;
}

export interface PublicPageData {
  slug: string;
  displayName: string;
  bio: string;
  avatarUrl?: string | null;
  /** Título/descrição para document.title e <meta name="description"> — ver src/utils/pageSeo.ts. */
  seoTitle?: string | null;
  seoDescription?: string | null;
  theme: PageTheme;
  openNow: OpenNow;
  pix: PixInfo;
  vcard: VCardInfo;
  social: SocialLink[];
  groups: LinkGroupData[];
  pause?: PausePublic;
  google?: GooglePublic;
  contactCapture?: ContactCapturePublic;
  /** Mostra "Feito com Ramo" no rodapé (plano Grátis). */
  branding?: boolean;
}
