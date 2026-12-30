package bio.ramo.api.domain;

import bio.ramo.api.auth.Tokens;
import bio.ramo.api.billing.PlanService;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.config.AppProperties;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import java.net.URI;
import java.util.Collections;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Domínio próprio (Negócios). O dono publica um TXT com o código do pedido dele (prova de posse) e
 * aponta o DNS para o nosso servidor; daí em diante o Caddy emite o certificado na 1ª visita.
 * Só apontar não basta: um domínio de outra pessoa que já aponta para cá poderia ser tomado.
 */
@Service
public class DomainService {

    private static final Pattern HOST = Pattern.compile(
            "^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$");
    private final CustomDomainRepository domains;
    private final PageRepository pages;
    private final PlanService plans;
    private final HostResolver resolver;
    private final String siteHost;

    public DomainService(CustomDomainRepository domains, PageRepository pages, PlanService plans,
                         HostResolver resolver, AppProperties props) {
        this.domains = domains;
        this.pages = pages;
        this.plans = plans;
        this.resolver = resolver;
        this.siteHost = URI.create(props.getPublicBaseUrl()).getHost();
    }

    public record DomainView(String host, boolean verified, String target, String txtName, String txtValue) {}
    /** Host na forma canônica (nunca o texto cru da requisição) e o slug que ele serve. */
    public record Served(String host, String slug) {}

    @Transactional(readOnly = true)
    public DomainView get(UUID userId) {
        return view(domains.findByPageId(ownPage(userId).getId()).orElse(null));
    }

    @Transactional
    public DomainView set(UUID userId, String rawHost) {
        plans.requireBusiness(userId, "Domínio próprio faz parte do plano Negócios.");
        String host = normalize(rawHost);
        if (!HOST.matcher(host).matches()) {
            throw ApiException.badRequest("Escreva só o domínio, como links.seunegocio.com.br.");
        }
        if (host.equals(siteHost) || host.endsWith("." + siteHost)) {
            throw ApiException.badRequest("Use um domínio seu, não um endereço do Ramo.");
        }
        Page page = ownPage(userId);
        CustomDomain mine = domains.findByPageId(page.getId()).orElse(null);
        if (mine != null && mine.getHost().equals(host)) return view(mine);
        if (mine != null) domains.delete(mine);
        domains.flush();
        return view(domains.save(new CustomDomain(page.getId(), host, Tokens.generateOpaque().substring(0, 32))));
    }

    @Transactional
    public DomainView verify(UUID userId) {
        plans.requireBusiness(userId, "Domínio próprio faz parte do plano Negócios.");
        CustomDomain d = domains.findByPageId(ownPage(userId).getId())
                .orElseThrow(() -> ApiException.notFound("Cadastre um domínio primeiro."));
        if (!resolver.txt(txtName(d.getHost())).contains(d.getToken())) {
            throw ApiException.badRequest("Ainda não encontramos o registro TXT " + txtName(d.getHost())
                    + ". A mudança de DNS pode levar algumas horas; tente mais tarde.");
        }
        var theirs = resolver.resolve(d.getHost());
        if (theirs.isEmpty() || Collections.disjoint(theirs, resolver.resolve(siteHost))) {
            throw ApiException.badRequest("O TXT está certo, mas o domínio ainda não aponta para o Ramo. "
                    + "A mudança de DNS pode levar algumas horas; tente mais tarde.");
        }
        // Quem controla o DNS hoje fica com o domínio, mesmo que outra conta já o tivesse verificado.
        for (CustomDomain other : domains.findByHostAndVerifiedTrue(d.getHost())) {
            if (!other.getId().equals(d.getId())) domains.delete(other);
        }
        d.setVerified(true);
        return view(domains.save(d));
    }

    @Transactional
    public void remove(UUID userId) {
        domains.findByPageId(ownPage(userId).getId()).ifPresent(domains::delete);
    }

    /** Página servida por um host, se verificado, publicada e com o plano em dia. */
    @Transactional(readOnly = true)
    public Optional<Served> servedBy(String rawHost) {
        String host = normalize(rawHost);
        return domains.findByHostAndVerifiedTrue(host).stream().findFirst()
                .flatMap(d -> pages.findById(d.getPageId()))
                .filter(Page::isPublished)
                .filter(p -> plans.planOf(p.getUserId()).isBusiness())
                .map(p -> new Served(host, p.getSlug()));
    }

    private Page ownPage(UUID userId) {
        return pages.findByUserId(userId).orElseThrow(() -> ApiException.notFound("Página não encontrada."));
    }

    private DomainView view(CustomDomain d) {
        return d == null ? new DomainView(null, false, siteHost, null, null)
                : new DomainView(d.getHost(), d.isVerified(), siteHost, txtName(d.getHost()), d.getToken());
    }

    private static String txtName(String host) { return "_ramo." + host; }

    private static String normalize(String raw) {
        String h = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        h = h.replaceFirst("^https?://", "").replaceFirst("[/:?#].*$", "");
        return h.endsWith(".") ? h.substring(0, h.length() - 1) : h;
    }
}
