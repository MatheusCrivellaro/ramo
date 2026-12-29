package bio.ramo.api.auth;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.common.Slugs;
import bio.ramo.api.config.AppProperties;
import bio.ramo.api.mail.MailService;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.security.JwtService;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository users;
    private final PageRepository pages;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AppProperties props;

    /**
     * A valid BCrypt hash of a random secret, matched against when the e-mail does
     * not exist. Generated with the same encoder (and cost) as real passwords, so
     * login spends equivalent CPU whether or not the account exists — closing the
     * timing side-channel that would otherwise enable account enumeration.
     */
    private final String dummyHash;

    private final MailService mail;

    public AuthService(UserRepository users, PageRepository pages, MailService mail,
                       RefreshTokenRepository refreshTokens, PasswordEncoder passwordEncoder,
                       JwtService jwtService, AppProperties props) {
        this.users = users;
        this.mail = mail;
        this.pages = pages;
        this.refreshTokens = refreshTokens;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.props = props;
        this.dummyHash = passwordEncoder.encode("ramo-timing-equalizer-" + UUID.randomUUID());
    }

    /** Result carrying the access token and the raw refresh token for the cookie. */
    public record AuthResult(String accessToken, long expiresIn, String refreshTokenValue) {}

    @Transactional
    public UUID register(String email, String rawPassword, String slug, String displayName) {
        String normalizedSlug = slug.toLowerCase();
        if (!Slugs.isValid(normalizedSlug) || Slugs.isReserved(normalizedSlug)) {
            // Reserved/invalid slug — safe to be specific (slugs are public).
            throw ApiException.badRequest("Este endereço não está disponível.");
        }
        if (pages.existsBySlug(normalizedSlug)) {
            throw ApiException.conflict("Este endereço (slug) já está em uso.");
        }
        if (users.existsByEmailIgnoreCase(email)) {
            // Generic message to avoid account enumeration.
            throw ApiException.conflict("Não foi possível concluir o cadastro com estes dados.");
        }

        User user = new User(email.toLowerCase(), passwordEncoder.encode(rawPassword), displayName);
        users.save(user);

        Page page = new Page(user.getId(), normalizedSlug, displayName);
        page.setPublished(false);
        page.getTheme().setPreset("vitrine");
        page.getTheme().setAccentColor("#2340E0");
        page.getTheme().setFontPair("popular");
        page.getTheme().setLivingTheme(false);
        pages.save(page);

        mail.send(new MailService.Message(user.getEmail(), "Sua página no Ramo está criada",
                "Boas-vindas ao Ramo, " + displayName,
                new String[] {
                        "Sua página ainda está de porta fechada: só você vê. Coloque o WhatsApp, os links e o horário, e publique quando estiver do seu jeito.",
                        "O endereço é " + props.getPublicBaseUrl().replaceFirst("^https?://", "") + "/" + normalizedSlug + "." },
                "Continuar minha página", "/painel"));
        return user.getId();
    }

    @Transactional
    public AuthResult login(String email, String rawPassword) {
        User user = users.findByEmailIgnoreCase(email).orElse(null);
        // Always run a BCrypt comparison — against the real hash if the user exists,
        // otherwise against a dummy hash — so timing does not reveal whether the
        // account exists. Generic error either way.
        String hashToCheck = user != null ? user.getPasswordHash() : dummyHash;
        boolean matches = passwordEncoder.matches(rawPassword, hashToCheck);
        if (user == null || !matches) {
            throw ApiException.unauthorized("E-mail ou senha inválidos.");
        }
        return issueTokens(user).result();
    }

    // noRollbackFor: a exceção de reuso é lançada DEPOIS de revogar a família de tokens; com o
    // rollback padrão a revogação era desfeita e o token roubado continuava valendo.
    @Transactional(noRollbackFor = ApiException.class)
    public AuthResult refresh(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw ApiException.unauthorized("Sessão expirada. Entre novamente.");
        }
        String hash = Tokens.sha256Hex(rawRefreshToken);
        RefreshToken stored = refreshTokens.findByTokenHash(hash)
                .orElseThrow(() -> ApiException.unauthorized("Sessão expirada. Entre novamente."));

        Instant now = Instant.now();
        if (!stored.isActive(now)) {
            // Reuse of a revoked/expired token: revoke the whole family defensively.
            // Exceção: trocado há segundos é corrida entre abas, não roubo — só recusa esta chamada.
            boolean corridaEntreAbas = stored.getRotatedAt() != null
                    && stored.getRotatedAt().isAfter(now.minusSeconds(20));
            if (!corridaEntreAbas) {
                refreshTokens.revokeAllForUser(stored.getUserId());
            }
            throw ApiException.unauthorized("Sessão expirada. Entre novamente.");
        }

        User user = users.findById(stored.getUserId())
                .orElseThrow(() -> ApiException.unauthorized("Sessão expirada. Entre novamente."));

        // Rotate: revoke the old token, issue a new one, and link the rotation for audit.
        stored.setRevoked(true);
        IssuedTokens issued = issueTokens(user);
        stored.setRotatedAt(now);
        stored.setReplacedBy(issued.refreshTokenId());
        refreshTokens.save(stored);
        return issued.result();
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        String hash = Tokens.sha256Hex(rawRefreshToken);
        refreshTokens.findByTokenHash(hash).ifPresent(t -> {
            t.setRevoked(true);
            refreshTokens.save(t);
        });
    }

    /** Access token + refresh, mais o id da nova linha de refresh (para a trilha replaced_by). */
    private record IssuedTokens(AuthResult result, UUID refreshTokenId) {}

    private IssuedTokens issueTokens(User user) {
        var access = jwtService.issueAccessToken(user.getId(), user.getEmail());
        String rawRefresh = Tokens.generateOpaque();
        Instant expiry = Instant.now().plus(props.getJwt().getRefreshTokenTtlSeconds(), ChronoUnit.SECONDS);
        RefreshToken newToken = new RefreshToken(user.getId(), Tokens.sha256Hex(rawRefresh), expiry);
        refreshTokens.save(newToken);
        return new IssuedTokens(
                new AuthResult(access.value(), access.expiresInSeconds(), rawRefresh),
                newToken.getId());
    }
}
