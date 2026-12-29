package bio.ramo.api.page;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.common.Urls;
import bio.ramo.api.page.dto.MyPageResponse;
import bio.ramo.api.page.dto.MyPageResponse.HoursDto;
import bio.ramo.api.page.dto.MyPageResponse.OpenNowConfigDto;
import bio.ramo.api.page.dto.MyPageResponse.PixDto;
import bio.ramo.api.page.dto.MyPageResponse.SocialDto;
import bio.ramo.api.page.dto.MyPageResponse.ThemeDto;
import bio.ramo.api.page.dto.MyPageResponse.VCardDto;
import bio.ramo.api.page.dto.UpdateHoursRequest;
import bio.ramo.api.page.dto.UpdatePageRequest;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PageService {

    private final PageRepository pages;
    private final BusinessHoursRepository hoursRepo;

    public PageService(PageRepository pages, BusinessHoursRepository hoursRepo) {
        this.pages = pages;
        this.hoursRepo = hoursRepo;
    }

    @Transactional(readOnly = true)
    public MyPageResponse getMyPage(UUID userId) {
        return toResponse(requireOwnPage(userId));
    }

    @Transactional
    public MyPageResponse updateMyPage(UUID userId, UpdatePageRequest req) {
        Page page = requireOwnPage(userId);

        if (req.displayName() != null && !req.displayName().isBlank()) {
            page.setDisplayName(req.displayName().trim());
        }
        if (req.bio() != null) {
            page.setBio(req.bio());
        }
        if (req.avatarUrl() != null) {
            page.setAvatarUrl(req.avatarUrl().isBlank() ? null : req.avatarUrl());
        }
        if (req.published() != null) {
            page.setPublished(req.published());
        }
        applyTheme(page, req.theme());
        applyOpenNow(page, req.openNow());
        applyPix(page, req.pix());
        applyVCard(page, req.vcard());
        applySocial(page, req.social());
        applyPause(page, req.pause());
        applyGoogle(page, req.google());
        applyContactCapture(page, req.contactCapture());

        // Guardado em qualquer plano; aplicado na página pública só a partir do Pro.
        if (req.seoTitle() != null) {
            page.setSeoTitle(blankToNull(req.seoTitle()));
        }
        if (req.seoDescription() != null) {
            page.setSeoDescription(blankToNull(req.seoDescription()));
        }

        return toResponse(page);
    }

    @Transactional
    public MyPageResponse updateHours(UUID userId, UpdateHoursRequest req) {
        Page page = requireOwnPage(userId);
        hoursRepo.deleteByPage_Id(page.getId());
        page.getHours().clear();
        for (var h : req.hours()) {
            LocalTime opens = LocalTime.parse(h.opensAt());
            LocalTime closes = LocalTime.parse(h.closesAt());
            // Fechar exatamente à meia-noite (00:00) é fim-de-dia (24:00), não janela vazia.
            boolean valid = closes.isAfter(opens)
                    || (closes.equals(LocalTime.MIDNIGHT) && !opens.equals(LocalTime.MIDNIGHT));
            if (!valid) {
                throw ApiException.badRequest(
                        "O horário de fechamento deve ser depois do de abertura (dia " + h.dayOfWeek() + ").");
            }
            page.getHours().add(new BusinessHours(page, h.dayOfWeek(), opens, closes));
        }
        return toResponse(page);
    }

    private Page requireOwnPage(UUID userId) {
        return pages.findByUserId(userId)
                .orElseThrow(() -> ApiException.notFound("Página não encontrada."));
    }

    private static final Pattern HEX = Pattern.compile("^#[0-9a-fA-F]{6}$");
    private static final Set<Integer> ANGULOS = Set.of(0, 45, 90, 135, 180, 225, 270, 315);
    private static final Set<String> BG_TYPES =
            Set.of("solido", "degrade", "degrade-custom", "textura", "botanico", "animado", "imagem");
    private static final Set<String> COVER_TYPES = Set.of("cor", "degrade", "estampa", "imagem", "toldo");

    private void applyTheme(Page page, UpdatePageRequest.ThemeInput t) {
        if (t == null) return;
        Theme theme = page.getTheme();
        if (t.preset() != null) theme.setPreset(t.preset());
        if (t.accentColor() != null) theme.setAccentColor(t.accentColor());
        if (t.buttonShape() != null) theme.setButtonShape(t.buttonShape());
        if (t.fontPair() != null) theme.setFontPair(t.fontPair());
        if (t.showStem() != null) theme.setShowStem(t.showStem());
        if (t.livingTheme() != null) theme.setLivingTheme(t.livingTheme());
        if (t.stemStyle() != null) theme.setStemStyle(blankToNull(t.stemStyle()));
        if (t.buttonStyle() != null) theme.setButtonStyle(t.buttonStyle());
        if (t.buttonHover() != null) theme.setButtonHover(t.buttonHover());
        if (t.buttonSize() != null) theme.setButtonSize(t.buttonSize());
        if (t.accentColor2() != null) theme.setAccentColor2(blankToNull(t.accentColor2()));
        if (t.cardColor() != null) theme.setCardColor(blankToNull(t.cardColor()));
        if (t.cardTextColor() != null) theme.setCardTextColor(blankToNull(t.cardTextColor()));
        if (t.textColor() != null) theme.setTextColor(blankToNull(t.textColor()));
        if (t.avatarShape() != null) theme.setAvatarShape(t.avatarShape());
        if (t.avatarFrame() != null) theme.setAvatarFrame(t.avatarFrame());
        if (t.namedTheme() != null) {
            theme.setNamedTheme(t.namedTheme().isBlank() ? null : t.namedTheme().trim());
        }
        // background/cover: JsonNullable => omitido (não presente) deixa inalterado;
        // null explícito limpa; objeto substitui por inteiro (sem merge).
        if (t.background() != null && t.background().isPresent()) {
            theme.setBackground(toBackground(t.background().get()));
        }
        if (t.cover() != null && t.cover().isPresent()) {
            theme.setCover(toCover(t.cover().get()));
        }
        if (t.details() != null && t.details().isPresent()) {
            theme.setDetails(toDetails(t.details().get()));
        }
    }

    private PageBackground toBackground(UpdatePageRequest.ThemeInput.BackgroundInput b) {
        if (b == null) return null; // JsonNullable.of(null) => limpar
        if (b.type() == null || !BG_TYPES.contains(b.type())) {
            throw ApiException.badRequest("Tipo de fundo inválido.");
        }
        requireHexIfPresent(b.cor());
        requireSafeUrlIfPresent(b.imagemUrl());
        if (b.cores() != null) {
            if (b.cores().size() < 2 || b.cores().size() > 3) {
                throw ApiException.badRequest("O degradê precisa de 2 ou 3 cores.");
            }
            for (String c : b.cores()) requireHex(c);
        }
        validateDirecao(b.direcao());
        if (b.estilo() != null) {
            Set<String> validos = ThemeCatalog.estilosFor(b.type());
            if (validos == null || !validos.contains(b.estilo())) {
                throw ApiException.badRequest("Estilo de fundo inválido para o tipo selecionado.");
            }
        }
        if (b.veu() != null && (b.veu() < 45 || b.veu() > 70)) {
            throw ApiException.badRequest("O véu deve estar entre 45 e 70.");
        }
        return new PageBackground(b.type(), b.cor(), b.estilo(), b.cores(), b.direcao(),
                b.imagemUrl(), b.veu());
    }

    private PageCover toCover(UpdatePageRequest.ThemeInput.CoverInput c) {
        if (c == null) return null;
        if (c.type() == null || !COVER_TYPES.contains(c.type())) {
            throw ApiException.badRequest("Tipo de capa inválido.");
        }
        requireHexIfPresent(c.cor());
        requireSafeUrlIfPresent(c.imagemUrl());
        if (c.cores() != null) {
            if (c.cores().size() != 2) {
                throw ApiException.badRequest("A capa precisa de exatamente 2 cores.");
            }
            for (String x : c.cores()) requireHex(x);
        }
        if (c.estilo() != null && !("estampa".equals(c.type()) && ThemeCatalog.ESTAMPAS.contains(c.estilo()))) {
            throw ApiException.badRequest("Estampa inválida para o banner.");
        }
        String texto = c.texto() == null || c.texto().isBlank() ? null : c.texto().trim();
        return new PageCover(c.type(), c.cor(), c.cores(), c.imagemUrl(), c.estilo(), c.altura(), c.forma(),
                c.foco(), c.veu(), c.avatar(), texto);
    }

    private static PageDetails toDetails(UpdatePageRequest.ThemeInput.DetailsInput d) {
        if (d == null) return null;
        return new PageDetails(d.nameSize(), d.nameCase(), d.nameColor(), d.align(), d.avatarSize(), d.buttonText(),
                d.buttonArrow(), d.spacing(), d.socialStyle(), d.socialPosition(), d.entrance());
    }

    private void validateDirecao(Object direcao) {
        if (direcao == null) return;
        if (direcao instanceof Number n && ANGULOS.contains(n.intValue())) return;
        if ("radial".equals(direcao)) return;
        throw ApiException.badRequest("Direção de degradê inválida.");
    }

    /** PATCH: string em branco é o sinal de "limpar" para os escalares livres do tema. */
    private static String blankToNull(String s) {
        return s.isBlank() ? null : s;
    }

    private void requireHex(String c) {
        if (c == null || !HEX.matcher(c).matches()) {
            throw ApiException.badRequest("Cor inválida.");
        }
    }

    private void requireHexIfPresent(String c) {
        if (c != null) requireHex(c);
    }

    private void requireSafeUrlIfPresent(String url) {
        if (url != null && !url.isBlank() && !Urls.isSafeHttpUrl(url)) {
            throw ApiException.badRequest("A URL da imagem deve começar com http:// ou https://.");
        }
    }

    private void applyOpenNow(Page page, UpdatePageRequest.OpenNowInput o) {
        if (o == null) return;
        OpenNowConfig cfg = page.getOpenNow();
        if (o.enabled() != null) cfg.setEnabled(o.enabled());
        if (o.timezone() != null) {
            try {
                ZoneId.of(o.timezone());
            } catch (Exception e) {
                throw ApiException.badRequest("Fuso horário inválido.");
            }
            cfg.setTimezone(o.timezone());
        }
    }

    private static final Set<String> PIX_KEY_TYPES = Set.of("CPF", "CNPJ", "EMAIL", "TELEFONE", "ALEATORIA");
    private static final Pattern PIX_AMOUNT = Pattern.compile("\\d{1,7}(\\.\\d{1,2})?");
    private static final Pattern PIX_UUID =
            Pattern.compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");
    // ASCII e máx. 77 chars: é o que o DICT aceita — e não-ASCII/longa corromperia
    // o TLV do BR Code (len em chars vs bytes; campo 26 estoura 2 dígitos).
    private static final Pattern PIX_EMAIL =
            Pattern.compile("[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}");

    private void applyPix(Page page, UpdatePageRequest.PixInput p) {
        if (p == null) return;
        PixInfo pix = page.getPix();
        if (p.enabled() != null) pix.setEnabled(p.enabled());
        if (p.keyType() != null) pix.setKeyType(canonicalPixKeyType(p.keyType()));
        if (p.key() != null) pix.setKey(blankToNull(p.key().trim()));
        if (p.merchantName() != null) pix.setMerchantName(blankToNull(p.merchantName()));
        if (p.suggestedAmounts() != null) pix.setSuggestedAmounts(toAmountsCsv(p.suggestedAmounts()));
        if (pix.isEnabled()) validatePixKey(pix.getKeyType(), pix.getKey());
    }

    /** Canonicaliza para CPF|CNPJ|EMAIL|TELEFONE|ALEATORIA (aceita legado "Aleatória", "Email"...). */
    private static String canonicalPixKeyType(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String canonical = Normalizer.normalize(raw.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toUpperCase(Locale.ROOT);
        if (!PIX_KEY_TYPES.contains(canonical)) {
            throw ApiException.badRequest("Tipo de chave PIX inválido.");
        }
        return canonical;
    }

    /** Chave é validada contra o tipo sempre que o PIX fica/permanece habilitado (finding F da auditoria). */
    private static void validatePixKey(String keyType, String key) {
        if (keyType == null || key == null || key.isBlank()) {
            throw ApiException.badRequest("Informe o tipo e a chave PIX para habilitar o PIX.");
        }
        String canonical = canonicalPixKeyType(keyType);
        String digits = key.replaceAll("\\D", "");
        boolean ok = switch (canonical) {
            case "CPF" -> digits.length() == 11;
            case "CNPJ" -> digits.length() == 14;
            case "TELEFONE" -> digits.length() >= 10 && digits.length() <= 13;
            case "EMAIL" -> key.trim().length() <= 77 && PIX_EMAIL.matcher(key.trim()).matches();
            case "ALEATORIA" -> PIX_UUID.matcher(key.trim()).matches();
            default -> false;
        };
        if (!ok) {
            throw ApiException.badRequest("A chave PIX não confere com o tipo selecionado.");
        }
    }

    /** Normaliza sugestões para CSV "10.00,25.50"; lista vazia limpa (null). */
    private static String toAmountsCsv(List<String> amounts) {
        List<String> cleaned = amounts.stream()
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .toList();
        if (cleaned.isEmpty()) return null;
        return cleaned.stream()
                .map(s -> {
                    if (!PIX_AMOUNT.matcher(s).matches() || new BigDecimal(s).signum() <= 0) {
                        throw ApiException.badRequest("Sugestão de valor inválida. Use números como 10.00.");
                    }
                    return new BigDecimal(s).setScale(2, RoundingMode.HALF_UP).toPlainString();
                })
                .collect(Collectors.joining(","));
    }

    private void applyVCard(Page page, UpdatePageRequest.VCardInput v) {
        if (v == null) return;
        VCardInfo vcard = page.getVcard();
        if (v.enabled() != null) vcard.setEnabled(v.enabled());
        if (v.phone() != null) vcard.setPhone(v.phone());
        if (v.email() != null) vcard.setEmail(v.email());
    }

    private void applyPause(Page page, UpdatePageRequest.PauseInput p) {
        if (p == null) return;
        PauseInfo pause = page.getPause();
        if (p.enabled() != null) pause.setEnabled(p.enabled());
        if (p.message() != null) pause.setMessage(blankToNull(p.message()));
        // JsonNullable: omitido mantém; null explícito limpa; valor substitui.
        if (p.until() != null && p.until().isPresent()) pause.setUntil(p.until().get());
    }

    private void applyGoogle(Page page, UpdatePageRequest.GoogleInput g) {
        if (g == null) return;
        GoogleReviewInfo google = page.getGoogle();
        if (g.enabled() != null) google.setEnabled(g.enabled());
        if (g.rating() != null && g.rating().isPresent()) {
            google.setRating(normalizeRating(g.rating().get()));
        }
        if (g.reviewUrl() != null) {
            String url = blankToNull(g.reviewUrl());
            // Barreira dupla (invariante do projeto): @SafeUrl no DTO + checagem no service.
            if (url != null && !bio.ramo.api.common.Urls.isSafeHttpUrl(url)) {
                throw ApiException.badRequest("A URL deve começar com http:// ou https://.");
            }
            google.setReviewUrl(url);
        }
        if (google.isEnabled() && (google.getRating() == null || google.getReviewUrl() == null)) {
            throw ApiException.badRequest("Informe a nota e o link do seu perfil no Google.");
        }
    }

    private void applyContactCapture(Page page, UpdatePageRequest.ContactCaptureInput c) {
        if (c == null) return;
        if (c.enabled() != null) page.setContactCaptureEnabled(c.enabled());
    }

    /** Nota 0–5, arredondada para uma casa (espelha o NUMERIC(2,1) do banco). */
    private static java.math.BigDecimal normalizeRating(java.math.BigDecimal rating) {
        if (rating == null) return null;
        if (rating.compareTo(java.math.BigDecimal.ZERO) < 0
                || rating.compareTo(new java.math.BigDecimal("5")) > 0) {
            throw ApiException.badRequest("A nota deve estar entre 0 e 5.");
        }
        return rating.setScale(1, java.math.RoundingMode.HALF_UP);
    }

    private void applySocial(Page page, java.util.List<UpdatePageRequest.SocialInput> socials) {
        if (socials == null) return; // absent = leave unchanged
        page.getSocials().clear();
        int i = 0;
        for (var s : socials) {
            if (s.platform() == null || s.url() == null) continue;
            page.getSocials().add(new SocialLink(page, s.platform(), s.url(), i++));
        }
    }

    private MyPageResponse toResponse(Page page) {
        Theme t = page.getTheme();
        var themeDto = new ThemeDto(
                t.getPreset(), t.getAccentColor(), t.getButtonShape(), t.getFontPair(),
                t.isShowStem(), t.isLivingTheme(),
                t.getStemStyle(), t.getButtonStyle(), t.getButtonHover(), t.getButtonSize(),
                t.getAccentColor2(), t.getCardColor(), t.getCardTextColor(), t.getTextColor(),
                t.getAvatarShape(), t.isAvatarFrame(), t.getNamedTheme(),
                t.getBackground(), t.getCover(), t.getDetails());
        var openNowDto = new OpenNowConfigDto(page.getOpenNow().isEnabled(), page.getOpenNow().getTimezone());
        var pixDto = new PixDto(page.getPix().isEnabled(), page.getPix().getKeyType(),
                page.getPix().getKey(), page.getPix().getMerchantName(), page.getPix().suggestedAmountsList());
        var vcardDto = new VCardDto(page.getVcard().isEnabled(), page.getVcard().getPhone(),
                page.getVcard().getEmail());
        var social = page.getSocials().stream()
                .map(s -> new SocialDto(s.getPlatform(), s.getUrl())).toList();
        var hours = page.getHours().stream()
                .map(h -> new HoursDto(h.getDayOfWeek(), h.getOpensAt().toString(), h.getClosesAt().toString()))
                .toList();
        var pauseDto = new MyPageResponse.PauseDto(page.getPause().isEnabled(), page.getPause().getMessage(),
                page.getPause().getUntil());
        var googleDto = new MyPageResponse.GoogleDto(page.getGoogle().isEnabled(), page.getGoogle().getRating(),
                page.getGoogle().getReviewUrl());
        return new MyPageResponse(page.getSlug(), page.getDisplayName(), page.getBio(),
                page.getAvatarUrl(), page.isPublished(), themeDto, openNowDto, pixDto, vcardDto, social, hours,
                page.getSeoTitle(), page.getSeoDescription(), pauseDto, googleDto,
                new MyPageResponse.ContactCaptureDto(page.isContactCaptureEnabled()));
    }
}
