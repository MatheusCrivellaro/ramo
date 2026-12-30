package bio.ramo.api.link.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class GroupRequests {

    private GroupRequests() {}

    public record CreateGroup(
            @Size(max = 80, message = "é longo demais") String title,
            Boolean collapsible,
            @Pattern(regexp = "lista|grade-2|grade-3", message = "layout inválido") String layout
    ) {}

    public record UpdateGroup(
            @Size(max = 80, message = "é longo demais") String title,
            Boolean collapsible,
            @Pattern(regexp = "lista|grade-2|grade-3", message = "layout inválido") String layout
    ) {}
}
