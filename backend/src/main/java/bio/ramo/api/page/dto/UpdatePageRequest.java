package bio.ramo.api.page.dto;

import bio.ramo.api.common.SafeUrl;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import org.openapitools.jackson.nullable.JsonNullable;

/** Partial update of page settings. Null fields are left unchanged. */
public record UpdatePageRequest(
        @Size(max = 80, message = "é longo demais") String displayName,
        @Size(max = 500, message = "é longa demais") String bio,
        @SafeUrl String avatarUrl,
        Boolean published,
        @Valid ThemeInput theme,
        @Valid OpenNowInput openNow,
        @Valid PixInput pix,
        @Valid VCardInput vcard,
        @Valid List<SocialInput> social,
        @Size(max = 70, message = "é longo demais") String seoTitle,
        @Size(max = 160, message = "é longa demais") String seoDescription,
        @Valid PauseInput pause,
        @Valid GoogleInput google,
        @Valid ContactCaptureInput contactCapture
) {
    public record ThemeInput(
            @Pattern(regexp = "mata|noite|areia|ipe|vitrine|lousa|bala", message = "preset inválido") String preset,
            @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String accentColor,
            @Pattern(regexp = "arredondado|folha|reto|pilula", message = "forma inválida") String buttonShape,
            @Pattern(regexp = "organico|classico|moderno|editorial|amigavel|impacto|tecnico|elegante|popular"
                    + "|manuscrito|delicado|letreiro|cartaz|revista|geometrico|vintage|retro|autoral|limpo",
                    message = "par tipográfico inválido") String fontPair,
            Boolean showStem,
            Boolean livingTheme,
            @Pattern(regexp = "^(broto|trepadeira|bambu|orvalho)?$", message = "estilo de caule inválido") String stemStyle,
            @Pattern(regexp = "cartao|cheio|contorno|sombra-dura|vidro|flutuante|degrade",
                    message = "estilo de botão inválido") String buttonStyle,
            @Pattern(regexp = "elevar|encher|brilho|pressionar", message = "animação inválida") String buttonHover,
            @Pattern(regexp = "compacto|medio|confortavel", message = "densidade inválida") String buttonSize,
            @Pattern(regexp = "^(#[0-9a-fA-F]{6})?$", message = "cor inválida") String accentColor2,
            @Pattern(regexp = "^(#[0-9a-fA-F]{6})?$", message = "cor inválida") String cardColor,
            @Pattern(regexp = "^(#[0-9a-fA-F]{6})?$", message = "cor inválida") String cardTextColor,
            @Pattern(regexp = "^(#[0-9a-fA-F]{6})?$", message = "cor inválida") String textColor,
            @Pattern(regexp = "circulo|quadrado|folha|arco|nenhuma", message = "forma de avatar inválida") String avatarShape,
            Boolean avatarFrame,
            @Size(max = 32) String namedTheme,
            @Valid JsonNullable<BackgroundInput> background,
            @Valid JsonNullable<CoverInput> cover,
            @Valid JsonNullable<DetailsInput> details) {

        public record BackgroundInput(
                @Pattern(regexp = "solido|degrade|degrade-custom|textura|botanico|animado|imagem",
                        message = "tipo de fundo inválido") String type,
                @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String cor,
                @Size(max = 32) String estilo,
                List<String> cores,
                Object direcao,
                @SafeUrl @Size(max = 2048, message = "é longa demais") String imagemUrl,
                @Min(value = 45, message = "véu fora da faixa")
                @Max(value = 70, message = "véu fora da faixa") Integer veu) {}

        public record CoverInput(
                @Pattern(regexp = "cor|degrade|estampa|imagem|toldo", message = "tipo de capa inválido") String type,
                @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String cor,
                List<String> cores,
                @SafeUrl @Size(max = 2048, message = "é longa demais") String imagemUrl,
                @Size(max = 32) String estilo,
                @Pattern(regexp = "baixa|media|alta", message = "altura inválida") String altura,
                @Pattern(regexp = "reto|curva|onda|diagonal|cartao", message = "recorte inválido") String forma,
                @Pattern(regexp = "topo|centro|base", message = "posição da foto inválida") String foco,
                @Min(value = 0, message = "véu fora da faixa")
                @Max(value = 70, message = "véu fora da faixa") Integer veu,
                @Pattern(regexp = "sobre|abaixo", message = "posição do perfil inválida") String avatar,
                @Size(max = 60, message = "é longa demais") String texto) {}

        public record DetailsInput(
                @Pattern(regexp = "pequeno|medio|grande|enorme", message = "tamanho inválido") String nameSize,
                @Pattern(regexp = "normal|maiusculas", message = "caixa inválida") String nameCase,
                @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String nameColor,
                @Pattern(regexp = "centro|esquerda", message = "alinhamento inválido") String align,
                @Pattern(regexp = "pequeno|medio|grande", message = "tamanho inválido") String avatarSize,
                @Pattern(regexp = "esquerda|centro", message = "alinhamento inválido") String buttonText,
                Boolean buttonArrow,
                @Pattern(regexp = "junto|medio|solto", message = "espaço inválido") String spacing,
                @Pattern(regexp = "contorno|cheio|simples", message = "estilo inválido") String socialStyle,
                @Pattern(regexp = "fim|topo", message = "posição inválida") String socialPosition,
                @Pattern(regexp = "subir|surgir|deslizar|nenhuma", message = "entrada inválida") String entrance) {}
    }

    public record OpenNowInput(
            Boolean enabled,
            @Size(max = 64) String timezone) {}

    public record PixInput(
            Boolean enabled,
            @Size(max = 20) String keyType,
            @Size(max = 140) String key,
            @Size(max = 140) String merchantName,
            @Size(max = 3, message = "aceita no máximo 3 sugestões") List<String> suggestedAmounts) {}

    public record VCardInput(
            Boolean enabled,
            @Size(max = 30) String phone,
            @Email(message = "deve ser um e-mail válido") @Size(max = 254) String email) {}

    public record SocialInput(
            @Size(max = 40) String platform,
            @SafeUrl String url) {}

    public record PauseInput(
            Boolean enabled,
            @Size(max = 200, message = "é longa demais") String message,
            JsonNullable<java.time.LocalDate> until) {}

    public record GoogleInput(
            Boolean enabled,
            JsonNullable<BigDecimal> rating,
            @SafeUrl @Size(max = 2048, message = "é longa demais") String reviewUrl) {}

    public record ContactCaptureInput(
            Boolean enabled) {}
}
