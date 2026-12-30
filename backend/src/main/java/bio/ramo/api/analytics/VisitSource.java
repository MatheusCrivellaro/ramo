package bio.ramo.api.analytics;

import java.util.Set;

/** Origens que a página informa ao registrar a visita. Lista fechada: texto livre viraria dado pessoal. */
public final class VisitSource {

    private static final Set<String> KNOWN = Set.of(
            "direto", "instagram", "whatsapp", "facebook", "tiktok", "google", "youtube", "qr", "outros");

    private VisitSource() {}

    public static String normalize(String raw) {
        if (raw == null || raw.isBlank()) return "direto";
        String s = raw.trim().toLowerCase();
        return KNOWN.contains(s) ? s : "outros";
    }
}
