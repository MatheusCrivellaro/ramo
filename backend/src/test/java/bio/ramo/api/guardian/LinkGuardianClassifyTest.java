package bio.ramo.api.guardian;

import static org.assertj.core.api.Assertions.assertThat;

import bio.ramo.api.link.HealthStatus;
import org.junit.jupiter.api.Test;

class LinkGuardianClassifyTest {

    @Test
    void codigosVivosNaoSaoQuebrados() {
        assertThat(LinkGuardianService.classify(200)).isEqualTo(HealthStatus.OK);
        assertThat(LinkGuardianService.classify(204)).isEqualTo(HealthStatus.OK);
        assertThat(LinkGuardianService.classify(301)).isEqualTo(HealthStatus.OK);
        // Auth/anti-bot/rate-limit: o host respondeu, o link está vivo (só bloqueou o robô).
        assertThat(LinkGuardianService.classify(401)).isEqualTo(HealthStatus.OK);
        assertThat(LinkGuardianService.classify(403)).isEqualTo(HealthStatus.OK); // Instagram/Cloudflare/WAF
        assertThat(LinkGuardianService.classify(429)).isEqualTo(HealthStatus.OK);
    }

    @Test
    void codigosDeFatoQuebrados() {
        assertThat(LinkGuardianService.classify(404)).isEqualTo(HealthStatus.BROKEN);
        assertThat(LinkGuardianService.classify(410)).isEqualTo(HealthStatus.BROKEN);
        assertThat(LinkGuardianService.classify(500)).isEqualTo(HealthStatus.BROKEN);
        assertThat(LinkGuardianService.classify(503)).isEqualTo(HealthStatus.BROKEN);
    }
}
