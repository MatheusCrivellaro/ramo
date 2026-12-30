package bio.ramo.api.billing;

import bio.ramo.api.billing.PaymentGateway.RemotePayment;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.config.AppProperties;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Toda mudança de estado de uma assinatura passa por aqui, em transações curtas e sem HTTP.
 * As chamadas ao provedor ficam no {@link BillingService}, fora de transação.
 */
@Service
public class SubscriptionLedger {

    private static final Logger log = LoggerFactory.getLogger(SubscriptionLedger.class);
    private static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");
    /** Assinatura autorizada cuja primeira cobrança ainda não confirmou no provedor. */
    private static final Duration PROVISIONAL = Duration.ofDays(1);

    private final SubscriptionRepository subscriptions;
    private final PaymentRepository payments;
    private final ApplicationEventPublisher events;
    private final AppProperties props;

    public SubscriptionLedger(SubscriptionRepository subscriptions, PaymentRepository payments,
                              ApplicationEventPublisher events, AppProperties props) {
        this.subscriptions = subscriptions;
        this.payments = payments;
        this.events = events;
        this.props = props;
    }

    public record PaymentApproved(UUID userId, Plan plan, Cycle cycle, int amountCents, Instant until, boolean first) {}
    public record PaymentFailed(UUID userId, Plan plan) {}
    /** Mensais que ficaram para trás e precisam parar de cobrar no provedor. */
    public record Superseded(List<String> providerRefs) {}

    @Transactional
    public Subscription open(UUID userId, Plan plan, Cycle cycle, String provider) {
        return subscriptions.save(new Subscription(userId, plan, cycle, provider));
    }

    @Transactional
    public void attachRef(UUID id, String ref) {
        lock(id).setProviderRef(ref);
    }

    /** Aplica o estado de um pagamento. Idempotente: repetir a mesma notificação não muda nada. */
    @Transactional
    public void apply(UUID subscriptionId, RemotePayment remote) {
        Subscription s = lockWithSiblings(subscriptionId).orElse(null);
        if (s == null) {
            log.warn("Pagamento {} cita uma assinatura desconhecida", remote.id());
            return;
        }
        Payment payment = payments.findByProviderPaymentId(remote.id())
                .orElseGet(() -> new Payment(s.getId(), remote.id(), remote.amountCents()));
        if (!payment.getSubscriptionId().equals(s.getId())) {
            log.warn("Pagamento {} já pertence a outra assinatura", remote.id());
            return;
        }
        String before = payment.getStatus();
        // "refunded" é terminal: uma notificação antiga fora de ordem não religa o plano.
        if (before.equals(remote.status()) || before.equals("refunded") || before.equals("charged_back")) return;
        payment.setStatus(remote.status());
        payment.setMethod(remote.method());

        switch (remote.status()) {
            case "approved" -> approve(s, payment, remote);
            case "refunded", "charged_back" -> {
                // paidAt, e não o status anterior: a contestação costuma passar antes por in_mediation.
                if (payment.getPaidAt() != null) takeBack(s);
            }
            case "rejected", "cancelled" -> {
                boolean renovacao = s.getPeriodEnd() != null
                        && s.getPeriodEnd().isBefore(Instant.now().plus(Duration.ofDays(2)));
                if (s.getStatus() == SubscriptionStatus.ATIVA && s.getCycle() == Cycle.MENSAL && renovacao) {
                    s.setStatus(SubscriptionStatus.ATRASADA);
                    events.publishEvent(new PaymentFailed(s.getUserId(), s.getPlan()));
                }
            }
            default -> { /* pending, in_process, authorized, in_mediation: só registra */ }
        }
        payments.save(payment);
    }

