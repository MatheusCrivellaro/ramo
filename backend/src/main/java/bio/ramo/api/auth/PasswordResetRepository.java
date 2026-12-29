package bio.ramo.api.auth;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface PasswordResetRepository extends JpaRepository<PasswordReset, UUID> {

    Optional<PasswordReset> findByTokenHash(String tokenHash);

    boolean existsByUserIdAndCreatedAtAfter(UUID userId, Instant after);

    /** Consumo atômico: dois cliques no mesmo link nunca trocam a senha duas vezes. */
    @Modifying
    @Query("update PasswordReset p set p.used = true where p.tokenHash = :hash and p.used = false and p.expiresAt > :now")
    int consume(@Param("hash") String hash, @Param("now") Instant now);

    /** Senha trocada ou link novo pedido: os links anteriores param de valer. */
    @Modifying
    @Query("update PasswordReset p set p.used = true where p.userId = :userId and p.used = false")
    int invalidateAllFor(@Param("userId") UUID userId);

    @Modifying
    @Transactional
    @Query("delete from PasswordReset p where p.expiresAt < :cutoff")
    int deleteExpired(@Param("cutoff") Instant cutoff);
}
