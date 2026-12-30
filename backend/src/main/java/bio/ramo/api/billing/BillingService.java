package bio.ramo.api.billing;

import bio.ramo.api.billing.PaymentGateway.RemoteInvoice;
import bio.ramo.api.billing.PaymentGateway.RemotePayment;
import bio.ramo.api.common.ApiException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;

/** Conversa com o provedor e entrega o resultado ao {@link SubscriptionLedger}. */
@Service
public class BillingService {

    private static final Logger log = LoggerFactory.getLogger(BillingService.class);
    /** Direito de arrependimento (CDC, art. 49). */
    static final Duration REFUND_WINDOW = Duration.ofDays(7);

    private final PaymentGateway gateway;
    private final SubscriptionLedger ledger;
    private final SubscriptionRepository subscriptions;
    private final PaymentRepository payments;
    private final PlanService plans;

    public BillingService(PaymentGateway gateway, SubscriptionLedger ledger, SubscriptionRepository subscriptions,
                          PaymentRepository payments, PlanService plans) {
        this.gateway = gateway;
        this.ledger = ledger;
        this.subscriptions = subscriptions;
        this.payments = payments;
        this.plans = plans;
    }

    // ---- Leitura ----

    /** confirming: autorizada no provedor, primeira cobrança ainda não confirmada. */
    public record SubscriptionView(String id, Plan plan, Cycle cycle, SubscriptionStatus status, int amountCents,
                                   Instant periodEnd, boolean renews, boolean refundable, boolean confirming) {}
    public record PaymentView(String id, Plan plan, Cycle cycle, String status, String method, int amountCents,
                              Instant date) {}
    public record BillingView(Plan plan, SubscriptionView subscription, List<PaymentView> payments) {}

    public BillingView view(UUID userId) {
        Subscription current = plans.current(userId).orElse(null);
        var byId = subscriptions.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .collect(Collectors.toMap(Subscription::getId, Function.identity()));
        List<PaymentView> history = byId.isEmpty() ? List.of()
                : payments.findBySubscriptionIdInOrderByCreatedAtDesc(byId.keySet()).stream()
                        .map(p -> toView(p, byId.get(p.getSubscriptionId()))).toList();
        return new BillingView(current == null ? Plan.GRATIS : current.getPlan(),
                current == null ? null : toView(current), history);
    }

    private static PaymentView toView(Payment p, Subscription s) {
        return new PaymentView(p.getId().toString(), s.getPlan(), s.getCycle(), p.getStatus(), p.getMethod(),
                p.getAmountCents(), p.getPaidAt() != null ? p.getPaidAt() : p.getCreatedAt());
    }

    private SubscriptionView toView(Subscription s) {
        return new SubscriptionView(s.getId().toString(), s.getPlan(), s.getCycle(), s.getStatus(), s.getAmountCents(),
                s.getPeriodEnd(), s.isRecurring(), isRefundable(s), s.getActivatedAt() == null);
    }

    private static boolean isRefundable(Subscription s) {
        return s.getActivatedAt() != null && Instant.now().isBefore(s.getActivatedAt().plus(REFUND_WINDOW))
                && (s.getStatus() == SubscriptionStatus.ATIVA || s.getStatus() == SubscriptionStatus.CANCELADA);
    }

    // ---- Checkout ----

    public String checkout(UUID userId, Plan plan, Cycle cycle, String payerEmail) {
        if (!plan.isPaid()) throw ApiException.badRequest("Escolha o plano Pro ou o Negócios.");
        plans.current(userId).ifPresent(current -> rejectDuplicate(current, plan, cycle));
        Subscription s = ledger.open(userId, plan, cycle, gateway.name());
        var checkout = gateway.openCheckout(s, payerEmail);
        if (checkout.url() == null || !checkout.url().startsWith("http")) {
            throw ApiException.badGateway("O Mercado Pago não devolveu a página de pagamento. Tente de novo.");
        }
        ledger.attachRef(s.getId(), checkout.providerRef());
        return checkout.url();
    }

    private static void rejectDuplicate(Subscription current, Plan plan, Cycle cycle) {
        if (current.getPlan().compareTo(plan) > 0) {
            throw ApiException.conflict("Você já tem um plano maior. Cancele a renovação para trocar no fim do período.");
        }
        if (current.getPlan() != plan || current.getStatus() == SubscriptionStatus.CANCELADA) return;
        if (current.getCycle() == Cycle.ANUAL) {
            boolean nearEnd = current.getPeriodEnd().isBefore(Instant.now().plus(Duration.ofDays(30)));
            if (cycle == Cycle.MENSAL || !nearEnd) {
                throw ApiException.conflict(
                        "Seu plano anual já está ativo. A renovação abre 30 dias antes do vencimento.");
            }
        } else if (cycle == Cycle.MENSAL && current.getStatus() == SubscriptionStatus.ATIVA) {
            throw ApiException.conflict("Você já assina este plano.");
        }
    }

