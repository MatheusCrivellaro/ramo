import { useContext, useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { useContaAberta, usePainelApi, usePlano } from '../../admin/PainelContext';
import { aindaExiste, SalvamentosContext } from '../../admin/Salvamentos';
import { usePageData } from '../../admin/PageDataContext';
import { useBrokenLinks } from '../../admin/useBrokenLinks';
import { Falta, useAutosave } from '../../hooks/useAutosave';
import type { SaveStatus } from '../../hooks/useAutosave';
import { mapToPublicPreview } from '../../utils/adminPreviewMapper';
import { PreviewFrame } from '../../components/admin/PreviewFrame/PreviewFrame';
import { Icone } from '../../components/admin/Icone';
import type { NomeIcone } from '../../components/admin/Icone';
import { SaveIndicator } from '../../components/admin/SaveIndicator/SaveIndicator';
import { SetupChecklist } from '../../components/admin/SetupChecklist/SetupChecklist';
import type { ChecklistAnchor } from '../../components/admin/SetupChecklist/SetupChecklist';
import { ProfileSection } from '../../components/admin/sections/ProfileSection';
import type { ProfileSlice } from '../../components/admin/sections/ProfileSection';
import { AppearanceSection } from '../../components/admin/sections/AppearanceSection';
import { ExtrasSection } from '../../components/admin/sections/ExtrasSection';
import type {
  ContactCaptureSlice,
  GoogleSlice,
  PauseSlice,
  PixSlice,
  VCardSlice,
} from '../../components/admin/sections/ExtrasSection';
import { LinksSection } from '../../components/admin/sections/LinksSection';
import type { HourEntry, MySocialLink } from '../../types/admin';
import type { PageTheme } from '../../types/page';
import { aplicarTemaCurado } from '../../data/themeCatalog';
import type { TemaCurado } from '../../data/themeCatalog';
import { toThemeInput } from '../../utils/themeInput';
import { usesProLook } from '../../utils/themePro';
import { erroNaChavePix } from '../../utils/chavePix';
import { completarUrl, pareceSite, urlDaRede } from '../../utils/enderecos';
import { parseBRLToCents } from '../../utils/money';
import { normalizeBrPhone } from '../../utils/waMe';
import { visualGuardado } from '../../utils/visualGuardado';
import './EditorPage.css';

type Tab = 'perfil' | 'links' | 'aparencia' | 'extras';

const TABS: { id: Tab; label: string; icone: NomeIcone }[] = [
  { id: 'links', label: 'Conteúdo', icone: 'conteudo' },
  { id: 'aparencia', label: 'Visual', icone: 'visual' },
  { id: 'perfil', label: 'Perfil', icone: 'conta' },
  { id: 'extras', label: 'Recursos', icone: 'recursos' },
];

/** Âncora do checklist de configuração -> aba correspondente (ver SetupChecklist). */
const ANCHOR_TO_TAB: Record<ChecklistAnchor, Tab> = {
  'secao-perfil': 'perfil',
  'secao-links': 'links',
  'secao-aparencia': 'aparencia',
  'secao-extras': 'extras',
};

const DEFAULT_PROFILE: ProfileSlice = {
  displayName: '',
  bio: '',
  avatarUrl: '',
  published: false,
  seoTitle: '',
  seoDescription: '',
};
const DEFAULT_THEME: PageTheme = {
  preset: 'vitrine',
  accentColor: '#2340e0',
  buttonShape: 'arredondado',
  fontPair: 'popular',
  showStem: false,
  livingTheme: false,
};
const DEFAULT_PIX: PixSlice = { enabled: false, keyType: 'ALEATORIA', key: '', merchantName: '', suggestedAmounts: ['', '', ''] };
const DEFAULT_VCARD: VCardSlice = { enabled: false, phone: '', email: '' };
const DEFAULT_PAUSE: PauseSlice = { enabled: false, message: '', until: '' };
const DEFAULT_GOOGLE: GoogleSlice = { enabled: false, rating: '', reviewUrl: '' };

function toSuggestionSlots(list: string[] | undefined): string[] {
  return [list?.[0] ?? '', list?.[1] ?? '', list?.[2] ?? ''];
}

function combineStatus(...statuses: SaveStatus[]): SaveStatus {
  if (statuses.includes('error')) return 'error';
  const motivo = statuses.find((s) => typeof s === 'object');
  if (motivo) return motivo;
  if (statuses.includes('saving')) return 'saving';
  if (statuses.includes('saved')) return 'saved';
  return 'idle';
}

/** Editor com preview ao vivo: a tela principal do painel e, no admin, a página da conta escolhida. */
export function EditorPage() {
  const api = usePainelApi();
  const conta = useContaAberta();
  const { page, groups, loading, error, setPage, setGroups, reload, temaSalvo } = usePageData();
  const gratis = usePlano() === 'GRATIS';
  const registros = useContext(SalvamentosContext)?.registros;
  const [tab, setTab] = useState<Tab>('links');
  /** O que foi tocado na prévia: a aba abre já no lugar certo. */
  const [foco, setFoco] = useState<{ alvo?: string; vez: number }>({ vez: 0 });
  // Prévia em tela cheia, no celular. Mora no histórico para o "voltar" do aparelho fechar a prévia, e não o painel.
  const navigate = useNavigate();
  const ampliada = (useLocation().state as { previa?: boolean } | null)?.previa === true;
  const ready = !loading && !!page && !!groups;
  const quebrados = useBrokenLinks();

  // Em toda seção, o que está na tela é a verdade: a resposta do servidor não volta para o rascunho.

  // ---- Perfil ----
  const profileSlice: ProfileSlice = page
    ? {
        displayName: page.displayName,
        bio: page.bio ?? '',
        avatarUrl: page.avatarUrl ?? '',
        published: page.published,
        seoTitle: page.seoTitle ?? '',
        seoDescription: page.seoDescription ?? '',
      }
    : DEFAULT_PROFILE;

  const profileSave = useAutosave(
    profileSlice,
    async (v) => {
      // A API ignora nome vazio: sem isto a tela diria "Salvo" sem ter salvo.
      if (!v.displayName.trim()) throw new Falta('Escreva o nome do negócio.');
      await api.patchMyPage({
        displayName: v.displayName,
        bio: v.bio,
        avatarUrl: v.avatarUrl,
        published: v.published,
        seoTitle: v.seoTitle,
        seoDescription: v.seoDescription,
      });
    },
    { enabled: ready, chave: 'perfil' },
  );

  function updateProfile(patch: Partial<ProfileSlice>) {
    if (!page) return;
    setPage({ ...page, ...patch });
  }

  // ---- Visual ----
  const themeSlice: PageTheme = page ? { ...page.theme } : DEFAULT_THEME;

  const themeSave = useAutosave(
    themeSlice,
    async (v) => {
      // Salvar um visual do Pro numa conta grátis trocaria o que está no ar por uma versão sem ele.
      if (gratis && usesProLook(v) && temaSalvo.current && !usesProLook(temaSalvo.current)) {
        if (!conta) visualGuardado.guardar(page!.slug, v, temaSalvo.current); // o teste da equipe não vai para a página do cliente
        throw new Falta('Este visual está só na prévia.');
      }
      await api.patchMyPage({ theme: toThemeInput(v) });
      temaSalvo.current = v;
      visualGuardado.esquecer(page!.slug);
    },
    { enabled: ready, chave: 'visual' },
  );

  const soNaPrevia = gratis && usesProLook(themeSlice) && temaSalvo.current !== null && !usesProLook(temaSalvo.current);

  // Quem montou um visual do Pro e depois assinou encontra ele no ar ao abrir o painel.
  const slug = ready ? page.slug : undefined;
  useEffect(() => {
    const guardado = slug && !gratis && !conta && temaSalvo.current ? visualGuardado.ler(slug, temaSalvo.current) : null;
    if (!slug || !guardado) return;
    api.patchMyPage({ theme: toThemeInput(guardado) }).then(
      () => {
        visualGuardado.esquecer(slug);
        temaSalvo.current = guardado;
        setPage((p) => (p ? { ...p, theme: guardado } : p));
      },
      () => {}, // continua guardado para a próxima vez
    );
  }, [slug, gratis, conta, api, setPage, temaSalvo]);

  function updateTheme(patch: Partial<PageTheme>) {
    if (!page) return;
    // Qualquer ajuste manual desfaz o rastreio do tema curado aplicado.
    setPage({ ...page, theme: { ...page.theme, ...patch, namedTheme: undefined } });
  }

  function applyCurated(curado: TemaCurado) {
    if (!page) return;
    // Substituição total: zera os opcionais e aplica o combo (preserva
    // showStem/livingTheme, grava namedTheme) — ver aplicarTemaCurado.
    setPage({ ...page, theme: aplicarTemaCurado(page.theme, curado) });
  }

  // ---- Recursos: Aberto agora ----
  const openNowSlice = page ? { enabled: page.openNow.enabled, timezone: page.openNow.timezone } : { enabled: false, timezone: 'America/Sao_Paulo' };

  const openNowSave = useAutosave(
    openNowSlice,
    async (v) => {
      await api.patchMyPage({ openNow: v });
    },
    { enabled: ready, chave: 'aberto' },
  );

  function updateOpenNowSettings(patch: { enabled?: boolean; timezone?: string }) {
    setPage((p) => (p ? { ...p, openNow: { ...p.openNow, ...patch } } : p));
  }

  const hoursSlice: HourEntry[] = page?.hours ?? [];

  const hoursSave = useAutosave(
    hoursSlice,
    async (v) => {
      for (const h of v) {
        if (!h.opensAt || !h.closesAt) throw new Falta('Complete a hora de abrir e de fechar.', `hora-${h.dayOfWeek}`);
        if (h.opensAt === h.closesAt && h.opensAt !== '00:00')
          throw new Falta('A hora de fechar está igual à de abrir. Para o dia todo, use 00:00 às 00:00.', `hora-${h.dayOfWeek}`);
      }
      await api.putHours({ hours: v });
    },
    { enabled: ready, chave: 'horario' },
  );

  function updateHours(hours: HourEntry[]) {
    setPage((p) => (p ? { ...p, hours } : p));
  }

  // ---- Recursos: PIX ----
  const pixSlice: PixSlice = page
    ? {
        enabled: page.pix.enabled,
        keyType: page.pix.keyType ?? 'CPF',
        key: page.pix.key ?? '',
        merchantName: page.pix.merchantName ?? '',
        suggestedAmounts: toSuggestionSlots(page.pix.suggestedAmounts),
      }
    : DEFAULT_PIX;

  const pixSave = useAutosave(
    pixSlice,
    async (v) => {
      const erro = v.enabled && !conta ? erroNaChavePix(v.keyType, v.key) : null;
      if (erro) throw new Falta(erro, 'chave');
      const sugestoes = v.suggestedAmounts.map((s, i) => {
        if (!s.trim()) return '';
        const cents = parseBRLToCents(s);
        if (!cents) throw new Falta('Confira o valor sugerido. Exemplo: 10,00.', `sugestao-${i}`);
        return (cents / 100).toFixed(2);
      });
      await api.patchMyPage({
        pix: {
          ...v,
          suggestedAmounts: sugestoes.filter((s) => s !== ''),
        },
      });
    },
    { enabled: ready, chave: 'pix' },
  );

  function updatePix(patch: Partial<PixSlice>) {
    if (!page) return;
    setPage({ ...page, pix: { ...page.pix, ...patch } });
  }

  // ---- Recursos: vCard ----
  const vcardSlice: VCardSlice = page
    ? { enabled: page.vcard.enabled, phone: page.vcard.phone ?? '', email: page.vcard.email ?? '' }
    : DEFAULT_VCARD;

  const vcardSave = useAutosave(
    vcardSlice,
    async (v) => {
      // Telefone de outro país serve para salvar o contato, mas não recebe pedidos.
      if (v.phone.trim() && !normalizeBrPhone(v.phone) && !/^\s*\+(?!\s*55)/.test(v.phone)) throw new Falta('Confira o DDD e o número.', 'telefone');
      if (v.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) throw new Falta('Confira o e-mail.', 'email');
      await api.patchMyPage({ vcard: v });
    },
    { enabled: ready, chave: 'contato' },
  );

  function updateVCard(patch: Partial<VCardSlice>) {
    if (!page) return;
    setPage({ ...page, vcard: { ...page.vcard, ...patch } });
  }

  // ---- Recursos: modo férias ----
  const pauseSlice: PauseSlice = page
    ? {
        enabled: page.pause.enabled,
        message: page.pause.message ?? '',
        until: page.pause.until ?? '',
      }
    : DEFAULT_PAUSE;

  const pauseSave = useAutosave(
    pauseSlice,
    async (v) => {
      await api.patchMyPage({
        pause: { enabled: v.enabled, message: v.message, until: v.until === '' ? null : v.until },
      });
    },
    { enabled: ready, chave: 'ferias' },
  );

  function updatePause(patch: Partial<PauseSlice>) {
    if (!page) return;
    setPage({ ...page, pause: { ...page.pause, ...patch } });
  }

  // ---- Recursos: avaliações do Google ----
  const googleSlice: GoogleSlice = page
    ? {
        enabled: page.google.enabled,
        rating: page.google.rating != null ? String(page.google.rating) : '',
        reviewUrl: page.google.reviewUrl ?? '',
      }
    : DEFAULT_GOOGLE;

  const googleSave = useAutosave(
    googleSlice,
    async (v) => {
      if (v.enabled && (!v.rating.trim() || !v.reviewUrl.trim())) throw new Falta('Faltam a nota e o link de avaliação.');
      const rating = v.rating.trim() === '' ? null : Number(v.rating.replace(',', '.'));
      if (rating !== null && !(rating >= 0 && rating <= 5)) throw new Falta('A nota vai de 0 a 5.', 'nota');
      const reviewUrl = v.reviewUrl.trim() && completarUrl(v.reviewUrl);
      if (reviewUrl && !pareceSite(reviewUrl)) throw new Falta('Confira o link de avaliação.', 'link');
      await api.patchMyPage({
        google: { enabled: v.enabled, rating, reviewUrl },
      });
    },
    { enabled: ready, chave: 'google' },
  );

  function updateGoogle(patch: Partial<GoogleSlice>) {
    if (!page) return;
    setPage((p) => {
      if (!p) return p;
      const next = { ...p, google: { ...p.google } };
      if (patch.enabled !== undefined) next.google.enabled = patch.enabled;
      if (patch.rating !== undefined) {
        const num = Number(patch.rating.replace(',', '.'));
        next.google.rating = patch.rating === '' || Number.isNaN(num) ? null : num;
      }
      if (patch.reviewUrl !== undefined) next.google.reviewUrl = patch.reviewUrl;
      return next;
    });
  }

  // ---- Recursos: captura de contatos ----
  const contactCaptureSlice: ContactCaptureSlice = page
    ? { enabled: page.contactCapture.enabled }
    : { enabled: false };

  const contactCaptureSave = useAutosave(
    contactCaptureSlice,
    async (v) => {
      await api.patchMyPage({ contactCapture: { enabled: v.enabled } });
    },
    { enabled: ready, chave: 'novidades' },
  );

  function updateContactCapture(patch: Partial<ContactCaptureSlice>) {
    if (!page) return;
    setPage({ ...page, contactCapture: { ...page.contactCapture, ...patch } });
  }

  // ---- Recursos: redes sociais ----
  const socialSlice: MySocialLink[] = page?.social ?? [];

  const socialSave = useAutosave(
    socialSlice,
    async (v) => {
      const redes = v.map((s) => ({ ...s, url: urlDaRede(s.platform, s.url) }));
      const ruim = redes.findIndex((s) => s.url && !pareceSite(s.url));
      if (ruim >= 0) throw new Falta(redes[ruim].platform === 'whatsapp' ? 'Confira o DDD e o número.' : 'Confira o endereço da rede. Exemplo: @sualoja.', `rede-${ruim}`);
      const social = redes.filter((s) => s.url);
      await api.patchMyPage({ social });
    },
    { enabled: ready, chave: 'redes' },
  );

  function updateSocial(social: MySocialLink[]) {
    if (!page) return;
    setPage({ ...page, social });
  }

  // Itens e seções que já foram excluídos não contam.
  const itens = new Map<string, string>(groups?.flatMap((g) => g.links.map((l) => [`item:${l.id}`, l.title] as const)));
  const vivos = Object.entries(registros ?? {}).filter(([chave]) => aindaExiste(chave, groups));
  const overallStatus = combineStatus(
    ...vivos.map(([chave, { status }]) =>
      typeof status === 'object' && itens.get(chave) ? { motivo: `${itens.get(chave)}: ${status.motivo}` } : status,
    ),
  );

  function retryAll() {
    for (const [, r] of vivos) if (r.status === 'error') r.retry();
  }

  const previewData = useMemo(() => {
    if (!page || !groups) return null;
    return mapToPublicPreview(page, groups);
  }, [page, groups]);

  if (loading) {
    return <p className="adm-help">Carregando a página…</p>;
  }

  if (error || !page || !groups || !previewData) {
    return (
      <div className="adm-empty">
        <p>{error ?? 'Não foi possível carregar a página.'}</p>
        <button type="button" className="adm-btn adm-btn--secondary" onClick={reload}>
          Tentar de novo
        </button>
      </div>
    );
  }

  const recebePedidos = page.vcard.enabled && normalizeBrPhone(page.vcard.phone ?? '') !== null;

  function irPara(nova: Tab, alvo?: string) {
    setTab(nova);
    setFoco((f) => ({ alvo, vez: f.vez + 1 }));
    // Troca a entrada em vez de voltar: voltar faria o navegador restaurar a rolagem antiga.
    if (ampliada) navigate('.', { replace: true, state: null });
  }

  return (
    <div className={`editor-page${tab === 'aparencia' ? ' editor-page--visual' : ''}`}>
      <div className="editor-page__controls" inert={ampliada}>
        <div className="editor-page__cabeca">
          <div className="adm-page-header">
            <h1 className="adm-screen-title">{conta ? 'Página' : 'Sua página'}</h1>
            <SaveIndicator status={overallStatus} onRetry={retryAll} />
          </div>

          {conta ? null : (
            <SetupChecklist
              page={page}
              groups={groups}
              socials={page.social}
              onPublicar={() => updateProfile({ published: true })}
              onNavigate={(anchor) => irPara(ANCHOR_TO_TAB[anchor], anchor === 'secao-extras' ? 'redes' : undefined)}
            />
          )}

          {quebrados > 0 ? (
            <p className="editor-page__aviso" role="status">
              <span>{quebrados === 1 ? 'Um link não está abrindo.' : `${quebrados} links não estão abrindo.`}</span>
              <RouterLink to={conta ? `/admin/contas/${conta.id}/saude` : '/painel/saude'}>Ver {quebrados === 1 ? 'qual é' : 'quais são'}</RouterLink>
            </p>
          ) : null}
        </div>

        <nav className="editor-page__tabs" aria-label="Partes do editor">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`editor-page__tab${tab === t.id ? ' is-active' : ''}`}
              aria-current={tab === t.id ? 'true' : undefined}
              onClick={() => irPara(t.id)}
            >
              <Icone nome={t.icone} />
              {t.label}
            </button>
          ))}
        </nav>

        <div className="editor-page__panel">
          {tab === 'perfil' ? (
            <div id="secao-perfil">
              <ProfileSection value={profileSlice} onChange={updateProfile} status={profileSave.status} onRetry={profileSave.retry} />
            </div>
          ) : null}

          {tab === 'links' ? (
            <div id="secao-links">
              <LinksSection
                groups={groups}
                setGroups={setGroups}
                defaultWhatsPhone={page.vcard.phone ?? ''}
                orderPhone={recebePedidos ? (page.vcard.phone ?? undefined) : undefined}
                onOrderPhone={(phone) => updateVCard({ enabled: true, phone })}
                foco={foco}
              />
            </div>
          ) : null}

          {tab === 'aparencia' ? (
            <div id="secao-aparencia">
              <AppearanceSection
                value={themeSlice}
                nome={profileSlice.displayName}
                onChange={updateTheme}
                onApplyCurated={applyCurated}
                status={themeSave.status}
                onRetry={themeSave.retry}
                soNaPrevia={soNaPrevia}
                onVoltar={() => temaSalvo.current && setPage({ ...page, theme: temaSalvo.current })}
                foco={foco}
              />
            </div>
          ) : null}

          {tab === 'extras' ? (
            <div id="secao-extras">
              <ExtrasSection
                foco={foco}
                pause={pauseSlice}
                onPauseChange={updatePause}
                pauseStatus={pauseSave.status}
                onRetryPause={pauseSave.retry}
                openNowEnabled={openNowSlice.enabled}
                timezone={openNowSlice.timezone}
                hours={hoursSlice}
                onOpenNowSettingsChange={updateOpenNowSettings}
                onHoursChange={updateHours}
                openNowStatus={combineStatus(openNowSave.status, hoursSave.status)}
                onRetryOpenNow={() => {
                  if (openNowSave.status === 'error') openNowSave.retry();
                  if (hoursSave.status === 'error') hoursSave.retry();
                }}
                pix={pixSlice}
                onPixChange={updatePix}
                pixStatus={pixSave.status}
                onRetryPix={pixSave.retry}
                vcard={vcardSlice}
                semPedidos={!recebePedidos && groups.some((g) => g.links.some((l) => l.kind === 'produto'))}
                onVCardChange={updateVCard}
                vcardStatus={vcardSave.status}
                onRetryVCard={vcardSave.retry}
                google={googleSlice}
                onGoogleChange={updateGoogle}
                googleStatus={googleSave.status}
                onRetryGoogle={googleSave.retry}
                contactCapture={contactCaptureSlice}
                onContactCaptureChange={updateContactCapture}
                contactCaptureStatus={contactCaptureSave.status}
                onRetryContactCapture={contactCaptureSave.retry}
                social={socialSlice}
                onSocialChange={updateSocial}
                socialStatus={socialSave.status}
                onRetrySocial={socialSave.retry}
              />
            </div>
          ) : null}
        </div>
      </div>

      <div className={`editor-page__preview${ampliada ? ' is-ampliada' : ''}`}>
        <PreviewFrame data={previewData} published={page.published} onEditar={irPara} ampliada={ampliada} onFechar={() => navigate(-1)} />
      </div>

      <button type="button" className="adm-btn adm-btn--primary editor-page__ver" inert={ampliada} onClick={() => navigate('.', { state: { previa: true } })}>
        <Icone nome="olho" />
        Ver como ficou
      </button>
    </div>
  );
}
