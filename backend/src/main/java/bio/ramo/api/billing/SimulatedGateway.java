package bio.ramo.api.billing;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.config.AppProperties;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Provedor de mentira para dev e testes: o checkout é uma tela local e nenhum dinheiro circula. */
@Component
@ConditionalOnProperty(name = "app.billing.provider", havingValue = "simulado")
public class SimulatedGateway implements PaymentGateway {

    private final Map<String, RemotePayment> payments = new ConcurrentHashMap<>();
    private final Map<String, String> subscriptions = new ConcurrentHashMap<>();
    private final String publicBaseUrl;

    public SimulatedGateway(AppProperties props) {
        this.publicBaseUrl = props.getPublicBaseUrl();
    }

    @Override public String name() { return "simulado"; }

    @Override
    public Checkout openCheckout(Subscription s, String payerEmail) {
        String ref = "sim-" + s.getId();
        subscriptions.put(ref, "pending");
        return new Checkout(ref, publicBaseUrl + "/checkout/simulado?assinatura=" + s.getId());
    }

    /** Faz o papel do cliente pagando (ou tendo o cartão recusado) no ambiente do provedor. */
    public RemotePayment pay(Subscription s, String status, Instant at) {
        String id = "sim-pag-" + UUID.randomUUID();
        var payment = new RemotePayment(id, status, s.getAmountCents(), "BRL", s.getId(),
                "approved".equals(status) ? at : null, "simulado");
        payments.put(id, payment);
        if ("approved".equals(status)) subscriptions.put("sim-" + s.getId(), "authorized");
        return payment;
    }

    @Override
    public RemoteSubscription getSubscription(String ref) {
        return new RemoteSubscription(ref, subscriptions.getOrDefault(ref, "pending"));
    }

    @Override
    public RemotePayment getPayment(String paymentId) {
        RemotePayment p = payments.get(paymentId);
        if (p == null) throw ApiException.notFound("Pagamento não encontrado.");
        return p;
    }

    @Override
    public RemoteInvoice getInvoice(String invoiceId) {
        RemotePayment p = getPayment(invoiceId);
        return new RemoteInvoice("sim-" + p.subscriptionId(), p.id(), p.status());
    }

    @Override
    public List<RemotePayment> findPayments(Subscription s) {
        return payments.values().stream().filter(p -> s.getId().equals(p.subscriptionId())).toList();
    }

    @Override
    public void cancelRecurring(String ref) { subscriptions.put(ref, "cancelled"); }

    @Override
    public void refund(String paymentId) {
        payments.computeIfPresent(paymentId, (id, p) -> new RemotePayment(id, "refunded", p.amountCents(),
                p.currency(), p.subscriptionId(), p.approvedAt(), p.method()));
    }
}
