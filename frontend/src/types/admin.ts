// Tipos derivados de docs/api-painel.md — API autenticada (/auth, /me, /my/**).
import type {
  AvatarShape,
  ButtonHover,
  ButtonShape,
  ButtonSize,
  ButtonStyle,
  FontPair,
  GroupLayout,
  LinkAppearance,
  LinkKind,
  PageBackground,
  PageCover,
  PageDetails,
  PageTheme,
  StemStyle,
  ThemePreset,
} from './page';

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  /** Em 402: o plano que libera o recurso. */
  plano?: PaidPlan;
  /** Em 403 no admin: falta digitar o código enviado por e-mail. */
  codigo?: boolean;
  errors?: { field?: string; message: string }[];
}

/** Erro lançado pelo cliente de API sempre que a resposta não é OK. */
export class ApiError extends Error {
  status: number;
  problem: ProblemDetails | null;

  constructor(status: number, problem: ProblemDetails | null, fallbackMessage: string) {
    super(problem?.detail ?? fallbackMessage);
    this.status = status;
    this.problem = problem;
  }
}

// ---- Auth ----

export interface RegisterRequest {
  email: string;
  password: string;
  slug: string;
  displayName: string;
}

export interface RegisterResponse {
  id: string;
  slug: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
}

export type Plan = 'GRATIS' | 'PRO' | 'NEGOCIOS';
export type PaidPlan = Exclude<Plan, 'GRATIS'>;
export type Cycle = 'MENSAL' | 'ANUAL';

export interface MeResponse {
  id: string;
  email: string;
  displayName: string;
  slug: string | null;
  plan: Plan;
  weeklyReport: boolean;
  /** Os termos mudaram e esta conta ainda não aceitou a versão nova. */
  termsPending: boolean;
  /** Pode abrir o painel de admin. */
  admin: boolean;
}

export interface UpdateMeRequest {
  weeklyReport?: boolean;
  displayName?: string | null;
}

// ---- Página (perfil + aparência + extras) ----

/**
 * Payload do PATCH de tema — espelha UpdatePageRequest.ThemeInput (Java).
 * Semânticas: campo ausente (undefined, omitido do JSON) = "não mexe";
 * '' limpa os escalares livres e namedTheme; null limpa background/cover/details
 * (JsonNullable). Enums/booleans/accentColor não têm sinal de limpeza.
 */
export interface ThemeInput {
  preset?: ThemePreset;
  accentColor?: string;
  buttonShape?: ButtonShape;
  fontPair?: FontPair;
  showStem?: boolean;
  livingTheme?: boolean;
  stemStyle?: StemStyle | '';
  buttonStyle?: ButtonStyle;
  buttonHover?: ButtonHover;
  buttonSize?: ButtonSize;
  accentColor2?: string;
  cardColor?: string;
  cardTextColor?: string;
  textColor?: string;
  avatarShape?: AvatarShape;
  avatarFrame?: boolean;
  namedTheme?: string;
  background?: PageBackground | null;
  cover?: PageCover | null;
  details?: PageDetails | null;
}

export interface MyOpenNow {
  enabled: boolean;
  timezone: string;
}

export interface MyPix {
  enabled: boolean;
  keyType: string | null;
  key: string | null;
  merchantName: string | null;
  suggestedAmounts: string[];
}

export interface MyVCard {
  enabled: boolean;
  phone: string | null;
  email: string | null;
}

export interface MyPause {
  enabled: boolean;
  message: string | null;
  until: string | null;
}

export interface MyGoogle {
  enabled: boolean;
  rating: number | null;
  reviewUrl: string | null;
}

export interface MyContactCapture {
  enabled: boolean;
}

export interface MySocialLink {
  platform: string;
  url: string;
}

export interface HourEntry {
  dayOfWeek: number; // 1=segunda ... 7=domingo
  opensAt: string; // HH:mm
  closesAt: string; // HH:mm
}