    private void approve(Subscription s, Payment payment, RemotePayment remote) {
        if (!"BRL".equals(remote.currency()) || remote.amountCents() < s.getAmountCents()) {
            log.error("Pagamento {} aprovado com valor inesperado ({} {}); plano não liberado",
                    remote.id(), remote.amountCents(), remote.currency());
            return;
        }
        // Contestação resolvida a favor (in_mediation → approved): o período já tinha sido dado.
        if (payment.getPaidAt() != null) return;
        Instant paidAt = remote.approvedAt() != null ? remote.approvedAt() : Instant.now();
        payment.setPaidAt(paidAt);
        if (s.getStatus() == SubscriptionStatus.REEMBOLSADA || s.getStatus() == SubscriptionStatus.SUBSTITUIDA) {
            log.error("Pagamento {} aprovado em assinatura encerrada ({}); revisar manualmente", remote.id(), s.getId());
            return;
        }
        boolean first = s.getActivatedAt() == null;
        var paid = paidAt.atZone(ZONE);
        Instant end = (s.getCycle() == Cycle.MENSAL ? paid.plusMonths(1) : paid.plusYears(1)).toInstant();
        if (first && s.getCycle() == Cycle.ANUAL) end = end.plus(Duration.ofDays(convertCredit(s, paidAt)));
        if (s.getPeriodEnd() == null || end.isAfter(s.getPeriodEnd())) s.setPeriodEnd(end);
        if (first) s.setActivatedAt(paidAt);
        if (s.getStatus() != SubscriptionStatus.CANCELADA) s.setStatus(SubscriptionStatus.ATIVA);
        supersedeOthers(s);
        events.publishEvent(new PaymentApproved(s.getUserId(), s.getPlan(), s.getCycle(),
                s.getAmountCents(), s.getPeriodEnd(), first));
    }

    /** Reflete o estado da recorrência no provedor (autorizada, pausada ou cancelada por lá). */
    @Transactional
    public void applyRemoteStatus(UUID subscriptionId, String remoteStatus) {
        Subscription s = lockWithSiblings(subscriptionId).orElse(null);
        if (s == null) return;
        boolean live = s.getStatus() == SubscriptionStatus.ATIVA || s.getStatus() == SubscriptionStatus.ATRASADA;
        if ("authorized".equals(remoteStatus) && s.getStatus() == SubscriptionStatus.PENDENTE) {
            s.setStatus(SubscriptionStatus.ATIVA);
            // entitledUntil() soma a tolerância; desconta aqui para o provisório valer só um dia.
            s.setPeriodEnd(Instant.now().plus(PROVISIONAL)
                    .minus(Duration.ofDays(props.getBilling().getGraceDays())));
        } else if (("cancelled".equals(remoteStatus) || "paused".equals(remoteStatus)) && live) {
            s.setStatus(SubscriptionStatus.CANCELADA);
            s.setCanceledAt(Instant.now());
        }
    }

    @Transactional
    public void markCanceled(UUID id, boolean refunded) {
        Subscription s = lock(id);
        s.setCanceledAt(Instant.now());
        if (refunded) takeBack(s);
        else s.setStatus(SubscriptionStatus.CANCELADA);
    }

    /** O dinheiro voltou: encerra o que ele comprou, inclusive o saldo já convertido em outro plano. */
    private void takeBack(Subscription s) {
        UUID heir = s.getSupersededBy();
        int days = s.getCreditDays();
        Subscription from = s;
        while (heir != null && days > 0) {
            Subscription to = subscriptions.lockById(heir).orElse(null);
            if (to == null || to.getPeriodEnd() == null) break;
            to.setPeriodEnd(to.getPeriodEnd().minus(Duration.ofDays(days)));
            from = to;
            heir = to.getSupersededBy();
            if (heir == null) break;
            // O herdeiro também já virou saldo: desconta a parte proporcional de quem herdou dele.
            int price = subscriptions.findById(heir).map(Subscription::getAmountCents).orElse(1);
            days = (int) Math.min(from.getCreditDays(), (long) days * from.getAmountCents() / Math.max(1, price));
            from.setCreditDays(from.getCreditDays() - days);
        }
        boolean replaced = s.getStatus() == SubscriptionStatus.SUBSTITUIDA;
        s.setStatus(SubscriptionStatus.REEMBOLSADA);
        s.setPeriodEnd(Instant.now());
        s.setCreditDays(0);
        // Desistiu da troca: o anual anterior, que continua pago, volta a valer.
        if (!replaced) {
            for (Subscription old : subscriptions.findBySupersededBy(s.getId())) {
                if (old.getStatus() != SubscriptionStatus.SUBSTITUIDA) continue;
                old.setStatus(SubscriptionStatus.ATIVA);
                old.setSupersededBy(null);
                old.setCreditDays(0);
            }
        }
    }

