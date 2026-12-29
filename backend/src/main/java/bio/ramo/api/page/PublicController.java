package bio.ramo.api.page;

import bio.ramo.api.analytics.AnalyticsService;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.common.ClientIp;
import bio.ramo.api.config.AppProperties;
import bio.ramo.api.link.Link;
import bio.ramo.api.link.LinkRepository;
import bio.ramo.api.link.LockCodes;
import bio.ramo.api.page.dto.PublicPageResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/pages")
public class PublicController {

    private final PublicPageService publicPageService;
    private final AnalyticsService analyticsService;
    private final LinkRepository links;
    private final QrService qrService;
    private final VCardService vCardService;
    private final PixBrCodeService pixBrCodeService;
    private final AppProperties props;

    public PublicController(PublicPageService publicPageService, AnalyticsService analyticsService,
                            LinkRepository links, QrService qrService, VCardService vCardService,
                            PixBrCodeService pixBrCodeService, AppProperties props) {
        this.publicPageService = publicPageService;
        this.analyticsService = analyticsService;
        this.links = links;
        this.qrService = qrService;
        this.vCardService = vCardService;
        this.pixBrCodeService = pixBrCodeService;
        this.props = props;
    }

    @GetMapping("/{slug}")
    public PublicPageResponse getPage(@PathVariable String slug) {
        return publicPageService.getBySlug(slug);
    }

    @PostMapping("/{slug}/views")
    public ResponseEntity<Void> registerView(@PathVariable String slug,
                                             @RequestParam(required = false) String origem,
                                             HttpServletRequest request) {
        Page page = publicPageService.requirePublishedPage(slug);
        analyticsService.recordView(page.getId(),
                ClientIp.resolve(request, props.isTrustForwardedHeaders(), props.getTrustedProxies()), request.getHeader("User-Agent"),
                origem);
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/{slug}/links/{linkId}/clicks")
    public ResponseEntity<Void> registerClick(@PathVariable String slug, @PathVariable UUID linkId,
                                              HttpServletRequest request) {
        Page page = publicPageService.requirePublishedPage(slug);
        Link link = links.findByIdAndGroup_Page_Id(linkId, page.getId())
                .orElseThrow(() -> ApiException.notFound("Link não encontrado."));
        // Only count clicks on links that are enabled, clickable and currently
        // within their publish/expire window. A text block has no destination.
        // A product has no URL either, but the click is real — the order button
        // builds the wa.me link client-side — so it counts.
        boolean semDestino = link.getUrl() == null && !"produto".equals(link.getKind());
        if (!link.isEnabled() || semDestino || !link.isVisibleAt(Instant.now())) {
            return ResponseEntity.accepted().build();
        }
        analyticsService.recordClick(page.getId(), link.getId(),
                ClientIp.resolve(request, props.isTrustForwardedHeaders(), props.getTrustedProxies()), request.getHeader("User-Agent"));
        return ResponseEntity.accepted().build();
    }

    public record UnlockRequest(
            @NotBlank(message = "é obrigatório") @Size(max = 32, message = "é longo demais") String code) {}

    public record UnlockResponse(String url) {}

    // Rate limit próprio: RateLimitService.allowUnlock.
    @PostMapping("/{slug}/links/{linkId}/unlock")
    public UnlockResponse unlock(@PathVariable String slug, @PathVariable UUID linkId,
                                 @Valid @RequestBody UnlockRequest req) {
        Page page = publicPageService.requirePublishedPage(slug);
        Link link = links.findByIdAndGroup_Page_Id(linkId, page.getId())
                .filter(l -> l.isEnabled() && l.isVisibleAt(Instant.now()) && l.isLocked())
                .orElseThrow(() -> ApiException.notFound("Link não encontrado."));
        if (!LockCodes.matches(page.getId(), req.code(), link.getLockCodeHash())) {
            throw ApiException.forbidden("Código não confere.");
        }
        return new UnlockResponse(link.getUrl());
    }

    @GetMapping("/{slug}/qr")
    public ResponseEntity<byte[]> qr(@PathVariable String slug,
                                     @RequestParam(defaultValue = "svg") String format) {
        Page page = publicPageService.requirePublishedPage(slug);
        String url = pageUrl(page.getSlug()) + "?o=qr"; // separa as visitas do QR nas métricas
        String fmt = format.toLowerCase();
        if (fmt.equals("png")) {
            byte[] png = qrService.png(url);
            return ResponseEntity.ok()
                    .contentType(MediaType.IMAGE_PNG)
                    .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
                    .body(png);
        }
        if (fmt.equals("svg")) {
            byte[] svg = qrService.svg(url).getBytes(StandardCharsets.UTF_8);
            return ResponseEntity.ok()
                    .contentType(MediaType.valueOf("image/svg+xml"))
                    .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
                    .body(svg);
        }
        throw ApiException.badRequest("Formato inválido. Use svg ou png.");
    }

    @GetMapping("/{slug}/vcard")
    public ResponseEntity<byte[]> vcard(@PathVariable String slug) {
        Page page = publicPageService.requirePublishedPage(slug);
        if (!page.getVcard().isEnabled()) {
            throw ApiException.notFound("Contato não disponível.");
        }
        String vcf = vCardService.build(page, pageUrl(page.getSlug()));
        byte[] body = vcf.getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.status(HttpStatus.OK)
                .contentType(MediaType.valueOf("text/vcard; charset=utf-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + page.getSlug() + ".vcf\"")
                .body(body);
    }

    /** Resposta do BR Code: o "copia e cola" e o QR pronto para exibir. */
    public record PixBrCodeResponse(String payload, String qrSvg) {}

    @GetMapping("/{slug}/pix/brcode")
    public PixBrCodeResponse pixBrCode(@PathVariable String slug,
                                       @RequestParam(required = false) String valor) {
        Page page = publicPageService.requirePublishedPage(slug);
        PixInfo pix = page.getPix();
        if (!pix.isEnabled() || pix.getKey() == null || pix.getKey().isBlank()) {
            // Indistinguível de página inexistente: não revela se a página tem PIX.
            throw ApiException.notFound("Página não encontrada.");
        }
        BigDecimal amount = parseAmount(valor);
        String merchant = pix.getMerchantName() != null && !pix.getMerchantName().isBlank()
                ? pix.getMerchantName()
                : page.getDisplayName();
        String payload = pixBrCodeService.payload(pix.getKeyType(), pix.getKey(), merchant, amount);
        return new PixBrCodeResponse(payload, qrService.svg(payload));
    }

    private static BigDecimal parseAmount(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        BigDecimal amount;
        try {
            amount = new BigDecimal(valor.trim().replace(',', '.'));
        } catch (NumberFormatException e) {
            throw ApiException.badRequest("Valor inválido.");
        }
        // scale > 2: "0.001" arredondaria para um BR Code de R$ 0,00 — rejeita antes.
        if (amount.signum() <= 0 || amount.scale() > 2
                || amount.compareTo(new BigDecimal("99999.99")) > 0) {
            throw ApiException.badRequest("Valor inválido.");
        }
        return amount;
    }

    private String pageUrl(String slug) {
        String base = props.getPublicBaseUrl();
        if (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return base + "/" + slug;
    }
}
