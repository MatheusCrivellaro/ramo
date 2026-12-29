package bio.ramo.api.page.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.List;

/** Full replacement of the weekly hours. */
public record UpdateHoursRequest(
        @NotNull @Valid List<HourInput> hours
) {
    public record HourInput(
            @NotNull @Min(1) @Max(7) Integer dayOfWeek,
            @NotNull @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "hora inválida (HH:mm)") String opensAt,
            @NotNull @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "hora inválida (HH:mm)") String closesAt) {}
}
