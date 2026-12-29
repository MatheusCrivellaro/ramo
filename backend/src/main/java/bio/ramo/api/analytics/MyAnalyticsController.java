package bio.ramo.api.analytics;

import bio.ramo.api.analytics.dto.AnalyticsResponse;
import bio.ramo.api.billing.PlanService;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.security.CurrentUser;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/my/analytics")
public class MyAnalyticsController {

    private final AnalyticsService analyticsService;
    private final PageRepository pages;

    private final PlanService plans;

    public MyAnalyticsController(AnalyticsService analyticsService, PageRepository pages, PlanService plans) {
        this.plans = plans;
        this.analyticsService = analyticsService;
        this.pages = pages;
    }

    @GetMapping
    public AnalyticsResponse analytics(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate end = (to != null) ? to : LocalDate.now(AnalyticsService.ANALYTICS_ZONE);
        LocalDate start = (from != null) ? from : end.minusDays(29);
        if (start.isAfter(end)) {
            throw ApiException.badRequest("O parâmetro 'from' deve ser anterior a 'to'.");
        }
        UUID pageId = pages.findByUserId(CurrentUser.id())
                .orElseThrow(() -> ApiException.notFound("Página não encontrada."))
                .getId();
        return analyticsService.read(pageId, start, end, plans.planOf(CurrentUser.id()));
    }
}
