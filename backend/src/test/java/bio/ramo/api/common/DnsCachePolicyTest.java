package bio.ramo.api.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.security.Security;
import org.junit.jupiter.api.Test;

class DnsCachePolicyTest {

    @Test
    void applyPinsPositiveDnsCacheTtl() {
        DnsCachePolicy.apply();
        assertThat(Security.getProperty("networkaddress.cache.ttl")).isEqualTo("30");
        assertThat(Security.getProperty("networkaddress.cache.negative.ttl")).isEqualTo("0");
    }
}
