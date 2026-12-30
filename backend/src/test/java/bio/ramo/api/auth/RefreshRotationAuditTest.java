package bio.ramo.api.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class RefreshRotationAuditTest {

    @Autowired AuthService authService;
    @Autowired RefreshTokenRepository refreshTokens;

    @Test
    void rotationLinksOldTokenToNew() {
        authService.register("rot@exemplo.com", "senhaforte123", "rotuser", "Rot");
        AuthService.AuthResult login = authService.login("rot@exemplo.com", "senhaforte123");
        String oldRaw = login.refreshTokenValue();

        AuthService.AuthResult refreshed = authService.refresh(oldRaw);
        String newRaw = refreshed.refreshTokenValue();

        RefreshToken oldTok = refreshTokens.findByTokenHash(Tokens.sha256Hex(oldRaw)).orElseThrow();
        RefreshToken newTok = refreshTokens.findByTokenHash(Tokens.sha256Hex(newRaw)).orElseThrow();

        assertThat(oldTok.isRevoked()).isTrue();
        assertThat(oldTok.getReplacedBy()).isEqualTo(newTok.getId());
    }
}
