package bio.ramo.api.common;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;

/** Resolves the best-effort client IP for rate limiting and analytics hashing. */
public final class ClientIp {

    private ClientIp() {}

    /**
     * Resolves the client IP. The {@code X-Forwarded-For}/{@code X-Real-IP} headers are
     * spoofable by any client, so they are only honored when {@code trustForwarded} is true
     * AND the immediate connection peer is one of the configured {@code trustedProxies} — i.e.
     * the request actually arrived through a trusted proxy. Proxies append the peer IP to the
     * right of X-Forwarded-For, so we walk right-to-left and take the first hop that is not a
     * trusted proxy as the real client — a value forged on the left is ignored. Otherwise the
     * socket peer address is used.
     */
    public static String resolve(HttpServletRequest request, boolean trustForwarded, List<String> trustedProxies) {
        String peer = request.getRemoteAddr();
        if (trustForwarded && trustedProxies != null && trustedProxies.contains(peer)) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                String[] hops = forwarded.split(",");
                for (int i = hops.length - 1; i >= 0; i--) {
                    String hop = hops[i].trim();
                    if (!hop.isEmpty() && !trustedProxies.contains(hop)) {
                        return hop;
                    }
                }
            }
            String realIp = request.getHeader("X-Real-IP");
            if (realIp != null && !realIp.isBlank()) {
                return realIp.trim();
            }
        }
        return peer;
    }
}