export interface MyPageResponse {
  slug: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  published: boolean;
  /** O Ramo tirou a página do ar. O dono não desfaz; pode contestar uma vez. */
  suspended: { at: string; reason: string; contested: boolean } | null;
  /** Título/descrição usados em document.title e <meta name="description"> na página pública. */
  seoTitle: string | null;
  seoDescription: string | null;
  /** Modelo completo do tema — nulos do backend em campos opcionais são
   * tolerados em runtime (renderer e toThemeInput usam `?? …`). */
  theme: PageTheme;
  openNow: MyOpenNow;
  pix: MyPix;
  vcard: MyVCard;
  social: MySocialLink[];
  hours: HourEntry[];
  pause: MyPause;
  google: MyGoogle;
  contactCapture: MyContactCapture;
}

export interface UpdatePageRequest {
  displayName?: string;
  bio?: string;
  avatarUrl?: string;
  published?: boolean;
  /** null = não mexe (omitido do JSON); '' limpa o valor salvo. */
  seoTitle?: string;
  seoDescription?: string;
  theme?: ThemeInput;
  openNow?: { enabled?: boolean; timezone?: string };
  pix?: { enabled?: boolean; keyType?: string; key?: string; merchantName?: string; suggestedAmounts?: string[] };
  vcard?: { enabled?: boolean; phone?: string; email?: string };
  social?: MySocialLink[];
  pause?: { enabled?: boolean; message?: string; until?: string | null };
  google?: { enabled?: boolean; rating?: number | null; reviewUrl?: string };
  contactCapture?: { enabled?: boolean };
}

export interface UpdateHoursRequest {
  hours: HourEntry[];
}

// ---- Grupos e links ----

export interface GroupResponse {
  id: string;
  title: string | null;
  collapsible: boolean;
  layout: GroupLayout | null;
  position: number;
  links: LinkResponse[];
}

export interface CreateGroupRequest {
  title?: string | null;
  collapsible?: boolean;
  layout?: GroupLayout | null;
}

export interface UpdateGroupRequest {
  title?: string | null;
  collapsible?: boolean;
  layout?: GroupLayout | null;
}

export type LinkHealthStatus = 'UNCHECKED' | 'OK' | 'BROKEN';

export interface LinkResponse {
  id: string;
  groupId: string;
  title: string;
  /** Nulo quando kind==='texto'. */
  url: string | null;
  emoji: string | null;
  highlighted: boolean;
  highlightOnlyWhenOpen: boolean;
  badge: string | null;
  publishAt: string | null;
  expireAt: string | null;
  position: number;
  healthStatus: LinkHealthStatus;
  lastCheckedAt: string | null;
  imageUrl: string | null;
  appearance: LinkAppearance | null;
  enabled: boolean;
  /** 'link' (default), 'texto' ou 'produto'. Imutável após criado. */
  kind: LinkKind;
  /** Texto do bloco (max500) quando kind==='texto'; nulo para kind==='link'/'produto'. */
  body: string | null;
  /** Preço em centavos quando kind==='produto'; nulo caso contrário. */
  priceCents: number | null;
  /** Embed sob demanda (player/mapa). Só kind==='link'. */
  embedEnabled: boolean;
  /** Link protegido por código (o hash NUNCA vem na API). */
  locked: boolean;
  lockHint: string | null;
}

export interface CreateLinkRequest {
  groupId: string;
  title: string;
  /** Obrigatória quando kind==='link' (default); ignorada quando kind==='texto'. */
  url?: string;
  emoji?: string | null;
  highlighted?: boolean;
  highlightOnlyWhenOpen?: boolean;
  badge?: string | null;
  publishAt?: string | null;
  expireAt?: string | null;
  imageUrl?: string | null;
  appearance?: LinkAppearance | null;
  /** default 'link'. Imutável após criado. */
  kind?: LinkKind;
  /** Obrigatória quando kind==='texto' (max500). */
  body?: string | null;
  /** Obrigatório (≥1) quando kind==='produto'. */
  priceCents?: number;
  embedEnabled?: boolean;
}

