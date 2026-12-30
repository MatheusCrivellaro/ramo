package bio.ramo.api.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Central configuration for Ramo, bound from the {@code app.*} namespace.
 * Defaults here are development-friendly; the {@code prod} profile overrides
 * the secrets via environment variables (see application-prod.properties).
 */
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private final Jwt jwt = new Jwt();
    private final Cors cors = new Cors();
    private final Analytics analytics = new Analytics();
    private final Guardian guardian = new Guardian();
    private final Billing billing = new Billing();
    private final Mail mail = new Mail();
    private final Uploads uploads = new Uploads();

    /** Public base URL used to build QR codes and vCard URLs, e.g. https://ramo.bio */
    private String publicBaseUrl = "http://localhost:5173";

    /**
     * Whether to trust the {@code X-Forwarded-For}/{@code X-Real-IP} headers when
     * resolving the client IP. Enable ONLY when running behind a trusted reverse
     * proxy that overwrites these headers; otherwise a client can spoof its IP and
     * bypass per-IP rate limiting. Default false (uses the socket peer address).
     */
    private boolean trustForwardedHeaders = false;

    /**
     * IPs dos hops de proxy confiáveis que aparecem no X-Forwarded-For. Vazio (default) =>
     * o XFF é ignorado e usa-se o peer do socket. Preencha (via APP_TRUSTED_PROXIES) com os
     * IPs dos seus proxies para extrair o IP real do cliente (o hop mais à direita não-confiável).
     */
    private List<String> trustedProxies = List.of();

    public Jwt getJwt() { return jwt; }
    public Cors getCors() { return cors; }
    public Analytics getAnalytics() { return analytics; }
    public Guardian getGuardian() { return guardian; }
    public Billing getBilling() { return billing; }
    public Mail getMail() { return mail; }
    public Uploads getUploads() { return uploads; }
    public String getPublicBaseUrl() { return publicBaseUrl; }
    public void setPublicBaseUrl(String publicBaseUrl) { this.publicBaseUrl = publicBaseUrl; }
    public boolean isTrustForwardedHeaders() { return trustForwardedHeaders; }
    public void setTrustForwardedHeaders(boolean v) { this.trustForwardedHeaders = v; }
    public List<String> getTrustedProxies() { return trustedProxies; }
    public void setTrustedProxies(List<String> v) { this.trustedProxies = v; }

    public static class Jwt {
        /** HMAC secret for signing access tokens. MUST be >= 32 bytes. */
        private String secret = "dev-only-insecure-secret-change-me-please-32b!";
        /** Access token lifetime in seconds (default 15 minutes). */
        private long accessTokenTtlSeconds = 900;
        /** Refresh token lifetime in seconds (default 30 days). */
        private long refreshTokenTtlSeconds = 60L * 60 * 24 * 30;
        /** Issue refresh cookie with Secure flag (disable only for local http testing). */
        private boolean cookieSecure = true;

        public String getSecret() { return secret; }
        public void setSecret(String secret) { this.secret = secret; }
        public long getAccessTokenTtlSeconds() { return accessTokenTtlSeconds; }
        public void setAccessTokenTtlSeconds(long v) { this.accessTokenTtlSeconds = v; }
        public long getRefreshTokenTtlSeconds() { return refreshTokenTtlSeconds; }
        public void setRefreshTokenTtlSeconds(long v) { this.refreshTokenTtlSeconds = v; }
        public boolean isCookieSecure() { return cookieSecure; }
        public void setCookieSecure(boolean v) { this.cookieSecure = v; }
    }

    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:5173");
        public List<String> getAllowedOrigins() { return allowedOrigins; }
        public void setAllowedOrigins(List<String> v) { this.allowedOrigins = v; }
    }

    public static class Analytics {
        /** Base salt mixed with the daily-rotated component to build the visitor hash. */
        private String salt = "dev-analytics-salt-change-me";
        public String getSalt() { return salt; }
        public void setSalt(String v) { this.salt = v; }
    }

    public static class Guardian {
        /** Whether the scheduled link checker runs. */
        private boolean enabled = true;
        /** Per-request timeout in milliseconds. */
        private int timeoutMs = 4000;
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean v) { this.enabled = v; }
        public int getTimeoutMs() { return timeoutMs; }
        public void setTimeoutMs(int v) { this.timeoutMs = v; }
    }

    /** Cobrança das assinaturas. */
    public static class Billing {
        /** "mercadopago" (produção) ou "simulado" (dev/testes: checkout local, sem dinheiro). */
        private String provider = "simulado";
        private String accessToken = "";
        /** Assinatura secreta do webhook (painel do Mercado Pago > Webhooks). */
        private String webhookSecret = "";
        private String apiBaseUrl = "https://api.mercadopago.com";
        /** Dias de tolerância quando a renovação mensal falha, antes de voltar ao Grátis. */
        private int graceDays = 5;

        public String getProvider() { return provider; }
        public void setProvider(String v) { this.provider = v; }
        public String getAccessToken() { return accessToken; }
        public void setAccessToken(String v) { this.accessToken = v; }
        public String getWebhookSecret() { return webhookSecret; }
        public void setWebhookSecret(String v) { this.webhookSecret = v; }
        public String getApiBaseUrl() { return apiBaseUrl; }
        public void setApiBaseUrl(String v) { this.apiBaseUrl = v; }
        public int getGraceDays() { return graceDays; }
        public void setGraceDays(int v) { this.graceDays = v; }
    }

    /** E-mail transacional. Desligado, as mensagens vão para o log (dev). */
    public static class Mail {
        private boolean enabled = false;
        private String from = "Ramo <oi@ramo.bio>";
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean v) { this.enabled = v; }
        public String getFrom() { return from; }
        public void setFrom(String v) { this.from = v; }
    }

    /** Imagens enviadas pelos donos (avatar, produtos, capas). */
    public static class Uploads {
        private String dir = "./data/arquivos";
        /** Origem pública dos arquivos; vazio = publicBaseUrl. */
        private String baseUrl = "";
        public String getDir() { return dir; }
        public void setDir(String v) { this.dir = v; }
        public String getBaseUrl() { return baseUrl; }
        public void setBaseUrl(String v) { this.baseUrl = v; }
    }
}
