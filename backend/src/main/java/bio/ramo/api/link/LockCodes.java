package bio.ramo.api.link;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.UUID;

/**
 * Hash do código de lock de link. NÃO é credencial de usuário — o lock é
 * fricção intencional, não segurança — então SHA-256 com salt (id da página)
 * basta; BCrypt seria custo por requisição sem ganho real.
 */
public final class LockCodes {

    private LockCodes() {}

    public static String hash(UUID pageId, String code) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest((pageId + ":" + code.trim()).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponível", e);
        }
    }

    /** Comparação em tempo constante — não vaza prefixos do código por timing. */
    public static boolean matches(UUID pageId, String code, String storedHash) {
        if (code == null || storedHash == null) {
            return false;
        }
        return MessageDigest.isEqual(
                hash(pageId, code).getBytes(StandardCharsets.UTF_8),
                storedHash.getBytes(StandardCharsets.UTF_8));
    }
}
