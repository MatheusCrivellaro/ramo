package bio.ramo.api.common;

import java.net.URI;
import java.util.Locale;

/** URL sanitization: only http/https destinations are ever accepted. */
public final class Urls {

    private Urls() {}

    /**
     * Returns true only for well-formed absolute http/https URLs.
     * Rejects javascript:, data:, file:, mailto: and relative URLs.
     */
    public static boolean isSafeHttpUrl(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }
        try {
            URI uri = URI.create(value.trim());
            String scheme = uri.getScheme();
            if (scheme == null) {
                return false;
            }
            scheme = scheme.toLowerCase(Locale.ROOT);
            if (!scheme.equals("http") && !scheme.equals("https")) {
                return false;
            }
            return uri.getHost() != null && !uri.getHost().isBlank();
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
