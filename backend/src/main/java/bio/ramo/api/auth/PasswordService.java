package bio.ramo.api.auth;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.mail.MailService;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Esqueci a senha e troca de senha. Ambas derrubam as outras sessões. */
@Service
public class PasswordService {

    private static final Duration TTL = Duration.ofMinutes(60);

    private final UserRepository users;
    private final PasswordResetRepository resets;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final MailService mail;

    public PasswordService(UserRepository users, PasswordResetRepository resets, RefreshTokenRepository refreshTokens,
                           PasswordEncoder encoder, MailService mail) {
        this.users = users;
        this.resets = resets;
        this.refreshTokens = refreshTokens;
        this.encoder = encoder;
        this.mail = mail;
    }

    /** Não revela se o e-mail existe; no máximo um envio a cada 2 minutos por conta. */
    @Transactional
    public void requestReset(String email) {
        User user = users.findByEmailIgnoreCase(email.trim()).orElse(null);
        if (user == null || resets.existsByUserIdAndCreatedAtAfter(user.getId(), Instant.now().minusSeconds(120))) {
            return;
        }
        resets.invalidateAllFor(user.getId());
        String raw = Tokens.generateOpaque();
        resets.save(new PasswordReset(user.getId(), Tokens.sha256Hex(raw), Instant.now().plus(TTL)));
        // O token vai no fragmento (#): não chega a servidor, log nem cabeçalho Referer.
        mail.send(new MailService.Message(user.getEmail(), "Crie uma nova senha para o Ramo",
                "Vamos criar uma senha nova",
                new String[] { "Alguém pediu para trocar a senha da sua conta no Ramo. O link vale por 1 hora e só funciona uma vez.",
                        "Se não foi você, ignore este e-mail: a senha atual continua valendo." },
                "Criar nova senha", "/redefinir#" + raw));
    }

    @Transactional
    public void reset(String rawToken, String newPassword) {
        String hash = Tokens.sha256Hex(rawToken);
        PasswordReset reset = resets.findByTokenHash(hash).orElseThrow(PasswordService::invalidLink);
        if (resets.consume(hash, Instant.now()) == 0) throw invalidLink();
        User user = users.findById(reset.getUserId()).orElseThrow(PasswordService::invalidLink);
        user.setPasswordHash(encoder.encode(newPassword));
        users.save(user);
        resets.invalidateAllFor(user.getId());
        refreshTokens.revokeAllForUser(user.getId());
    }

    @Transactional
    public void change(UUID userId, String currentPassword, String newPassword) {
        User user = requirePassword(userId, currentPassword);
        user.setPasswordHash(encoder.encode(newPassword));
        users.save(user);
        resets.invalidateAllFor(userId);
        refreshTokens.revokeAllForUser(userId);
    }

    /** Confirma a senha antes de operações sensíveis. 400, e não 401: a sessão continua válida. */
    @Transactional(readOnly = true)
    public User requirePassword(UUID userId, String password) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.unauthorized("Sessão inválida."));
        if (!encoder.matches(password, user.getPasswordHash())) {
            throw ApiException.badRequest("A senha atual não confere.");
        }
        return user;
    }

    private static ApiException invalidLink() {
        return ApiException.badRequest("Este link expirou ou já foi usado. Peça um novo.");
    }
}
