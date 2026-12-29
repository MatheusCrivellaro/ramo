package bio.ramo.api.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.Test;

class RateLimitServiceTest {

    @Test
    void preservesAuthLimitPerIp() {
        RateLimitService svc = new RateLimitService();
        for (int i = 0; i < 10; i++) {
            assertThat(svc.allowAuth("1.1.1.1")).isTrue();
        }
        assertThat(svc.allowAuth("1.1.1.1")).isFalse();  // 11ª estoura o limite de 10/min
        assertThat(svc.allowAuth("2.2.2.2")).isTrue();   // IP distinto tem balde próprio
    }

    @Test
    void evictsKeysBeyondMaximum() {
        RateLimitService svc = new RateLimitService(2, Duration.ofMinutes(10));
        for (int i = 0; i < 5; i++) {
            svc.allowAuth("10.0.0." + i);
        }
        assertThat(svc.estimatedAuthKeys()).isLessThanOrEqualTo(2L);
    }

    @Test
    void limitsUserWritesTo120PerMinute() {
        RateLimitService svc = new RateLimitService();
        for (int i = 0; i < 120; i++) {
            assertThat(svc.allowUserWrite("user-sub")).isTrue();
        }
        assertThat(svc.allowUserWrite("user-sub")).isFalse();   // 121ª estoura
        assertThat(svc.allowUserWrite("outro-sub")).isTrue();   // outro usuário tem balde próprio
    }
}
