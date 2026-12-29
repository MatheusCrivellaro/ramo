package bio.ramo.api.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;

// Responses written by hand inside the security filter chain (401/403 from
// ProblemDetailAuthHandlers, 429 from RateLimitFilter) bypass Spring MVC's
// normal Jackson message converter. If they write via response.getWriter()
// without an explicit UTF-8 charset, the servlet defaults to ISO-8859-1 and
// every accented character in the Portuguese message comes out corrupted.
//
// This must run against a real embedded server (RANDOM_PORT), not MockMvc:
// Spring's MockHttpServletResponse defaults its character encoding to UTF-8,
// which silently hides this exact bug. A real Tomcat instance defaults to
// ISO-8859-1 per the Servlet spec, reproducing what a real client sees.
//
// The response bytes are decoded as UTF-8 by hand (byte[], not String) to
// mirror what a spec-compliant JSON client does — RFC 8259 mandates UTF-8
// regardless of any charset the server happens to declare in Content-Type.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class ProblemDetailEncodingIntegrationTest {

    @Autowired TestRestTemplate restTemplate;

    @Test
    void missingTokenReturnsUtf8EncodedMessage() {
        ResponseEntity<byte[]> result = restTemplate.getForEntity("/api/v1/me", byte[].class);

        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        String body = new String(result.getBody(), StandardCharsets.UTF_8);
        assertThat(body).contains("Credenciais ausentes ou inválidas.");
    }

    @Test
    void rateLimitExceededReturnsUtf8EncodedMessage() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        String garbageLogin = """
                {"email":"naoexiste@exemplo.com","password":"qualquercoisa"}""";
        HttpEntity<String> request = new HttpEntity<>(garbageLogin, headers);

        // Auth bucket is 10 req/min per IP (RateLimitService.allowAuth); the 11th trips it.
        ResponseEntity<byte[]> result = null;
        for (int i = 0; i < 11; i++) {
            result = restTemplate.postForEntity("/api/v1/auth/login", request, byte[].class);
        }

        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        String body = new String(result.getBody(), StandardCharsets.UTF_8);
        assertThat(body).contains("Você fez muitas requisições. Aguarde um instante e tente novamente.");
    }
}
