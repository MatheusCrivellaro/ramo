package bio.ramo.api.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Per-user rate limiting for authenticated writes on /my/**. Registered AFTER the
 * bearer-token filter so the SecurityContext (and thus the JWT sub) is populated;
 * unauthenticated requests carry no sub and are left for the authorization filter
 * to reject with 401.
 */
public class UserRateLimitFilter extends OncePerRequestFilter {

    private final RateLimitService rateLimits;
    private final ProblemDetailWriter problemDetailWriter;

    public UserRateLimitFilter(RateLimitService rateLimits, ProblemDetailWriter problemDetailWriter) {
        this.rateLimits = rateLimits;
        this.problemDetailWriter = problemDetailWriter;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        if (isMyWrite(request.getMethod(), request.getRequestURI())) {
            String sub = currentSub();
            if (sub != null && !rateLimits.allowUserWrite(sub)) {
                problemDetailWriter.write(request, response, HttpStatus.TOO_MANY_REQUESTS, "Muitas requisições",
                        "Você fez muitas requisições. Aguarde um instante e tente novamente.");
                return;
            }
        }
        chain.doFilter(request, response);
    }

    private boolean isMyWrite(String method, String path) {
        if (!path.startsWith("/api/v1/my/")) return false;
        return switch (method.toUpperCase()) {
            case "POST", "PUT", "PATCH", "DELETE" -> true;
            default -> false;
        };
    }

    private String currentSub() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return (auth != null && auth.getPrincipal() instanceof Jwt jwt) ? jwt.getSubject() : null;
    }
}
