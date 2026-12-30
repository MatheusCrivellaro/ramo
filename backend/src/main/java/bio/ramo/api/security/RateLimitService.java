package bio.ramo.api.security;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import java.time.Duration;
import java.util.function.Supplier;
import org.springframework.stereotype.Service;

/**
 * In-memory per-key rate limiting via Bucket4j. Buckets live in Caffeine caches
 * bounded by size and idle TTL, so a flood of distinct keys (e.g. spoofed IPs or
 * IPv6 churn) cannot grow memory without limit. Fine for a single instance; a
 * distributed setup would move this to a shared store (Redis).
 */
@Service
public class RateLimitService {

    private static final int DEFAULT_MAX_KEYS = 50_000;
    private static final Duration DEFAULT_IDLE_TTL = Duration.ofMinutes(10); // >= a janela dos baldes

    private final Cache<String, Bucket> authBuckets;
    private final Cache<String, Bucket> analyticsBuckets;
    private final Cache<String, Bucket> publicReadBuckets;
    private final Cache<String, Bucket> userWriteBuckets;
    private final Cache<String, Bucket> unlockBuckets;
    private final Cache<String, Bucket> contactBuckets;
    private final Cache<String, Bucket> refreshBuckets;

    public RateLimitService() {
        this(DEFAULT_MAX_KEYS, DEFAULT_IDLE_TTL);
    }

    /** Visível para teste: permite forçar um teto pequeno e verificar a eviction. */
    RateLimitService(int maxKeys, Duration idleTtl) {
        this.authBuckets = newCache(maxKeys, idleTtl);
        this.analyticsBuckets = newCache(maxKeys, idleTtl);
        this.publicReadBuckets = newCache(maxKeys, idleTtl);
        this.userWriteBuckets = newCache(maxKeys, idleTtl);
        this.unlockBuckets = newCache(maxKeys, idleTtl);
        this.contactBuckets = newCache(maxKeys, idleTtl);
        this.refreshBuckets = newCache(maxKeys, idleTtl);
    }

    /** Auth endpoints: 10 requests per minute per IP. */
    public boolean allowAuth(String ip) {
        return bucket(authBuckets, ip, () -> newBucket(10, Duration.ofMinutes(1))).tryConsume(1);
    }

    /** Renovação de sessão: roda a cada abertura do painel, e um escritório inteiro divide o mesmo IP.
     *  Separada do login para não gastar as tentativas de quem está digitando a senha. */
    public boolean allowRefresh(String ip) {
        return bucket(refreshBuckets, ip, () -> newBucket(60, Duration.ofMinutes(1))).tryConsume(1);
    }

    /** Public analytics endpoints: 60 requests per minute per IP. */
    public boolean allowAnalytics(String ip) {
        return bucket(analyticsBuckets, ip, () -> newBucket(60, Duration.ofMinutes(1))).tryConsume(1);
    }

    /** Public read endpoints (page, QR, vCard): 120 requests per minute per IP. */
    public boolean allowPublicRead(String ip) {
        return bucket(publicReadBuckets, ip, () -> newBucket(120, Duration.ofMinutes(1))).tryConsume(1);
    }

    /** Authenticated writes on /my/**: 120 requests per minute per user (JWT sub) — folga
     *  para o autosave do painel (várias seções + create/delete/reorder), ainda barrando abuso. */
    public boolean allowUserWrite(String userSub) {
        return bucket(userWriteBuckets, userSub, () -> newBucket(120, Duration.ofMinutes(1))).tryConsume(1);
    }

    /** Unlock de link protegido: 5 tentativas por minuto por IP (aceite da fase). */
    public boolean allowUnlock(String ip) {
        return bucket(unlockBuckets, ip, () -> newBucket(5, Duration.ofMinutes(1))).tryConsume(1);
    }

    /** Envio de contato (bloco "Receber novidades"): 5 por minuto por IP. */
    public boolean allowContactSubmit(String ip) {
        return bucket(contactBuckets, ip, () -> newBucket(5, Duration.ofMinutes(1))).tryConsume(1);
    }

    private static Cache<String, Bucket> newCache(int maxKeys, Duration idleTtl) {
        return Caffeine.newBuilder()
                .maximumSize(maxKeys)
                .expireAfterAccess(idleTtl)
                .build();
    }

    private Bucket bucket(Cache<String, Bucket> cache, String key, Supplier<Bucket> factory) {
        return cache.get(key == null ? "unknown" : key, k -> factory.get());
    }

    private Bucket newBucket(long capacity, Duration period) {
        Bandwidth limit = Bandwidth.builder()
                .capacity(capacity)
                .refillGreedy(capacity, period)
                .build();
        return Bucket.builder().addLimit(limit).build();
    }

    /** Hook de teste: número aproximado de chaves no cache de auth (após limpeza pendente). */
    long estimatedAuthKeys() {
        authBuckets.cleanUp();
        return authBuckets.estimatedSize();
    }
}
