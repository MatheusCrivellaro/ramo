package bio.ramo.api.page;

/** Ajustes finos da página: nome, foto, alinhamento, botões, redes e entrada. Nulo = padrão. */
public record PageDetails(
        String nameSize,
        String nameCase,
        String nameColor,
        String align,
        String avatarSize,
        String buttonText,
        Boolean buttonArrow,
        String spacing,
        String socialStyle,
        String socialPosition,
        String entrance) {}
