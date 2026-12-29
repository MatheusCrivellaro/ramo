package bio.ramo.api.billing;

import bio.ramo.api.user.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Dá um plano pago a uma conta de teste, sem passar pelo checkout. */
@Component
public class PlanFixtures {

    private final SubscriptionRepository subscriptions;
    private final UserRepository users;

    public PlanFixtures(SubscriptionRepository subscriptions, UserRepository users) {
        this.subscriptions = subscriptions;
        this.users = users;
    }

    public void grant(String email, Plan plan) {
        grant(users.findByEmailIgnoreCase(email).orElseThrow().getId(), plan);
    }

    public Subscription grant(UUID userId, Plan plan) {
        Subscription s = new Subscription(userId, plan, Cycle.ANUAL, "simulado");
        s.setStatus(SubscriptionStatus.ATIVA);
        s.setActivatedAt(Instant.now());
        s.setPeriodEnd(Instant.now().plus(Duration.ofDays(365)));
        return subscriptions.save(s);
    }
}
