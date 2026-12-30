package bio.ramo.api.billing;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "subscription")
public class Subscription {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Plan plan;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Cycle cycle;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SubscriptionStatus status = SubscriptionStatus.PENDENTE;

    @Column(nullable = false)
    private String provider;

    /** Id da assinatura (mensal) ou da preferência de checkout (anual) no provedor. */
    @Column(name = "provider_ref")
    private String providerRef;

    @Column(name = "amount_cents", nullable = false)
    private int amountCents;

    @Column(name = "period_end")
    private Instant periodEnd;

    @Column(name = "activated_at")
    private Instant activatedAt;

    @Column(name = "canceled_at")
    private Instant canceledAt;

    /** Anual trocada por outra: quem herdou o saldo e quantos dias ele rendeu. */
    @Column(name = "superseded_by")
    private UUID supersededBy;

    @Column(name = "credit_days", nullable = false)
    private int creditDays = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Subscription() {}

    public Subscription(UUID userId, Plan plan, Cycle cycle, String provider) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.plan = plan;
        this.cycle = cycle;
        this.provider = provider;
        this.amountCents = plan.priceCents(cycle);
        this.createdAt = Instant.now();
        this.updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    /** Até quando o plano vale, já com a tolerância das renovações mensais. */
    public Instant entitledUntil(int graceDays) {
        if (periodEnd == null) return null;
        return switch (status) {
            case ATIVA, ATRASADA -> cycle == Cycle.MENSAL ? periodEnd.plus(Duration.ofDays(graceDays)) : periodEnd;
            case CANCELADA -> periodEnd;
            case PENDENTE, REEMBOLSADA, SUBSTITUIDA -> null;
        };
    }

    public boolean isEntitledAt(Instant now, int graceDays) {
        Instant until = entitledUntil(graceDays);
        return until != null && now.isBefore(until);
    }

    /** Ainda há cobrança recorrente viva no provedor. */
    public boolean isRecurring() {
        return cycle == Cycle.MENSAL && providerRef != null
                && (status == SubscriptionStatus.ATIVA || status == SubscriptionStatus.ATRASADA);
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public Plan getPlan() { return plan; }
    public Cycle getCycle() { return cycle; }
    public SubscriptionStatus getStatus() { return status; }
    public void setStatus(SubscriptionStatus status) { this.status = status; }
    public String getProvider() { return provider; }
    public String getProviderRef() { return providerRef; }
    public void setProviderRef(String v) { this.providerRef = v; }
    public int getAmountCents() { return amountCents; }
    public Instant getPeriodEnd() { return periodEnd; }
    public void setPeriodEnd(Instant v) { this.periodEnd = v; }
    public Instant getActivatedAt() { return activatedAt; }
    public void setActivatedAt(Instant v) { this.activatedAt = v; }
    public Instant getCanceledAt() { return canceledAt; }
    public void setCanceledAt(Instant v) { this.canceledAt = v; }
    public UUID getSupersededBy() { return supersededBy; }
    public void setSupersededBy(UUID v) { this.supersededBy = v; }
    public int getCreditDays() { return creditDays; }
    public void setCreditDays(int v) { this.creditDays = v; }
    public Instant getCreatedAt() { return createdAt; }
}
