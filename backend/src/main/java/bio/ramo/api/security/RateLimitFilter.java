package bio.ramo.api.security;

import bio.ramo.api.common.ClientIp;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Applies per-IP rate limiting to the auth endpoints and the public analytics
 * write endpoints. On exhaustion returns 429 as a Problem Details JSON.
 * Registered explicitly in the security chain (not a component) to control ordering.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private final RateLimitService rateLimits;
    private final ProblemDetailWriter problemDetailWriter;
    private final boolean trustForwardedHeaders;
    private final List<String> trustedProxies;

    public RateLimitFilter(RateLimitService rateLimits, ProblemDetailWriter problemDetailWriter,
                           boolean trustForwardedHeaders, List<String> trustedProxies) {
        this.rateLimits = rateLimits;
        this.problemDetailWriter = problemDetailWriter;
        this.trustForwardedHeaders = trustForwardedHeaders;
        this.trustedProxies = trustedProxies;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String path = request.getRequestURI();
        String method = request.getMethod();
        String ip = ClientIp.resolve(request, trustForwardedHeaders, trustedProxies);

        boolean allowed = true;
        if (path.equals("/api/v1/auth/refresh")) {
            allowed = rateLimits.allowRefresh(ip);
        } else if (isAuthPath(path)) {
            allowed = rateLimits.allowAuth(ip);
        } else if (isUnlock(method, path)) {
            allowed = rateLimits.allowUnlock(ip);
        } else if (isContactSubmit(method, path)) {
            allowed = rateLimits.allowContactSubmit(ip);
        } else if (isAnalyticsWrite(method, path)) {
            allowed = rateLimits.allowAnalytics(ip);
        } else if (isPublicRead(method, path)) {
            allowed = rateLimits.allowPublicRead(ip);
        }

        if (!allowed) {
            writeTooManyRequests(request, response);
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean isAuthPath(String path) {
        return path.startsWith("/api/v1/auth/");
    }

    private boolean isUnlock(String method, String path) {
        return "POST".equalsIgnoreCase(method)
                && path.startsWith("/api/v1/public/pages/")
                && path.endsWith("/unlock");
    }

    private boolean isContactSubmit(String method, String path) {
        return "POST".equalsIgnoreCase(method)
                && path.startsWith("/api/v1/public/pages/")
                && path.endsWith("/contacts");
    }

    private boolean isAnalyticsWrite(String method, String path) {
        return "POST".equalsIgnoreCase(method)
                && path.startsWith("/api/v1/public/pages/")
                && (path.endsWith("/views") || path.endsWith("/clicks"));
    }

    /** GET on public pages/QR/vCard — potentially expensive (QR/vCard generation). */
    private boolean isPublicRead(String method, String path) {
        return "GET".equalsIgnoreCase(method) && path.startsWith("/api/v1/public/")
                && !path.equals("/api/v1/public/tls-check"); // chamado pelo Caddy, não pelo visitante;
    }

    private void writeTooManyRequests(HttpServletRequest request, HttpServletResponse response) throws IOException {
        problemDetailWriter.write(request, response, HttpStatus.TOO_MANY_REQUESTS, "Muitas requisições",
                "Você fez muitas requisições. Aguarde um instante e tente novamente.");
    }
}
