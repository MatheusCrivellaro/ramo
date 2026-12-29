package bio.ramo.api.auth.dto;

import bio.ramo.api.common.Slugs;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "é obrigatório")
        @Email(message = "deve ser um e-mail válido")
        @Size(max = 254, message = "é longo demais")
        String email,

        @NotBlank(message = "é obrigatória")
        @Size(min = 8, max = 100, message = "deve ter entre 8 e 100 caracteres")
        String password,

        @NotBlank(message = "é obrigatório")
        @Pattern(regexp = Slugs.PATTERN,
                message = "deve ter de 3 a 30 caracteres: letras minúsculas, números e hífen")
        String slug,

        @NotBlank(message = "é obrigatório")
        @Size(max = 80, message = "é longo demais")
        String displayName
) {}
