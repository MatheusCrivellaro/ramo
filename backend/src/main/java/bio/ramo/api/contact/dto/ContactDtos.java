package bio.ramo.api.contact.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class ContactDtos {

    private ContactDtos() {}

    public record PublicContactRequest(
            @NotBlank(message = "é obrigatório") @Size(max = 80, message = "é longo demais") String name,
            @Email(message = "deve ser um e-mail válido") @Size(max = 254, message = "é longo demais") String email,
            @Size(max = 20, message = "é longo demais") String phone,
            Boolean consent,
            /** Honeypot: campo invisível para humanos; preenchido => bot (202 sem gravar). */
            @Size(max = 200) String website
    ) {}

    public record ContactResponse(
            String id,
            String name,
            String email,
            String phone,
            String consentText,
            Instant createdAt,
            /** Acima do limite do plano: guardado, mas mascarado até assinar. */
            boolean locked
    ) {}
}
