package bio.ramo.api.auth;

import bio.ramo.api.auth.dto.LoginRequest;
import bio.ramo.api.auth.dto.RegisterRequest;
import bio.ramo.api.auth.dto.TokenResponse;
import bio.ramo.api.config.AppProperties;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    static final String REFRESH_COOKIE = "ramo_refresh";
    private static final String COOKIE_PATH = "/api/v1/auth";

    private final AuthService authService;
    private final AppProperties props;
    private final PasswordService passwords;

    public AuthController(AuthService authService, AppProperties props, PasswordService passwords) {
        this.passwords = passwords;
        this.authService = authService;
        this.props = props;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(@Valid @RequestBody RegisterRequest req) {
        var userId = authService.register(req.email(), req.password(), req.slug(), req.displayName());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("id", userId.toString(), "slug", req.slug().toLowerCase()));
    }

    @PostMapping("/login")
    public ResponseEntity<TokenResponse> login(@Valid @RequestBody LoginRequest req) {
        var result = authService.login(req.email(), req.password());
        return withRefreshCookie(result);
    }

    public record ForgotRequest(
            @jakarta.validation.constraints.NotBlank(message = "é obrigatório")
            @jakarta.validation.constraints.Size(max = 254, message = "é longo demais") String email) {}

    public record ResetRequest(
            @jakarta.validation.constraints.NotBlank(message = "é obrigatório")
            @jakarta.validation.constraints.Size(max = 100, message = "é longo demais") String token,
            @jakarta.validation.constraints.NotBlank(message = "é obrigatória")
            @jakarta.validation.constraints.Size(min = 8, max = 100, message = "deve ter entre 8 e 100 caracteres")
            String password) {}

    /** Sempre 202: a resposta não conta se o e-mail tem conta. */
    @PostMapping("/forgot")
    public ResponseEntity<Void> forgot(@Valid @RequestBody ForgotRequest req) {
        passwords.requestReset(req.email());
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/reset")
    public ResponseEntity<Void> reset(@Valid @RequestBody ResetRequest req) {
        passwords.reset(req.token(), req.password());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/refresh")
    public ResponseEntity<TokenResponse> refresh(
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken) {
        var result = authService.refresh(refreshToken);
        return withRefreshCookie(result);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken) {
        authService.logout(refreshToken);
        ResponseCookie cleared = baseCookie("", Duration.ZERO).build();
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cleared.toString())
                .build();
    }

    private ResponseEntity<TokenResponse> withRefreshCookie(AuthService.AuthResult result) {
        ResponseCookie cookie = baseCookie(result.refreshTokenValue(),
                Duration.ofSeconds(props.getJwt().getRefreshTokenTtlSeconds())).build();
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(new TokenResponse(result.accessToken(), result.expiresIn()));
    }

    private ResponseCookie.ResponseCookieBuilder baseCookie(String value, Duration maxAge) {
        return ResponseCookie.from(REFRESH_COOKIE, value)
                .httpOnly(true)
                .secure(props.getJwt().isCookieSecure())
                .sameSite("Strict")
                .path(COOKIE_PATH)
                .maxAge(maxAge);
    }
}
