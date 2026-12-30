package bio.ramo.api.billing;

import bio.ramo.api.common.ApiException;
import java.time.Instant;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Só existe com o provedor simulado; em produção esta rota responde 404. */
@RestController
@RequestMapping("/api/v1/public/webhooks/simulado")
@ConditionalOnProperty(name = "app.billing.provider", havingValue = "simulado")
public class SimulatedCheckoutController {

    private final SimulatedGateway gateway;
    private final BillingService billing;
    private final SubscriptionRepository subscriptions;

    public SimulatedCheckoutController(SimulatedGateway gateway, BillingService billing,
                                       SubscriptionRepository subscriptions) {
        this.gateway = gateway;
        this.billing = billing;
        this.subscriptions = subscriptions;
    }

    @PostMapping("/{id}")
    public ResponseEntity<Void> pay(@PathVariable UUID id, @RequestParam(defaultValue = "true") boolean approved) {
        Subscription s = subscriptions.findById(id)
                .orElseThrow(() -> ApiException.notFound("Assinatura não encontrada."));
        var payment = gateway.pay(s, approved ? "approved" : "rejected", Instant.now());
        billing.onNotification("payment", payment.id());
        return ResponseEntity.noContent().build();
    }
}
