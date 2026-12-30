package bio.ramo.api.link.dto;

import bio.ramo.api.common.SafeUrl;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class LinkRequests {

    private LinkRequests() {}

    public record CreateLink(
            @NotNull(message = "é obrigatório") UUID groupId,
            @NotBlank(message = "é obrigatório") @Size(max = 120, message = "é longo demais") String title,
            @SafeUrl String url,
            @Size(max = 16) String emoji,
            Boolean highlighted,
            Boolean highlightOnlyWhenOpen,
            @Size(max = 24) String badge,
            Instant publishAt,
            Instant expireAt,
            @SafeUrl @Size(max = 2048, message = "é longa demais") String imageUrl,
            @Pattern(regexp = "padrao|miniatura|post|destaque", message = "apresentação inválida") String appearance,
            @Pattern(regexp = "link|texto|produto", message = "tipo inválido") String kind,
            @Size(max = 500, message = "é longo demais") String body,
            @Min(value = 1, message = "deve ser maior que zero")
            @Max(value = 99_999_999, message = "é alto demais")
            Integer priceCents,
            Boolean embedEnabled
    ) {}

    public record UpdateLink(
            UUID groupId,
            @Size(max = 120, message = "é longo demais") String title,
            @SafeUrl String url,
            @Size(max = 16) String emoji,
            Boolean highlighted,
            Boolean highlightOnlyWhenOpen,
            @Size(max = 24) String badge,
            Instant publishAt,
            Instant expireAt,
            @SafeUrl @Size(max = 2048, message = "é longa demais") String imageUrl,
            @Pattern(regexp = "padrao|miniatura|post|destaque", message = "apresentação inválida") String appearance,
            Boolean enabled,
            @Size(max = 500, message = "é longo demais") String body,
            @Min(value = 1, message = "deve ser maior que zero")
            @Max(value = 99_999_999, message = "é alto demais")
            Integer priceCents,
            Boolean embedEnabled,
            @Size(max = 32, message = "é longo demais") String lockCode,
            @Size(max = 80, message = "é longa demais") String lockHint
    ) {}

    public record Reorder(
            @NotNull(message = "é obrigatória") List<UUID> orderedIds
    ) {}
}
