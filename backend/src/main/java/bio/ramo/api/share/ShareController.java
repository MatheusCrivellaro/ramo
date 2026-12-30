package bio.ramo.api.share;

import bio.ramo.api.billing.PlanService;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.config.AppProperties;
import bio.ramo.api.domain.DomainService;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PublicPageService;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.HtmlUtils;

/**
 * Robôs de prévia (WhatsApp, Instagram, Facebook...) não executam JavaScript, então não veriam o
 * título da página. O proxy manda só esses robôs para cá; gente de verdade recebe a SPA.
 */
@RestController
@RequestMapping("/api/v1/public/share")
public class ShareController {

    private final PublicPageService pages;
    private final PlanService plans;
    private final DomainService domains;
    private final ShareImageService images;
    private final String base;

    public ShareController(PublicPageService pages, PlanService plans, DomainService domains,
                           ShareImageService images, AppProperties props) {
        this.pages = pages;
        this.plans = plans;
        this.domains = domains;
        this.images = images;
        String b = props.getPublicBaseUrl();
        this.base = b.endsWith("/") ? b.substring(0, b.length() - 1) : b;
    }

    @GetMapping("/{slug}")
    public ResponseEntity<byte[]> bySlug(@PathVariable String slug) {
        Page page = pages.requirePublishedPage(slug);
        return html(page, base + "/" + page.getSlug());
    }

    /** Domínio próprio: o proxy só conhece o host. */
    @GetMapping
    public ResponseEntity<byte[]> byHost(@RequestParam String host) {
        var served = domains.servedBy(host).orElseThrow(() -> ApiException.notFound("Página não encontrada."));
        return html(pages.requirePublishedPage(served.slug()), "https://" + served.host());
    }

    @GetMapping("/{slug}/imagem.png")
    public ResponseEntity<byte[]> image(@PathVariable String slug) {
        Page page = pages.requirePublishedPage(slug);
        String address = base.replaceFirst("^https?://", "") + "/" + page.getSlug();
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG)
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=3600")
                .body(images.render(page, address));
    }

    private ResponseEntity<byte[]> html(Page page, String url) {
        boolean paid = plans.planOf(page.getUserId()).isPaid();
        String title = esc(paid && filled(page.getSeoTitle()) ? page.getSeoTitle() : page.getDisplayName());
        String description = esc(paid && filled(page.getSeoDescription()) ? page.getSeoDescription()
                : filled(page.getBio()) ? page.getBio() : "Links, horário e contato de " + page.getDisplayName() + ".");
        String image = esc(base + "/api/v1/public/share/" + page.getSlug() + "/imagem.png");
        String body = """
                <!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>%1$s</title>
                <meta name="description" content="%2$s">
                <link rel="canonical" href="%3$s">
                <meta property="og:type" content="website"><meta property="og:locale" content="pt_BR">
                <meta property="og:title" content="%1$s"><meta property="og:description" content="%2$s">
                <meta property="og:url" content="%3$s"><meta property="og:image" content="%4$s">
                <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
                <meta name="twitter:card" content="summary_large_image">
                </head><body><h1>%1$s</h1><p>%2$s</p><a href="%3$s">%3$s</a></body></html>"""
                .formatted(title, description, esc(url), image);
        return ResponseEntity.ok().contentType(new MediaType("text", "html", StandardCharsets.UTF_8))
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=300")
                .body(body.getBytes(StandardCharsets.UTF_8));
    }

    private static boolean filled(String s) { return s != null && !s.isBlank(); }

    private static String esc(String s) { return HtmlUtils.htmlEscape(s, "UTF-8"); }
}
