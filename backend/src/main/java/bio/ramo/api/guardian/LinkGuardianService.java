package bio.ramo.api.guardian;

import bio.ramo.api.config.AppProperties;
import bio.ramo.api.link.HealthStatus;
import bio.ramo.api.link.LinkRepository;
import bio.ramo.api.link.LinkRepository.CheckTarget;
import bio.ramo.api.mail.OwnerAlerts;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * Periodically checks links on published pages and records OK/BROKEN. Broken
 * links are only surfaced to the owner — never to visitors.
 */
@Service
public class LinkGuardianService {

    private static final Logger log = LoggerFactory.getLogger(LinkGuardianService.class);

    private final LinkRepository links;
    private final SsrfGuard ssrfGuard;
    private final AppProperties props;
    private final HttpClient httpClient;

    private final OwnerAlerts alerts;

    public LinkGuardianService(LinkRepository links, SsrfGuard ssrfGuard, AppProperties props, OwnerAlerts alerts) {
        this.alerts = alerts;
        this.links = links;
        this.ssrfGuard = ssrfGuard;
        this.props = props;
        // Never follow redirects: the SsrfGuard only validates the original URL, so a
        // 3xx to 127.0.0.1 / 169.254.169.254 / private hosts would bypass it. For a
        // health check a redirect (3xx) already means the link is alive, so we don't
        // need to follow it.
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(props.getGuardian().getTimeoutMs()))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
    }

    /** Runs every 6 hours (and once ~30s after startup). */
    @Scheduled(initialDelay = 30_000, fixedRate = 6 * 60 * 60 * 1000)
    public void checkAll() {
        if (!props.getGuardian().isEnabled()) {
            return;
        }
        List<CheckTarget> all = links.findAllToCheck();
        log.info("Guardião: checando {} links", all.size());
        Map<UUID, List<String>> newlyBroken = new ConcurrentHashMap<>();
        // Em paralelo: um a um, alguns milhares de links lentos não caberiam na janela de 6 horas.
        try (var pool = Executors.newFixedThreadPool(12)) {
            for (CheckTarget link : all) {
                pool.submit(() -> {
                    // Não anote checkAll() com @Transactional: manteria uma transação aberta
                    // durante todas as chamadas HTTP. O update é feito direto no repositório
                    // (ver LinkRepository.updateHealth), cada um na sua transação curta.
                    HealthStatus status = checkTwice(link.getUrl());
                    links.updateHealth(link.getId(), status, Instant.now());
                    if (status == HealthStatus.BROKEN && link.getStatus() != HealthStatus.BROKEN) {
                        newlyBroken.computeIfAbsent(link.getPageId(), k -> new CopyOnWriteArrayList<>())
                                .add(link.getTitle());
                    }
                });
            }
        }
        newlyBroken.forEach(alerts::linksBroke);
    }

    /** Uma oscilação do site de destino não merece alarme: só é quebrado se falhar duas vezes. */
    private HealthStatus checkTwice(String url) {
        HealthStatus first = check(url);
        if (first == HealthStatus.OK || !ssrfGuard.isSafeToFetch(url)) return first;
        try {
            Thread.sleep(5_000);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return HealthStatus.OK;
        }
        return check(url);
    }

    /** Performs a bounded HEAD (falling back to GET) check, SSRF-guarded. */
    public HealthStatus check(String url) {
        if (!ssrfGuard.isSafeToFetch(url)) {
            return HealthStatus.BROKEN;
        }
        Duration timeout = Duration.ofMillis(props.getGuardian().getTimeoutMs());
        try {
            HttpRequest head = HttpRequest.newBuilder(URI.create(url))
                    .method("HEAD", HttpRequest.BodyPublishers.noBody())
                    .timeout(timeout)
                    .header("User-Agent", "RamoGuardian/1.0")
                    .build();
            HttpResponse<Void> res = httpClient.send(head, HttpResponse.BodyHandlers.discarding());
            int code = res.statusCode();
            // Some servers reject the HEAD method itself (405/501); retry with a
            // lightweight GET to learn the real status.
            if (code == 405 || code == 501) {
                return checkWithGet(url, timeout);
            }
            return classify(code);
        } catch (Exception e) {
            return checkWithGet(url, timeout);
        }
    }

    private HealthStatus checkWithGet(String url, Duration timeout) {
        try {
            HttpRequest get = HttpRequest.newBuilder(URI.create(url))
                    .GET()
                    .timeout(timeout)
                    .header("User-Agent", "RamoGuardian/1.0")
                    .build();
            // Fecha sem ler o corpo: "discarding" baixaria um arquivo de qualquer tamanho até o fim.
            HttpResponse<InputStream> res = httpClient.send(get, HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream body = res.body()) {
                return classify(res.statusCode());
            }
        } catch (Exception e) {
            return HealthStatus.BROKEN;
        }
    }

    /**
     * Maps an HTTP status to a health verdict. Auth/anti-bot/rate-limit responses
     * (401/403/429) mean the host is alive and the resource exists — it just
     * refused our automated client — so they are NOT counted as broken. A false
     * "broken" on Instagram/iFood/Cloudflare erodes the owner's trust more than a
     * rare false "ok" on a genuinely forbidden resource.
     */
    static HealthStatus classify(int code) {
        if (code >= 200 && code < 400) {
            return HealthStatus.OK;
        }
        if (code == 401 || code == 403 || code == 429) {
            return HealthStatus.OK;
        }
        return HealthStatus.BROKEN;
    }
}
