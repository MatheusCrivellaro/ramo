package bio.ramo.api.page;

import bio.ramo.api.billing.PlanService;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.link.Link;
import bio.ramo.api.link.LinkGroup;
import bio.ramo.api.link.LinkGroupRepository;
import bio.ramo.api.page.dto.PublicPageResponse;
import bio.ramo.api.page.dto.PublicPageResponse.GroupDto;
import bio.ramo.api.page.dto.PublicPageResponse.LinkDto;
import bio.ramo.api.page.dto.PublicPageResponse.OpenNowDto;
import bio.ramo.api.page.dto.PublicPageResponse.PixDto;
import bio.ramo.api.page.dto.PublicPageResponse.SocialDto;
import bio.ramo.api.page.dto.PublicPageResponse.ThemeDto;
import bio.ramo.api.page.dto.PublicPageResponse.VCardDto;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PublicPageService {

    private final PageRepository pages;
    private final LinkGroupRepository groups;
    private final OpenNowService openNowService;

    private final PlanService plans;

    public PublicPageService(PageRepository pages, LinkGroupRepository groups, OpenNowService openNowService,
                             PlanService plans) {
        this.plans = plans;
        this.pages = pages;
        this.groups = groups;
        this.openNowService = openNowService;
    }

    /** Loads a published page or throws an identical 404 (no enumeration). */
    @Transactional(readOnly = true)
    public Page requirePublishedPage(String slug) {
        return pages.findBySlug(slug)
                .filter(Page::isPublished)
                .orElseThrow(() -> ApiException.notFound("Página não encontrada."));
    }

    @Transactional(readOnly = true)
    public PublicPageResponse getBySlug(String slug) {
        Page page = requirePublishedPage(slug);
        Instant now = Instant.now();
        boolean paid = plans.planOf(page.getUserId()).isPaid();

        var openNow = openNowService.compute(page.getOpenNow(), page.getHours());

        List<SocialDto> social = page.getSocials().stream()
                .map(s -> new SocialDto(s.getPlatform(), s.getUrl()))
                .toList();

        List<GroupDto> groupDtos = new ArrayList<>();
        for (LinkGroup g : groups.findByPage_IdOrderByPositionAsc(page.getId())) {
            List<LinkDto> links = g.getLinks().stream()
                    .filter(Link::isEnabled)         // toggle do dono
                    .filter(l -> l.isVisibleAt(now)) // schedule filter
                    .sorted((a, b) -> Integer.compare(a.getPosition(), b.getPosition()))
                    .map(this::toLinkDto)
                    .toList();
            // Keep groups even if empty? The contract shows groups with links.
            // We include groups that still have visible links to keep the page clean.
            if (!links.isEmpty()) {
                groupDtos.add(new GroupDto(g.getId().toString(), g.getTitle(),
                        g.isCollapsible(), g.getLayout(), links));
            }
        }

        return new PublicPageResponse(
                page.getSlug(),
                page.getDisplayName(),
                page.getBio(),
                page.getAvatarUrl(),
                toThemeDto(page.getTheme(), paid),
                new OpenNowDto(openNow.enabled(), openNow.open(), openNow.label(), openNow.timezone()),
                toPixDto(page.getPix()),
                toVCardDto(page.getVcard()),
                social,
                groupDtos,
                paid ? page.getSeoTitle() : null,
                paid ? page.getSeoDescription() : null,
                toPauseDto(page),
                toGoogleDto(page.getGoogle()),
                new PublicPageResponse.ContactCaptureDto(page.isContactCaptureEnabled()),
                !paid);
    }

    /**
     * Sem plano pago, uma fachada que usa recurso Pro sai na versão básica: o dono monta e vê no
     * painel, mas publica com o Pro. As cores de texto e cartão caem junto, porque foram escolhidas
     * para o fundo que saiu e poderiam ficar ilegíveis.
     */
    private static ThemeDto toThemeDto(Theme t, boolean paid) {
        boolean basic = !paid && ThemeCatalog.isPremium(t);
        return new ThemeDto(
                t.getPreset(), t.getAccentColor(), t.getButtonShape(), t.getFontPair(),
                t.isShowStem(), t.isLivingTheme(), t.getStemStyle(),
                basic ? "cartao" : t.getButtonStyle(), t.getButtonHover(), t.getButtonSize(),
                t.getAccentColor2(),
                basic ? null : t.getCardColor(), basic ? null : t.getCardTextColor(), basic ? null : t.getTextColor(),
                t.getAvatarShape(), t.isAvatarFrame(), t.getNamedTheme(),
                basic ? null : t.getBackground(),
                basic && t.getCover() != null && "imagem".equals(t.getCover().type()) ? null : t.getCover(),
                t.getDetails());
    }

    private LinkDto toLinkDto(Link l) {
        boolean locked = l.isLocked();
        return new LinkDto(
                l.getId().toString(),
                l.getTitle(),
                locked ? null : l.getUrl(), // URL protegida NUNCA sai no payload público
                l.getEmoji(),
                l.isHighlighted(),
                l.isHighlightOnlyWhenOpen(),
                l.getBadge(),
                l.getImageUrl(),
                l.getAppearance(),
                l.getKind(),
                l.getBody(),
                l.getPriceCents(),
                l.isEmbedEnabled(),
                locked,
                l.getLockHint());
    }

    private PixDto toPixDto(PixInfo pix) {
        if (!pix.isEnabled()) {
            return new PixDto(false, null, null, null, List.of());
        }
        return new PixDto(true, pix.getKeyType(), pix.getKey(), pix.getMerchantName(), pix.suggestedAmountsList());
    }

    private VCardDto toVCardDto(VCardInfo v) {
        if (!v.isEnabled()) {
            return new VCardDto(false, null, null);
        }
        return new VCardDto(true, v.getPhone(), v.getEmail());
    }

    private PublicPageResponse.PauseDto toPauseDto(Page page) {
        PauseInfo pause = page.getPause();
        if (!pause.isEnabled()) {
            return new PublicPageResponse.PauseDto(false, null, null);
        }
        java.time.ZoneId zone;
        try {
            zone = java.time.ZoneId.of(page.getOpenNow().getTimezone());
        } catch (Exception e) {
            zone = java.time.ZoneId.of("America/Sao_Paulo");
        }
        java.time.LocalDate today = java.time.LocalDate.now(zone);
        boolean active = pause.getUntil() == null || !today.isAfter(pause.getUntil());
        if (!active) {
            return new PublicPageResponse.PauseDto(false, null, null);
        }
        return new PublicPageResponse.PauseDto(true, pause.getMessage(), pause.getUntil());
    }

    private PublicPageResponse.GoogleDto toGoogleDto(GoogleReviewInfo google) {
        if (!google.isEnabled()) {
            return new PublicPageResponse.GoogleDto(false, null, null);
        }
        return new PublicPageResponse.GoogleDto(true, google.getRating(), google.getReviewUrl());
    }
}
