package bio.ramo.api.guardian;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/**
 * Trava o invariante anti-SSRF do guard. IPs literais não consultam DNS
 * (getAllByName de um literal devolve o próprio), então é determinístico e offline.
 */
class SsrfGuardTest {

    private final SsrfGuard guard = new SsrfGuard();

    @Test
    void blocksLoopbackPrivateAndMetadataAddresses() {
        assertThat(guard.isSafeToFetch("http://127.0.0.1/")).isFalse();
        assertThat(guard.isSafeToFetch("http://[::1]/")).isFalse();
        assertThat(guard.isSafeToFetch("http://169.254.169.254/")).isFalse(); // metadata de nuvem
        assertThat(guard.isSafeToFetch("http://10.0.0.1/")).isFalse();
        assertThat(guard.isSafeToFetch("http://192.168.0.1/")).isFalse();
        assertThat(guard.isSafeToFetch("http://0.0.0.0/")).isFalse();
    }

    @Test
    void blocksNonHttpSchemes() {
        assertThat(guard.isSafeToFetch("javascript:alert(1)")).isFalse();
        assertThat(guard.isSafeToFetch("ftp://8.8.8.8/")).isFalse();
        assertThat(guard.isSafeToFetch("file:///etc/passwd")).isFalse();
    }

    @Test
    void allowsPublicAddress() {
        assertThat(guard.isSafeToFetch("http://8.8.8.8/")).isTrue();
    }
}
