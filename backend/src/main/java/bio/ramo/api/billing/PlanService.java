package bio.ramo.api.billing;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.config.AppProperties;
import java.time.Instant;
import java.util.Comparator;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Responde "qual plano vale agora para este dono". Sempre calculado das assinaturas, nunca cacheado. */
@Service
public class PlanService {

    private final SubscriptionRepository subscriptions;
    private final AppProperties props;

    public PlanService(SubscriptionRepository subscriptions, AppProperties props) {
        this.subscriptions = subscriptions;
        this.props = props;
    }

    public Plan planOf(UUID userId) {
        return current(userId).map(Subscription::getPlan).orElse(Plan.GRATIS);
    }

    /** A assinatura que sustenta o plano atual: o maior plano; no empate, a que vale por mais tempo. */
    public Optional<Subscription> current(UUID userId) {
        if (userId == null) return Optional.empty();
        Instant now = Instant.now();
        int grace = props.getBilling().getGraceDays();
        return subscriptions.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(s -> s.isEntitledAt(now, grace))
                .max(Comparator.comparing(Subscription::getPlan)
                        .thenComparing(s -> s.entitledUntil(grace)));
    }

    public void requirePaid(UUID userId, String detail) {
        if (!planOf(userId).isPaid()) throw ApiException.planRequired("PRO", detail);
    }

    public void requireBusiness(UUID userId, String detail) {
        if (!planOf(userId).isBusiness()) throw ApiException.planRequired("NEGOCIOS", detail);
    }
}
