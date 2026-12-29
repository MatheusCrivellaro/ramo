import { useState } from 'react';
import type { MouseEvent } from 'react';
import { lerLugar } from '../../utils/lugar';
import type { Lugar } from '../../utils/lugar';
import { ComoChegar } from '../ComoChegar/ComoChegar';
import type { LinkItem, PublicPageData } from '../../types/page';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useLivingTheme } from '../../hooks/useLivingTheme';
import { themeClassName, themeStyle } from '../../utils/theme';
import { Banner } from '../Banner/Banner';
import { ProfileHeader } from '../ProfileHeader/ProfileHeader';
import { PauseBanner } from '../PauseBanner/PauseBanner';
import { OpenNowBadge } from '../OpenNowBadge/OpenNowBadge';
import { LinksColumn } from '../LinksColumn/LinksColumn';
import { PixButton } from '../PixButton/PixButton';
import { GoogleRatingBadge } from '../GoogleRatingBadge/GoogleRatingBadge';
import { SaveContactButton } from '../SaveContactButton/SaveContactButton';
import { SocialIcons } from '../SocialIcons/SocialIcons';
import { Footer } from '../Footer/Footer';
import { ContactCapture } from '../ContactCapture/ContactCapture';
import type { ContactSubmission } from '../../api/client';
import { SacolaProvider } from '../Sacola/SacolaContext';
import { BarraDoPedido } from '../Sacola/Sacola';
import { Atalhos } from '../Atalhos/Atalhos';
import { Compartilhar } from '../Compartilhar/Compartilhar';
import '../../pages/PublicPage.css';

interface PageRendererProps {
  data: PublicPageData;
  isMock?: boolean;
  /** Chamado quando um link é aberto (tracking). Omitido no preview do painel. */
  onOpenLink?: (link: LinkItem) => void;
  /** Desbloqueio de link protegido (tracking + POST /unlock). Omitido no preview do painel. */
  onUnlockLink?: (link: LinkItem, code: string) => Promise<string | null>;
  /** Envio do bloco "Receba novidades". Omitido no preview do painel (sucesso local). */
  onSubmitContact?: (payload: ContactSubmission) => Promise<void>;
  /** Botão de compartilhar no canto. Só na página de verdade. */
  compartilhar?: boolean;
  /** Página mostrada dentro de um celular do site. */
  demonstracao?: boolean;
}

/** Negócio de exemplo não existe: o toque num link não leva a lugar nenhum. */
function segurarSaida(e: MouseEvent) {
  if ((e.target as Element).closest('a[target="_blank"]')) e.preventDefault();
}

/**
 * Renderização completa da página pública de um perfil Ramo — extraída de
 * PublicPage para ser reaproveitada tanto na rota `/:slug` quanto no preview
 * ao vivo do painel do dono (alimentada, nesse caso, pelo estado do editor
 * em vez de uma resposta de `/public/pages/{slug}`).
 */
export function PageRenderer({ data, isMock = false, onOpenLink, onUnlockLink, onSubmitContact, compartilhar = false , demonstracao}: PageRendererProps) {
  const reducedMotion = usePrefersReducedMotion();
  const livingEnabled = data.theme.livingTheme;
  const livingPeriod = useLivingTheme(livingEnabled);
  const { theme } = data;
  const [destino, setDestino] = useState<{ url: string; lugar: Lugar } | null>(null);
  const bg = theme.background;
  const redesNoTopo = theme.details?.socialPosition === 'topo';
  const temCamadaMedia = bg?.type === 'imagem' || (bg?.type === 'animado' && bg.estilo === 'aurora');
  const orderPhone = data.vcard.enabled && data.vcard.phone ? data.vcard.phone : undefined;

  const deVerdade = compartilhar && !isMock;
  const avisoDoPedido = data.pause?.active
    ? 'A loja está em pausa e responde quando voltar.'
    : data.openNow.enabled && !data.openNow.open
      ? 'Fechado agora. A loja responde quando abrir.'
      : undefined;

  // No computador, quem tem catálogo ganha duas colunas. O Caule precisa da coluna única.
  const itens = data.groups.flatMap((g) => g.links);
  const larga = !theme.showStem && (itens.length >= 5 || itens.some((l) => l.kind === 'produto'));

  /** Todo link de mapa, em qualquer apresentação, pergunta antes: Google Maps ou Waze. */
  function perguntarMapa(e: MouseEvent) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
    const lugar = lerLugar(link?.href);
    if (!lugar || !link?.closest('[data-item]')) return;
    e.preventDefault();
    setDestino({ url: link.href, lugar });
  }

  function handleOpenLink(link: LinkItem) {
    onOpenLink?.(link);
  }

  return (
    <SacolaProvider groups={data.groups} phone={orderPhone} chave={deVerdade ? `ramo-sacola:${data.slug}` : undefined}>
      <div
        className={`${themeClassName(theme)}${larga ? ' ramo-page--larga' : ''}`}
        style={themeStyle(theme)}
        onClickCapture={isMock ? segurarSaida : undefined}
        onClick={perguntarMapa}
        data-living={livingEnabled ? (livingPeriod ?? undefined) : undefined}
      >
        {temCamadaMedia ? <div className="ramo-bg-media" aria-hidden="true" /> : null}
        <div className="ramo-bg-veil" aria-hidden="true" />
        {theme.cover ? <Banner cover={theme.cover} /> : null}
        {compartilhar ? <Compartilhar nome={data.displayName} /> : null}
        <div className="ramo-column">
          <div className="ramo-column__topo">
            <ProfileHeader displayName={data.displayName} bio={data.bio} avatarUrl={data.avatarUrl} semFoto={theme.avatarShape === 'nenhuma'} demonstracao={demonstracao} />

            {data.pause?.active ? <PauseBanner pause={data.pause} /> : null}

            {data.openNow.enabled ? <OpenNowBadge openNow={data.openNow} /> : null}

            {redesNoTopo ? <SocialIcons social={data.social} /> : null}
          </div>

          <div className="ramo-column__itens">
            <Atalhos groups={data.groups} />
            <LinksColumn
              groups={data.groups}
              isOpenNow={data.openNow.open}
              showStem={theme.showStem}
              stemStyle={theme.stemStyle ?? 'broto'}
              reducedMotion={reducedMotion}
              onOpenLink={handleOpenLink}
              onUnlock={onUnlockLink}
            />
          </div>

          <div className="ramo-column__fim">
            <div className="ramo-column__utilities">
              {data.pix.enabled ? <PixButton pix={data.pix} slug={data.slug} /> : null}
              {data.google?.enabled && data.google.rating != null ? <GoogleRatingBadge google={data.google} /> : null}
              {data.vcard.enabled ? <SaveContactButton page={data} /> : null}
            </div>

            {data.contactCapture?.enabled ? <ContactCapture displayName={data.displayName} onSubmit={onSubmitContact} /> : null}

            {redesNoTopo ? null : <SocialIcons social={data.social} />}
          </div>
        </div>
        <Footer slug={data.slug} isMock={isMock} branding={data.branding ?? false} />
        <BarraDoPedido phone={orderPhone} aviso={avisoDoPedido} onEnviar={handleOpenLink} />
        {destino ? <ComoChegar {...destino} onFechar={() => setDestino(null)} /> : null}
      </div>
    </SacolaProvider>
  );
}
