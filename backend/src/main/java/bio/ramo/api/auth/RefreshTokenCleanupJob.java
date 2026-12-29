package bio.ramo.api.auth;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Remove refresh tokens vencidos há mais de 30 dias (housekeeping da tabela — F-010). */
@Component
public class RefreshTokenCleanupJob {

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenCleanupJob.class);
    private static final int RETENTION_DAYS = 30;

    private final RefreshTokenRepository refreshTokens;

    private final PasswordResetRepository resets;

    public RefreshTokenCleanupJob(RefreshTokenRepository refreshTokens, PasswordResetRepository resets) {
        this.resets = resets;
        this.refreshTokens = refreshTokens;
    }

    /** Diário às 03:00. Mantém 30 dias após a expiração para a trilha de auditoria (replaced_by). */
    @Scheduled(cron = "0 0 3 * * *")
    public void purgeExpired() {
        Instant cutoff = Instant.now().minus(RETENTION_DAYS, ChronoUnit.DAYS);
        resets.deleteExpired(cutoff);
        int removed = refreshTokens.deleteExpired(cutoff);
        if (removed > 0) {
            log.info("Housekeeping: {} refresh tokens expirados removidos", removed);
        }
    }
}
