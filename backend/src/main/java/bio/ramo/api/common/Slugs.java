package bio.ramo.api.common;

import java.util.Set;
import java.util.regex.Pattern;

/** Slug rules shared by validation and services. */
public final class Slugs {

    /** ^[a-z0-9][a-z0-9-]{2,29}$ — 3 to 30 chars, lowercase, digits and hyphen. */
    public static final String PATTERN = "^[a-z0-9][a-z0-9-]{2,29}$";
    private static final Pattern COMPILED = Pattern.compile(PATTERN);

    /** Reserved slugs that users may never claim. */
    public static final Set<String> RESERVED = Set.of(
            "admin", "api", "app", "www", "login", "logout", "register", "auth",
            "ramo", "ajuda", "suporte", "sobre", "termos", "privacidade", "contato",
            "me", "my", "public", "static", "assets", "health", "status", "root",
            "dashboard", "settings", "config", "billing", "pricing", "blog", "docs",
            "entrar", "criar", "painel", "recursos", "planos", "exemplos", "modelos",
            "esqueci", "redefinir", "arquivos", "conta", "precos", "assinar", "checkout", "dev",
            "robots", "sitemap", "favicon", "og", "webhooks", "denunciar", "vendas",
            // Pasta de fotos do site e as lojas de exemplo (frontend/src/data/exemplos.ts).
            "fotos", "cafejardim", "barbearia-do-nando", "atelie-da-bia", "doces-da-lu", "treina-com-caio", "trio-mare");

    private Slugs() {}

    public static boolean isValid(String slug) {
        return slug != null && COMPILED.matcher(slug).matches();
    }

    public static boolean isReserved(String slug) {
        return slug != null && RESERVED.contains(slug.toLowerCase());
    }
}
