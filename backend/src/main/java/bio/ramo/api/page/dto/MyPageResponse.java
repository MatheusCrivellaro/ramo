package bio.ramo.api.page.dto;

import java.util.List;

/** Owner-facing view of the page settings. */
public record MyPageResponse(
        String slug,
        String displayName,
        String bio,
        String avatarUrl,
        boolean published,
        ThemeDto theme,
        OpenNowConfigDto openNow,
        PixDto pix,
        VCardDto vcard,
        List<SocialDto> social,
        List<HoursDto> hours,
        String seoTitle,
        String seoDescription,
        PauseDto pause,
        GoogleDto google,
        ContactCaptureDto contactCapture
) {
    public record ThemeDto(
            String preset, String accentColor, String buttonShape, String fontPair,
            boolean showStem, boolean livingTheme,
            String stemStyle, String buttonStyle, String buttonHover, String buttonSize,
            String accentColor2, String cardColor, String cardTextColor, String textColor,
            String avatarShape, boolean avatarFrame, String namedTheme,
            bio.ramo.api.page.PageBackground background, bio.ramo.api.page.PageCover cover,
            bio.ramo.api.page.PageDetails details) {}
    public record OpenNowConfigDto(boolean enabled, String timezone) {}
    public record PixDto(boolean enabled, String keyType, String key, String merchantName,
            List<String> suggestedAmounts) {}
    public record VCardDto(boolean enabled, String phone, String email) {}
    public record SocialDto(String platform, String url) {}
    public record HoursDto(int dayOfWeek, String opensAt, String closesAt) {}
    public record PauseDto(boolean enabled, String message, java.time.LocalDate until) {}
    public record GoogleDto(boolean enabled, java.math.BigDecimal rating, String reviewUrl) {}
    public record ContactCaptureDto(boolean enabled) {}
}
