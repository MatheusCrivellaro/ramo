package bio.ramo.api.analytics;

import bio.ramo.api.config.AppProperties;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.HexFormat;
import org.springframework.stereotype.Service;

/**
 * Produces an irreversible per-day visitor fingerprint from IP + User-Agent,
 * mixed with a base salt and the current date. The IP is never stored; only
 * this hash is. Because the date is part of the input, the effective salt
 * rotates every day, so hashes cannot be correlated across days.
 */
@Service
public class VisitorHashService {

    private final String baseSalt;

    public VisitorHashService(AppProperties props) {
        this.baseSalt = props.getAnalytics().getSalt();
    }

    public String hash(String ip, String userAgent, LocalDate day) {
        String material = String.join("|",
                ip == null ? "" : ip,
                userAgent == null ? "" : userAgent,
                baseSalt,
                day.toString());
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(material.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponível", e);
        }
    }
}
