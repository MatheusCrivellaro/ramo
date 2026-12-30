package bio.ramo.api.billing;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Um pagamento confirmado pelo provedor. Único por id externo: webhooks repetidos não creditam duas vezes. */
@Entity
@Table(name = "payment")
public class Payment {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "subscription_id", nullable = false)
    private UUID subscriptionId;

    @Column(name = "provider_payment_id", nullable = false, unique = true)
    private String providerPaymentId;

    /** Status do provedor: approved, refunded, charged_back, rejected, pending... */
    @Column(nullable = false)
    private String status;

    @Column
    private String method;

    @Column(name = "amount_cents", nullable = false)
    private int amountCents;

    @Column(name = "paid_at")
    private Instant paidAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Payment() {}

    public Payment(UUID subscriptionId, String providerPaymentId, int amountCents) {
        this.id = UUID.randomUUID();
        this.subscriptionId = subscriptionId;
        this.providerPaymentId = providerPaymentId;
        this.amountCents = amountCents;
        this.status = "novo";
        this.createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getSubscriptionId() { return subscriptionId; }
    public String getProviderPaymentId() { return providerPaymentId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getMethod() { return method; }
    public void setMethod(String method) { this.method = method; }
    public int getAmountCents() { return amountCents; }
    public Instant getPaidAt() { return paidAt; }
    public void setPaidAt(Instant v) { this.paidAt = v; }
    public Instant getCreatedAt() { return createdAt; }
}
