package bio.ramo.api.analytics;

import bio.ramo.api.analytics.dto.AnalyticsResponse;
import bio.ramo.api.analytics.dto.AnalyticsResponse.ClickPoint;
import bio.ramo.api.analytics.dto.AnalyticsResponse.SourcePoint;
import bio.ramo.api.analytics.dto.AnalyticsResponse.Totals;
import bio.ramo.api.analytics.dto.AnalyticsResponse.ViewPoint;
import bio.ramo.api.billing.Plan;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AnalyticsService {

    /** Analytics days are bucketed in this business zone, not the JVM default (UTC in prod). */
    static final ZoneId ANALYTICS_ZONE = ZoneId.of("America/Sao_Paulo");

    private final ViewEventRepository views;
    private final ClickEventRepository clicks;
    private final VisitorHashService hashService;
    private final Clock clock;

    public AnalyticsService(ViewEventRepository views, ClickEventRepository clicks,
                            VisitorHashService hashService, Clock clock) {
        this.views = views;
        this.clicks = clicks;
        this.hashService = hashService;
        this.clock = clock;
    }

    // No @Transactional here on purpose: saveAndFlush runs in the repository's own
    // transaction, so a concurrent-duplicate constraint violation is thrown HERE
    // (inside the try) and swallowed — not deferred to a commit outside the try,
    // which would escape as an uncaught 500.
    public void recordView(UUID pageId, String ip, String userAgent, String source) {
        LocalDate day = LocalDate.ofInstant(clock.instant(), ANALYTICS_ZONE);
        String hash = hashService.hash(ip, userAgent, day);
        if (views.existsByPageIdAndDayAndVisitorHash(pageId, day, hash)) {
            return;
        }
        try {
            views.saveAndFlush(new ViewEvent(pageId, day, hash, VisitSource.normalize(source)));
        } catch (DataIntegrityViolationException race) {
            // Concurrent duplicate — dedup already satisfied, ignore.
        }
    }

    public void recordClick(UUID pageId, UUID linkId, String ip, String userAgent) {
        LocalDate day = LocalDate.ofInstant(clock.instant(), ANALYTICS_ZONE);
        String hash = hashService.hash(ip, userAgent, day);
        if (clicks.existsByLinkIdAndDayAndVisitorHash(linkId, day, hash)) {
            return;
        }
        try {
            clicks.saveAndFlush(new ClickEvent(pageId, linkId, day, hash));
        } catch (DataIntegrityViolationException race) {
            // Concurrent duplicate — ignore.
        }
    }

    @Transactional(readOnly = true)
    public AnalyticsResponse read(UUID pageId, LocalDate requestedFrom, LocalDate to, Plan plan) {
        LocalDate oldest = LocalDate.ofInstant(clock.instant(), ANALYTICS_ZONE).minusDays(plan.metricsDays() - 1L);
        LocalDate from = requestedFrom.isBefore(oldest) ? oldest : requestedFrom;
        List<ViewPoint> viewPoints = views.countByDay(pageId, from, to).stream()
                .map(v -> new ViewPoint(v.getDay(), v.getCount()))
                .toList();
        List<ClickPoint> clickPoints = clicks.countByDayAndLink(pageId, from, to).stream()
                .map(c -> new ClickPoint(c.getDay(), c.getLinkId().toString(), c.getCount()))
                .toList();
        if (!plan.isPaid()) {
            return new AnalyticsResponse(viewPoints, clickPoints, from, to, plan.metricsDays(), List.of(), null);
        }
        long length = Math.max(1, ChronoUnit.DAYS.between(from, to) + 1);
        LocalDate prevTo = from.minusDays(1);
        LocalDate prevFrom = from.minusDays(length);
        return new AnalyticsResponse(viewPoints, clickPoints, from, to, plan.metricsDays(),
                views.countBySource(pageId, from, to).stream()
                        .map(s -> new SourcePoint(s.getSource(), s.getCount())).toList(),
                new Totals(views.countByPageIdAndDayBetween(pageId, prevFrom, prevTo),
                        clicks.countByPageIdAndDayBetween(pageId, prevFrom, prevTo)));
    }
}