    // ---- Cancelamento ----

    /** Cancela a renovação; com {@code refund}, dentro de 7 dias, devolve tudo e encerra na hora. */
    public void cancel(UUID userId, boolean refund) {
        Subscription s = plans.current(userId)
                .orElseThrow(() -> ApiException.notFound("Você não tem uma assinatura ativa."));
        if (refund && !isRefundable(s)) {
            throw ApiException.badRequest("O reembolso integral vale por 7 dias a partir da contratação.");
        }
        if (!refund && !s.isRecurring()) {
            throw ApiException.badRequest("Este plano não renova sozinho; não há o que cancelar.");
        }
        if (s.isRecurring()) gateway.cancelRecurring(s.getProviderRef());
        if (refund) {
            for (Payment p : payments.findBySubscriptionIdInOrderByCreatedAtDesc(List.of(s.getId()))) {
                if (!"approved".equals(p.getStatus())) continue;
                gateway.refund(p.getProviderPaymentId());
                ledger.markRefunded(p.getProviderPaymentId());
            }
        }
        ledger.markCanceled(s.getId(), refund);
    }

    /** Antes de excluir a conta: para toda cobrança recorrente. Se o provedor falhar, a exclusão não segue. */
    public void stopAllCharges(UUID userId) {
        for (Subscription s : subscriptions.findByUserIdOrderByCreatedAtDesc(userId)) {
            boolean openCheckout = s.getCycle() == Cycle.MENSAL && s.getStatus() == SubscriptionStatus.PENDENTE
                    && s.getProviderRef() != null;
            if (s.isRecurring() || openCheckout) {
                gateway.cancelRecurring(s.getProviderRef());
                ledger.markCanceled(s.getId(), false);
            }
        }
    }

    // ---- Notificações e reconciliação ----

    public void onNotification(String type, String dataId) {
        switch (type) {
            case "payment" -> {
                RemotePayment p = gateway.getPayment(dataId);
                if (p.subscriptionId() != null) ledger.apply(p.subscriptionId(), p);
            }
            case "subscription_authorized_payment" -> {
                RemoteInvoice invoice = gateway.getInvoice(dataId);
                if (invoice.paymentId() == null || invoice.subscriptionRef() == null) return;
                ledger.findByRef(invoice.subscriptionRef())
                        .ifPresent(s -> ledger.apply(s.getId(), gateway.getPayment(invoice.paymentId())));
            }
            case "subscription_preapproval" -> ledger.findByRef(dataId)
                    .ifPresent(s -> ledger.applyRemoteStatus(s.getId(), gateway.getSubscription(dataId).status()));
            default -> log.debug("Notificação ignorada: {}", type);
        }
    }

    /** Busca a verdade no provedor. Cobre webhook perdido e o retorno do checkout. */
    public void sync(UUID userId) {
        subscriptions.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(s -> s.getProviderRef() != null && s.getProvider().equals(gateway.name()))
                .filter(s -> s.getStatus() == SubscriptionStatus.PENDENTE || s.isRecurring())
                .limit(3)
                .forEach(this::reconcile);
    }

    private void reconcile(Subscription s) {
        if (s.getCycle() == Cycle.MENSAL) {
            ledger.applyRemoteStatus(s.getId(), gateway.getSubscription(s.getProviderRef()).status());
        }
        for (RemotePayment p : gateway.findPayments(s)) ledger.apply(s.getId(), p);
    }

    @Scheduled(initialDelay = 120_000, fixedDelay = 3 * 60 * 60 * 1000)
    public void reconcileAll() {
        Instant now = Instant.now();
        for (Subscription s : subscriptions.findToReconcile(now.minus(Duration.ofDays(3)), now.plus(Duration.ofDays(1)))) {
            if (!s.getProvider().equals(gateway.name())) continue;
            // Vencidas há mais de 40 dias o provedor já resolveu.
            if (s.getPeriodEnd() != null && s.getPeriodEnd().isBefore(now.minus(Duration.ofDays(40)))) continue;
            try {
                reconcile(s);
            } catch (Exception e) {
                log.warn("Reconciliação da assinatura {} falhou: {}", s.getId(), e.getMessage());
            }
        }
    }

    /** Depois do commit do upgrade: para de cobrar a mensal antiga. */
    @Async
    @TransactionalEventListener
    public void onSuperseded(SubscriptionLedger.Superseded event) {
        for (String ref : event.providerRefs()) {
            for (int attempt = 1; attempt <= 3; attempt++) {
                try {
                    gateway.cancelRecurring(ref);
                    break;
                } catch (Exception e) {
                    log.error("Tentativa {} de cancelar a assinatura substituída {} falhou", attempt, ref);
                }
            }
        }
    }
}
