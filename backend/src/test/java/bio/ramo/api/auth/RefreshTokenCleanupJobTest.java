package bio.ramo.api.auth;

import static org.assertj.core.api.Assertions.assertThat;

import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class RefreshTokenCleanupJobTest {

    @Autowired UserRepository users;
    @Autowired RefreshTokenRepository refreshTokens;
    @Autowired RefreshTokenCleanupJob job;

    @Test
    void purgeRemovesOnlyTokensExpiredBeyondRetention() {
        User user = users.save(new User("cleanup@exemplo.com", "hash", "Cleanup"));
        UUID uid = user.getId();
        Instant now = Instant.now();
        // FK exige um usuário real; token_hash é único, daí o sufixo aleatório.
        refreshTokens.save(new RefreshToken(uid, "old-" + UUID.randomUUID(), now.minus(40, ChronoUnit.DAYS)));
        refreshTokens.save(new RefreshToken(uid, "recent-" + UUID.randomUUID(), now.minus(5, ChronoUnit.DAYS)));
        refreshTokens.save(new RefreshToken(uid, "active-" + UUID.randomUUID(), now.plus(1, ChronoUnit.DAYS)));
        long before = refreshTokens.count();

        job.purgeExpired();

        // Só o token vencido há mais de 30 dias sai; o vencido há 5 dias e o ativo permanecem.
        assertThat(refreshTokens.count()).isEqualTo(before - 1);
    }
}