    @Transactional
    public void markRefunded(String providerPaymentId) {
        payments.findByProviderPaymentId(providerPaymentId).ifPresent(p -> p.setStatus("refunded"));
    }

    @Transactional(readOnly = true)
    public Optional<Subscription> findByRef(String ref) {
        return subscriptions.findFirstByProviderRef(ref);
    }

    /** Anual já pago que ficou para trás num upgrade ou renovação: o valor não usado vira dias novos. */
    private int convertCredit(Subscription s, Instant now) {
        int total = 0;
        for (Subscription old : others(s)) {
            if (old.getCycle() != Cycle.ANUAL || !old.isEntitledAt(now, 0)) continue;
            // Limite de 2 anos: renovações antecipadas acumulam, mas uma data corrompida não vira crédito infinito.
            long daysLeft = Math.min(Duration.between(now, old.getPeriodEnd()).toDays(), 730);
            int days = (int) (old.getAmountCents() * daysLeft / Math.max(1, s.getAmountCents()));
            old.setSupersededBy(s.getId());
            old.setCreditDays(days);
            total += days;
        }
        return total;
    }

    private void supersedeOthers(Subscription s) {
        List<String> recurring = new ArrayList<>();
        for (Subscription old : others(s)) {
            boolean coveredByCredit = old.getCycle() == Cycle.ANUAL && s.getCycle() == Cycle.ANUAL
                    && (old.getStatus() == SubscriptionStatus.ATIVA || old.getStatus() == SubscriptionStatus.CANCELADA);
            if (old.isRecurring()) {
                recurring.add(old.getProviderRef());
                // Não renova mais, mas o mês já pago continua valendo até o fim.
                old.setStatus(SubscriptionStatus.CANCELADA);
                old.setCanceledAt(Instant.now());
            } else if (coveredByCredit) {
                old.setStatus(SubscriptionStatus.SUBSTITUIDA);
            }
        }
        if (!recurring.isEmpty()) events.publishEvent(new Superseded(recurring));
    }

    /** Só as contratadas antes desta: a renovação tardia de uma antiga não pode derrubar a nova. */
    private List<Subscription> others(Subscription s) {
        if (s.getUserId() == null) return List.of();
        return subscriptions.findByUserIdOrderByCreatedAtDesc(s.getUserId()).stream()
                .filter(o -> !o.getId().equals(s.getId()) && o.getCreatedAt().isBefore(s.getCreatedAt()))
                .toList();
    }

    /**
     * Trava todas as assinaturas da pessoa antes de ler qualquer uma. Upgrade e estorno mexem em
     * mais de uma: travar só a notificada deixaria dois avisos simultâneos converterem o mesmo saldo.
     */
    private Optional<Subscription> lockWithSiblings(UUID id) {
        return subscriptions.findUserIdOf(id)
                .map(user -> subscriptions.lockAllOf(user).stream().filter(s -> s.getId().equals(id)).findFirst())
                .orElseGet(() -> subscriptions.lockById(id)); // conta excluída: sem dono, sem irmãs
    }

    private Subscription lock(UUID id) {
        return lockWithSiblings(id).orElseThrow(() -> ApiException.notFound("Assinatura não encontrada."));
    }
}
