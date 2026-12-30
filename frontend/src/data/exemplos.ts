import type { LinkItem, PageTheme, PublicPageData } from '../types/page';
import type { HourEntry } from '../types/admin';
import { computeOpenNowPreview } from '../utils/openNowPreview';

export type RamoId = 'cafe' | 'barbearia' | 'manicure' | 'confeitaria' | 'personal' | 'musica';

/** Um negócio fictício, com a página completa. As fotos são de banco livre (docs/creditos-fotos.md). */
export interface Exemplo extends PublicPageData {
  ramo: RamoId;
  /** "Café", "Barbearia"... como a pessoa se reconhece na lista. */
  rotulo: string;
  foto: string;
}

const FUSO = 'America/Sao_Paulo';
const site = 'https://example.com/';

function horas(dias: number[], opensAt: string, closesAt: string): HourEntry[] {
  return dias.map((dayOfWeek) => ({ dayOfWeek, opensAt, closesAt }));
}

function link(id: string, title: string, extra: Partial<LinkItem> = {}): LinkItem {
  return { id, title, url: site + id, highlighted: false, highlightOnlyWhenOpen: false, kind: 'link', ...extra };
}

function produto(id: string, title: string, priceCents: number, foto?: string): LinkItem {
  return link(id, title, { kind: 'produto', url: null, priceCents, imageUrl: foto ? `/fotos/${foto}.webp` : null });
}

function tema(extra: Partial<PageTheme>): PageTheme {
  return {
    preset: 'vitrine',
    accentColor: '#2340e0',
    buttonShape: 'arredondado',
    fontPair: 'popular',
    showStem: false,
    livingTheme: false,
    ...extra,
  };
}

interface Base {
  ramo: RamoId;
  rotulo: string;
  slug: string;
  nome: string;
  bio: string;
  theme: PageTheme;
  hours: HourEntry[];
  groups: PublicPageData['groups'];
  extra?: Partial<PublicPageData>;
}

function montar(b: Base): Exemplo {
  return {
    ramo: b.ramo,
    rotulo: b.rotulo,
    foto: `/fotos/${b.ramo}.webp`,
    slug: b.slug,
    displayName: b.nome,
    bio: b.bio,
    avatarUrl: `/fotos/${b.ramo === 'barbearia' ? 'cadeira' : b.ramo}-p.webp`,
    theme: b.theme,
    openNow: { enabled: true, timezone: FUSO, ...computeOpenNowPreview(FUSO, b.hours) },
    pix: { enabled: true, keyType: 'EMAIL', key: `pix@${b.slug}.example`, merchantName: b.nome },
    vcard: { enabled: true, phone: '(11) 90000-0000', email: `oi@${b.slug}.example` },
    social: [
      { platform: 'instagram', url: `${site}instagram` },
      { platform: 'whatsapp', url: `${site}whatsapp` },
    ],
    groups: b.groups,
    ...b.extra,
  };
}

const TODO_DIA = [1, 2, 3, 4, 5, 6, 7];

