package bio.ramo.api.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.auth.AuthService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class JwtIssuerValidationIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired JwtEncoder jwtEncoder;
    @Autowired AuthService authService;

    /** Token validamente assinado (mesma chave/algoritmo dos reais), variando só o issuer. */
    private String signedToken(UUID subject, String issuer) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .issuedAt(now)
                .expiresAt(now.plus(15, ChronoUnit.MINUTES))
                .subject(subject.toString())
                .claim("email", "issuer@exemplo.com")
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    @Test
    void wrongIssuerTokenIsRejected() throws Exception {
        // Usuário REAL (senão /me daria 401 por outro motivo). Issuer errado + assinatura
        // válida → deve ser 401 pela validação de issuer, não passar para o controller.
        UUID uid = authService.register("issuer-bad@exemplo.com", "senhaforte123", "issuerbad", "IssuerBad");
        mvc.perform(get("/api/v1/me").header("Authorization", "Bearer " + signedToken(uid, "intruso")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void correctIssuerTokenIsAccepted() throws Exception {
        UUID uid = authService.register("issuer-ok@exemplo.com", "senhaforte123", "issuerok", "IssuerOk");
        mvc.perform(get("/api/v1/me").header("Authorization", "Bearer " + signedToken(uid, "ramo")))
                .andExpect(status().isOk());
    }
}
