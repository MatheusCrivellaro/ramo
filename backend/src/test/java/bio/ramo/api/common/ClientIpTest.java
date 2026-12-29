package bio.ramo.api.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

class ClientIpTest {

    private MockHttpServletRequest req(String remoteAddr, String xff) {
        MockHttpServletRequest r = new MockHttpServletRequest();
        r.setRemoteAddr(remoteAddr);
        if (xff != null) r.addHeader("X-Forwarded-For", xff);
        return r;
    }

    @Test
    void spoofedLeftmostHopIsIgnoredReturnsRealClient() {
        // O proxy confiável (10.0.0.2) anexa o IP real (203.0.113.9) à direita; o atacante
        // forja "66.66.66.66" à esquerda. O cliente real é o hop mais à direita não-confiável.
        MockHttpServletRequest r = req("10.0.0.2", "66.66.66.66, 203.0.113.9, 10.0.0.2");
        assertThat(ClientIp.resolve(r, true, List.of("10.0.0.2"))).isEqualTo("203.0.113.9");
    }

    @Test
    void emptyTrustedProxiesFallsBackToRemoteAddr() {
        MockHttpServletRequest r = req("10.0.0.2", "66.66.66.66, 203.0.113.9");
        assertThat(ClientIp.resolve(r, true, List.of())).isEqualTo("10.0.0.2");
    }

    @Test
    void notTrustingForwardedUsesRemoteAddr() {
        MockHttpServletRequest r = req("10.0.0.2", "203.0.113.9");
        assertThat(ClientIp.resolve(r, false, List.of("10.0.0.2"))).isEqualTo("10.0.0.2");
    }

    @Test
    void allHopsTrustedFallsBackToRemoteAddr() {
        MockHttpServletRequest r = req("10.0.0.2", "10.0.0.1, 10.0.0.2");
        assertThat(ClientIp.resolve(r, true, List.of("10.0.0.1", "10.0.0.2"))).isEqualTo("10.0.0.2");
    }

    @Test
    void spoofedXRealIpIgnoredWhenPeerIsNotTrustedProxy() {
        MockHttpServletRequest r = new MockHttpServletRequest();
        r.setRemoteAddr("1.2.3.4");           // atacante conectando direto (o peer não é proxy)
        r.addHeader("X-Real-IP", "9.9.9.9");  // valor forjado
        // trust ligado, mas o peer 1.2.3.4 não está na lista => cabeçalho não é honrado
        assertThat(ClientIp.resolve(r, true, List.of("10.0.0.2"))).isEqualTo("1.2.3.4");
    }

    @Test
    void xRealIpUsedWhenPeerIsTrustedProxy() {
        MockHttpServletRequest r = new MockHttpServletRequest();
        r.setRemoteAddr("10.0.0.2");             // requisição veio do proxy confiável
        r.addHeader("X-Real-IP", "203.0.113.5");
        assertThat(ClientIp.resolve(r, true, List.of("10.0.0.2"))).isEqualTo("203.0.113.5");
    }
}
