package bio.ramo.api.user.dto;

import jakarta.validation.constraints.Size;

public record UpdateMeRequest(
        @Size(min = 1, max = 80, message = "deve ter entre 1 e 80 caracteres")
        String displayName,
        Boolean weeklyReport
) {}
