package bio.ramo.api.security;

import bio.ramo.api.config.AppProperties;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

/** Issues short-lived HMAC-signed access tokens. */
@Service
public class JwtService {

    /** Emitido na assinatura e validado no decoder (F-007). */
    public static final String ISSUER = "ramo";

    private final JwtEncoder encoder;
    private final long ttlSeconds;

    public JwtService(JwtEncoder encoder, AppProperties props) {
        this.encoder = encoder;
        this.ttlSeconds = props.getJwt().getAccessTokenTtlSeconds();
    }

    public IssuedToken issueAccessToken(UUID userId, String email) {
        Instant now = Instant.now();
        Instant expiry = now.plus(ttlSeconds, ChronoUnit.SECONDS);
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(ISSUER)
                .issuedAt(now)
                .expiresAt(expiry)
                .subject(userId.toString())
                .claim("email", email)
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new IssuedToken(token, ttlSeconds);
    }

    public record IssuedToken(String value, long expiresInSeconds) {}
}
