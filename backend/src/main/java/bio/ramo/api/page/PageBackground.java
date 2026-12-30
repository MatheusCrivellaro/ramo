package bio.ramo.api.page;

import java.util.List;

/** Fundo da página. Forma variável por {@code type}; persistido como JSON. */
public record PageBackground(
        String type,
        String cor,
        String estilo,
        List<String> cores,
        Object direcao,   // number (ângulo) ou "radial" — Jackson preserva o tipo da união do contrato
        String imagemUrl,
        Integer veu) {}
