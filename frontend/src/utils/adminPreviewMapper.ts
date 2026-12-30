import type { GroupResponse, MyPageResponse } from '../types/admin';
import type { LinkGroupData, PublicPageData } from '../types/page';
import { computeOpenNowPreview } from './openNowPreview';
import { computePausePreview } from './pausePreview';
import { urlDaRede } from './enderecos';

/**
 * Mapeia o estado do editor (MyPageResponse + grupos/links) para o modelo de
 * render público (PublicPageData), para alimentar o PageRenderer no preview
 * ao vivo do painel. Diferente da rota pública real: mostra tudo, inclusive
 * página não publicada e links agendados/expirados — o dono está editando,
 * não visitando. O que ele desligou não aparece, como na página.
 */
export function mapToPublicPreview(page: MyPageResponse, groups: GroupResponse[]): PublicPageData {
  const { open, label } = computeOpenNowPreview(page.openNow.timezone, page.hours);

  const mappedGroups: LinkGroupData[] = groups
    .slice()
    .sort((a, b) => a.position - b.position)
    // A rota pública omite grupos sem links (PublicPageService) — a prévia
    // acompanha, senão um grupo recém-criado com título apareceria só aqui.
    .map((g) => ({ ...g, links: g.links.filter((l) => l.enabled !== false) }))
    .filter((g) => g.links.length > 0)
    .map((g) => ({
      id: g.id,
      title: g.title,
      collapsible: g.collapsible,
      layout: g.layout ?? undefined,
      links: g.links
        .slice()
        .sort((a, b) => a.position - b.position)
        .map((l) => ({
          id: l.id,
          title: l.title,
          url: l.url,
          emoji: l.emoji,
          highlighted: l.highlighted,
          highlightOnlyWhenOpen: l.highlightOnlyWhenOpen,
          badge: l.badge,
          imageUrl: l.imageUrl,
          appearance: l.appearance ?? undefined,
          kind: l.kind,
          body: l.body,
          priceCents: l.priceCents,
          embedEnabled: l.embedEnabled,
          // Preview mantém a URL de propósito: o dono conhece o próprio código
          // e o cartão bloqueado abre direto quando não há onUnlock.
          locked: l.locked,
          lockHint: l.lockHint,
        })),
    }));

  return {
    slug: page.slug,
    displayName: page.displayName || 'Seu nome',
    bio: page.bio ?? '',
    avatarUrl: page.avatarUrl,
    theme: page.theme,
    openNow: {
      enabled: page.openNow.enabled,
      open,
      label,
      timezone: page.openNow.timezone,
    },
    pix: {
      enabled: page.pix.enabled,
      keyType: page.pix.keyType ?? '',
      key: page.pix.key ?? '',
      merchantName: page.pix.merchantName ?? '',
      suggestedAmounts: page.pix.suggestedAmounts ?? [],
    },
    vcard: {
      enabled: page.vcard.enabled,
      phone: page.vcard.phone ?? '',
      email: page.vcard.email ?? '',
    },
    social: page.social.map((s) => ({ ...s, url: urlDaRede(s.platform, s.url) })).filter((s) => s.url !== ''),
    groups: mappedGroups,
    pause: {
      active: computePausePreview(page.openNow.timezone, page.pause.enabled, page.pause.until),
      message: page.pause.message,
      until: page.pause.until,
    },
    google: { enabled: page.google.enabled, rating: page.google.rating, reviewUrl: page.google.reviewUrl },
    contactCapture: { enabled: page.contactCapture.enabled },
  };
}
