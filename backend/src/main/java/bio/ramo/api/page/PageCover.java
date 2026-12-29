package bio.ramo.api.page;

import java.util.List;

/** Banner no alto da página. Só {@code type} é obrigatório; persistido como JSON. */
public record PageCover(
        String type,
        String cor,
        List<String> cores,
        String imagemUrl,
        String estilo,   // estampa
        String altura,
        String forma,    // recorte da borda de baixo
        String foco,     // parte da foto que aparece
        Integer veu,
        String avatar,   // "sobre" o banner ou "abaixo" dele
        String texto) {

    public PageCover(String type, String cor, List<String> cores, String imagemUrl) {
        this(type, cor, cores, imagemUrl, null, null, null, null, null, null, null);
    }
}
