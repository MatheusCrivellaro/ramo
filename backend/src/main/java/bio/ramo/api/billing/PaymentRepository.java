package bio.ramo.api.billing;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {
    Optional<Payment> findByProviderPaymentId(String providerPaymentId);
    List<Payment> findBySubscriptionIdInOrderByCreatedAtDesc(Collection<UUID> subscriptionIds);
}