export const EXEMPLOS: Exemplo[] = [
  montar({
    ramo: 'cafe',
    rotulo: 'Café',
    slug: 'cafejardim',
    nome: 'Café Jardim',
    bio: 'Café passado na hora e bolo do dia, na esquina da praça.',
    theme: tema({ accentColor: '#1f6b4a', cover: { type: 'cor', cor: '#1f6b4a', forma: 'curva' } }),
    hours: horas(TODO_DIA, '07:30', '19:00'),
    groups: [
      {
        id: 'g1',
        collapsible: false,
        links: [
          link('pedir', 'Pedir pelo WhatsApp', { highlighted: true }),
          link('cardapio', 'Cardápio de hoje'),
          link('mesa', 'Reservar uma mesa'),
        ],
      },
      {
        id: 'g2',
        title: 'Para levar',
        collapsible: false,
        links: [produto('bolo', 'Bolo de nozes', 1400, 'bolo'), produto('grao', 'Café em grão, 250 g', 3800, 'grao')],
      },
    ],
    extra: { google: { enabled: true, rating: 4.8, reviewUrl: `${site}google` } },
  }),
  montar({
    ramo: 'barbearia',
    rotulo: 'Barbearia',
    slug: 'barbearia-do-nando',
    nome: 'Barbearia do Nando',
    bio: 'Corte, barba e conversa boa. Com hora marcada ou na sorte.',
    theme: tema({
      preset: 'lousa',
      accentColor: '#ffc933',
      fontPair: 'impacto',
      buttonShape: 'reto',
      avatarShape: 'quadrado',
      cover: { type: 'estampa', estilo: 'listras', cores: ['#d8352a', '#f6f3e8'], altura: 'baixa' },
    }),
    hours: horas([2, 3, 4, 5, 6], '09:00', '20:00'),
    groups: [
      {
        id: 'g1',
        collapsible: false,
        links: [link('agendar', 'Agendar horário', { highlighted: true }), link('chegar', 'Como chegar')],
      },
      {
        id: 'g2',
        title: 'Tabela',
        collapsible: false,
        links: [
          produto('corte', 'Corte', 4500),
          produto('barba', 'Barba na toalha quente', 3500),
          produto('combo', 'Corte e barba', 7000),
        ],
      },
    ],
  }),
  montar({
    ramo: 'manicure',
    rotulo: 'Manicure',
    slug: 'atelie-da-bia',
    nome: 'Ateliê da Bia',
    bio: 'Unhas em gel, nail art e alongamento. Atendo no estúdio e em domicílio.',
    theme: tema({
      preset: 'bala',
      accentColor: '#c2185b',
      buttonShape: 'pilula',
      fontPair: 'amigavel',
      cover: { type: 'degrade', cores: ['#c2185b', '#ff8fb3'], forma: 'onda' },
    }),
    hours: horas([2, 3, 4, 5, 6], '10:00', '19:00'),
    groups: [
      {
        id: 'g1',
        collapsible: false,
        links: [
          link('agenda', 'Ver horários livres', { highlighted: true }),
          link('valores', 'Tabela de valores'),
          link('nailart', 'Últimas nail arts', { badge: 'Novo' }),
        ],
      },
      {
        id: 'g2',
        title: 'Antes de vir',
        collapsible: false,
        links: [
          link('cuidados', 'Cuidados', {
            kind: 'texto',
            url: null,
            body: 'Venha sem esmalte, se puder. Para desmarcar, avise com um dia de antecedência.',
          }),
        ],
      },
    ],
    extra: { contactCapture: { enabled: true } },
  }),
  montar({
    ramo: 'confeitaria',
    rotulo: 'Confeitaria',
    slug: 'doces-da-lu',
    nome: 'Doces da Lu',
    bio: 'Bolos de festa e doces por encomenda, com três dias de antecedência.',
    theme: tema({
      accentColor: '#b3261e',
      textColor: '#4a2114',
      background: { type: 'textura', estilo: 'xadrez', cor: '#fff4e0' },
      cardColor: '#ffffff',
      cardTextColor: '#4a2114',
      cover: { type: 'estampa', estilo: 'confete', cores: ['#b3261e', '#ffe3b8'], forma: 'curva' },
    }),
    hours: horas([1, 2, 3, 4, 5, 6], '08:00', '18:00'),
    groups: [
      { id: 'g1', collapsible: false, links: [link('encomenda', 'Fazer uma encomenda', { highlighted: true })] },
      {
        id: 'g2',
        title: 'Mais pedidos',
        collapsible: false,
        layout: 'grade-2',
        links: [
          produto('fatia', 'Bolo de chocolate, fatia', 1800, 'fatia'),
          produto('festa', 'Bolo de festa, 2 kg', 18000, 'festa'),
          produto('torta', 'Tortinha de frutas', 2200, 'torta'),
          produto('cupcake', 'Cupcakes, 6', 5400, 'cupcake'),
        ],
      },
    ],
  }),
  montar({
    ramo: 'personal',
    rotulo: 'Personal',
    slug: 'treina-com-caio',
    nome: 'Treina com Caio',
    bio: 'Personal trainer. Treino no parque, na sua academia ou por vídeo.',
    theme: tema({
      accentColor: '#141a3a',
      fontPair: 'moderno',
      buttonStyle: 'sombra-dura',
      buttonShape: 'reto',
      background: { type: 'solido', cor: '#ffc933' },
      cardColor: '#ffffff',
      cover: { type: 'cor', cor: '#141a3a', forma: 'diagonal' },
    }),
    hours: horas([1, 2, 3, 4, 5], '06:00', '21:00'),
    groups: [
      {
        id: 'g1',
        collapsible: false,
        links: [
          link('experimental', 'Marcar aula experimental', { highlighted: true }),
          link('planos', 'Planos e valores'),
          link('alunos', 'Área do aluno', { locked: true, url: null, lockHint: 'o código está no grupo' }),
        ],
      },
    ],
  }),
  montar({
    ramo: 'musica',
    rotulo: 'Música',
    slug: 'trio-mare',
    nome: 'Trio Maré',
    bio: 'Forró de sexta a domingo. Casamento, festa de rua e casa cheia.',
    theme: tema({
      preset: 'noite',
      accentColor: '#ff7a5c',
      fontPair: 'editorial',
      textColor: '#fff3e4',
      background: { type: 'solido', cor: '#1b1440' },
      cardColor: '#2b2160',
      cardTextColor: '#fff3e4',
      cover: { type: 'degrade', cores: ['#ff5a3c', '#ffc933'], forma: 'cartao' },
    }),
    hours: horas([5, 6, 7], '18:00', '00:00'),
    groups: [
      {
        id: 'g1',
        collapsible: false,
        links: [
          link('contratar', 'Contratar para sua festa', { highlighted: true }),
          link('ouvir', 'Ouvir o disco novo', { badge: 'Saiu hoje' }),
        ],
      },
      {
        id: 'g2',
        title: 'Agenda',
        collapsible: false,
        links: [link('sexta', 'Sexta, Forró do Cais'), link('sabado', 'Sábado, Feira da Vila')],
      },
    ],
  }),
];