export interface UpdateLinkRequest {
  groupId?: string;
  title?: string;
  /** Só se aplica quando kind==='link'. */
  url?: string;
  emoji?: string | null;
  highlighted?: boolean;
  highlightOnlyWhenOpen?: boolean;
  badge?: string | null;
  publishAt?: string | null;
  expireAt?: string | null;
  imageUrl?: string | null;
  appearance?: LinkAppearance | null;
  enabled?: boolean;
  /** Só se aplica quando kind==='texto' (max500). */
  body?: string | null;
  /** Só se aplica quando kind==='produto'. */
  priceCents?: number;
  embedEnabled?: boolean;
  /** Define o código do lock (3–32); '' remove o lock. Write-only — só kind==='link'. */
  lockCode?: string;
  /** Dica mostrada no cadeado (≤80). Só com lock ativo. */
  lockHint?: string;
}

export interface ReorderRequest {
  orderedIds: string[];
}

// ---- Analytics e saúde ----

export interface AnalyticsPoint {
  date: string;
  count: number;
}

export interface ClickPoint {
  date: string;
  linkId: string;
  count: number;
}

export interface AnalyticsResponse {
  views: AnalyticsPoint[];
  clicks: ClickPoint[];
  from: string;
  to: string;
  /** Quantos dias para trás o plano alcança. */
  maxDays: number;
  /** Origem das visitas: só nos planos pagos. */
  sources: { source: string; count: number }[];
  /** Período anterior de mesmo tamanho: só nos planos pagos. */
  previous: { views: number; clicks: number } | null;
}

// ---- Domínio próprio ----

export interface DomainResponse {
  host: string | null;
  verified: boolean;
  /** Endereço para onde o CNAME aponta. */
  target: string;
  /** Registro TXT que prova a posse. */
  txtName: string | null;
  txtValue: string | null;
}

// ---- Assinatura ----

export type SubscriptionStatus = 'PENDENTE' | 'ATIVA' | 'ATRASADA' | 'CANCELADA' | 'REEMBOLSADA' | 'SUBSTITUIDA';

export interface BillingResponse {
  plan: Plan;
  /** Plano cedido pelo Ramo, sem cobrança. Sem `until`, não tem data para acabar. */
  grant: { plan: PaidPlan; until: string | null } | null;
  subscription: null | {
    id: string;
    plan: PaidPlan;
    cycle: Cycle;
    status: SubscriptionStatus;
    amountCents: number;
    periodEnd: string | null;
    renews: boolean;
    /** Ainda dentro dos 7 dias de arrependimento. */
    refundable: boolean;
    /** Instante em que o direito acaba: meia-noite depois do sétimo dia. */
    refundUntil: string | null;
    /** Autorizada, esperando a primeira cobrança cair. */
    confirming: boolean;
    /** Mês grátis para quem ia desistir; null se não couber ou já tiver sido usado. */
    gift: { until: string; refundCents: number } | null;
  };
  payments: {
    id: string;
    plan: PaidPlan;
    cycle: Cycle;
    status: string;
    method: string | null;
    amountCents: number;
    date: string;
  }[];
}

/** Um endereço achado na busca. */
export interface PlaceResponse {
  rua: string;
  numero: string | null;
  nome: string | null;
  local: string;
  lat: number;
  lng: number;
}

export interface LinkHealthResponse {
  linkId: string;
  title: string;
  url: string;
  status: LinkHealthStatus;
  lastCheckedAt: string | null;
}

// ---- Contatos (captura LGPD) ----

export interface ContactResponse {
  id: string;
  name: string;
  email: string | null;
  /** Só dígitos (normalizado no backend). */
  phone: string | null;
  consentText: string;
  createdAt: string;
  /** Acima do limite do plano: nome mascarado, contato oculto. */
  locked: boolean;
}
