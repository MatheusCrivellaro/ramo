package bio.ramo.api.billing;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SubscriptionRepository extends JpaRepository<Subscription, UUID> {

    @org.springframework.data.jpa.repository.Query(
            "select distinct s.userId from Subscription s where s.plan = bio.ramo.api.billing.Plan.NEGOCIOS "
                    + "and s.userId is not null and s.activatedAt is not null")
    java.util.List<UUID> findBusinessUserIds();

    List<Subscription> findByUserIdOrderByCreatedAtDesc(UUID userId);

    List<Subscription> findBySupersededBy(UUID id);

    Optional<Subscription> findFirstByProviderRef(String providerRef);

    /** Serializa webhooks simultâneos da mesma assinatura. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Subscription s where s.id = :id")
    Optional<Subscription> lockById(@Param("id") UUID id);

    @Query("select s.userId from Subscription s where s.id = :id")
    Optional<UUID> findUserIdOf(@Param("id") UUID id);

    /** Ordem fixa: duas transações da mesma pessoa esperam uma pela outra, sem impasse. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Subscription s where s.userId = :userId order by s.id")
    List<Subscription> lockAllOf(@Param("userId") UUID userId);

    /** Reconciliação: checkouts recentes sem confirmação e mensais perto de vencer (ou vencidas). */
    @Query("""
            select s from Subscription s
            where s.providerRef is not null and (
              (s.status = bio.ramo.api.billing.SubscriptionStatus.PENDENTE and s.createdAt > :recente)
              or (s.cycle = bio.ramo.api.billing.Cycle.MENSAL
                  and s.status in (bio.ramo.api.billing.SubscriptionStatus.ATIVA,
                                   bio.ramo.api.billing.SubscriptionStatus.ATRASADA)
                  and s.periodEnd < :vencendo))""")
    List<Subscription> findToReconcile(@Param("recente") Instant recente, @Param("vencendo") Instant vencendo);

    @Query("""
            select distinct s.userId from Subscription s
            where s.userId is not null and s.plan = :plan and s.periodEnd > :now
              and s.status in (bio.ramo.api.billing.SubscriptionStatus.ATIVA,
                               bio.ramo.api.billing.SubscriptionStatus.ATRASADA,
                               bio.ramo.api.billing.SubscriptionStatus.CANCELADA)""")
    List<UUID> findUsersOnPlan(@Param("plan") Plan plan, @Param("now") Instant now);
}
