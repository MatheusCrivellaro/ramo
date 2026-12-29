package bio.ramo.api.page.dto;

import java.util.List;

/** Public page payload — mirrors docs/api-contrato.md exactly. */
public record PublicPageResponse(
        String slug,
        String displayName,
        String bio,
        String avatarUrl,
        ThemeDto theme,
        OpenNowDto openNow,
        PixDto pix,
        VCardDto vcard,
        List<SocialDto> social,
        List<GroupDto> groups,
        String seoTitle,
        String seoDescription,
        PauseDto pause,
        GoogleDto google,
        ContactCaptureDto contactCapture,
        /** Mostra o "Feito com Ramo" no rodapé (plano Grátis). */
        boolean branding
) {
    public record ThemeDto(
            String preset,
            String accentColor,
            String buttonShape,
            String fontPair,
            boolean showStem,
            boolean livingTheme,
            String stemStyle,
            String buttonStyle,
            String buttonHover,
            String buttonSize,
            String accentColor2,
            String cardColor,
            String cardTextColor,
            String textColor,
            String avatarShape,
            boolean avatarFrame,
            String namedTheme,
            bio.ramo.api.page.PageBackground background,
            bio.ramo.api.page.PageCover cover,
            bio.ramo.api.page.PageDetails details
    ) {}

    public record OpenNowDto(
            boolean enabled,
            boolean open,
            String label,
            String timezone
    ) {}

    public record PixDto(
            boolean enabled,
            String keyType,
            String key,
            String merchantName,
            List<String> suggestedAmounts
    ) {}

    public record VCardDto(
            boolean enabled,
            String phone,
            String email
    ) {}

    public record SocialDto(
            String platform,
            String url
    ) {}

    public record GroupDto(
            String id,
            String title,
            boolean collapsible,
            String layout,
            List<LinkDto> links
    ) {}

    public record LinkDto(
            String id,
            String title,
            String url,
            String emoji,
            boolean highlighted,
            boolean highlightOnlyWhenOpen,
            String badge,
            String imageUrl,
            String appearance,
            String kind,
            String body,
            Integer priceCents,
            boolean embedEnabled,
            boolean locked,
            String lockHint
    ) {}

    public record PauseDto(
            boolean active,
            String message,
            java.time.LocalDate until
    ) {}

    public record GoogleDto(
            boolean enabled,
            java.math.BigDecimal rating,
            String reviewUrl
    ) {}

    public record ContactCaptureDto(
            boolean enabled
    ) {}
}
