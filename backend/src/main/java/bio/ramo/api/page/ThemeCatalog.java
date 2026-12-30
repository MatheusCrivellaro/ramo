package bio.ramo.api.page;

import java.util.Set;

/** Ids congelados do catálogo visual (fonte: docs/personalizacao-pagina.md §2). */
public final class ThemeCatalog {

    private ThemeCatalog() {}

    public static final Set<String> DEGRADES = Set.of(
            "ipe-ao-sol", "mata-funda", "madrugada", "cerrado", "praia", "orquidea", "ceu-limpo", "brasa");
    public static final Set<String> TEXTURAS = Set.of("pontinhos", "grade", "listras", "ondas", "papel",
            "azulejo", "ladrilho", "xadrez");
    public static final Set<String> ESTAMPAS =
            Set.of("listras", "xadrez", "bolinhas", "ondas", "confete", "azulejo");
    public static final Set<String> BOTANICOS = Set.of("folhas", "raminhos", "flores");
    public static final Set<String> ANIMADOS = Set.of("aurora", "respira");

    private static final Set<String> FUNDOS_PRO = Set.of("imagem", "animado", "botanico", "degrade-custom");
    private static final Set<String> BOTOES_PRO = Set.of("vidro", "degrade");

    /** Usa recurso visual do Pro? Espelhado em frontend/src/utils/themePro.ts. */
    public static boolean isPremium(Theme t) {
        return (t.getBackground() != null && FUNDOS_PRO.contains(t.getBackground().type()))
                || BOTOES_PRO.contains(t.getButtonStyle() == null ? "" : t.getButtonStyle())
                || (t.getCover() != null && "imagem".equals(t.getCover().type()));
    }

    /** Estilos válidos para um tipo de fundo; null se o tipo não usa estilo de catálogo. */
    public static Set<String> estilosFor(String backgroundType) {
        return switch (backgroundType == null ? "" : backgroundType) {
            case "degrade" -> DEGRADES;
            case "textura" -> TEXTURAS;
            case "botanico" -> BOTANICOS;
            case "animado" -> ANIMADOS;
            default -> null;
        };
    }
}
