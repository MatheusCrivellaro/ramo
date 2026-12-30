package bio.ramo.api.page;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class OpenNowServiceTest {

    private final OpenNowService service = new OpenNowService();
    private final ZoneId SP = ZoneId.of("America/Sao_Paulo");

    private OpenNowConfig enabled() {
        OpenNowConfig c = new OpenNowConfig();
        c.setEnabled(true);
        c.setTimezone("America/Sao_Paulo");
        return c;
    }

    private BusinessHours hours(int day, int openH, int closeH) {
        return new BusinessHours(null, day, LocalTime.of(openH, 0), LocalTime.of(closeH, 0));
    }

    @Test
    void disabledReturnsNoLabel() {
        var result = service.compute(new OpenNowConfig(), List.of());
        assertThat(result.enabled()).isFalse();
        assertThat(result.label()).isNull();
    }

    @Test
    void openNowShowsClosingTime() {
        // Wednesday 2026-07-08 at 10:00, open 08-18.
        ZonedDateTime now = ZonedDateTime.of(2026, 7, 8, 10, 0, 0, 0, SP);
        var result = service.compute(enabled(), List.of(hours(3, 8, 18)), now);
        assertThat(result.open()).isTrue();
        assertThat(result.label()).isEqualTo("Aberto · fecha às 18h");
    }

    @Test
    void closedBeforeOpeningToday() {
        // Wednesday at 07:00, opens 08.
        ZonedDateTime now = ZonedDateTime.of(2026, 7, 8, 7, 0, 0, 0, SP);
        var result = service.compute(enabled(), List.of(hours(3, 8, 18)), now);
        assertThat(result.open()).isFalse();
        assertThat(result.label()).isEqualTo("Fechado · abre às 8h");
    }

    @Test
    void closedAfterHoursOpensTomorrow() {
        // Wednesday 20:00, next opening is Thursday 08.
        ZonedDateTime now = ZonedDateTime.of(2026, 7, 8, 20, 0, 0, 0, SP);
        var result = service.compute(enabled(),
                List.of(hours(3, 8, 18), hours(4, 8, 18)), now);
        assertThat(result.open()).isFalse();
        assertThat(result.label()).isEqualTo("Fechado · abre amanhã às 8h");
    }

    @Test
    void closedTodayOpensLaterInWeek() {
        // Wednesday 20:00, only open on Saturday (day 6).
        ZonedDateTime now = ZonedDateTime.of(2026, 7, 8, 20, 0, 0, 0, SP);
        var result = service.compute(enabled(), List.of(hours(6, 9, 13)), now);
        assertThat(result.open()).isFalse();
        assertThat(result.label()).isEqualTo("Fechado · abre sábado às 9h");
    }

    @Test
    void noHoursConfiguredIsClosed() {
        ZonedDateTime now = ZonedDateTime.of(2026, 7, 8, 12, 0, 0, 0, SP);
        var result = service.compute(enabled(), List.of(), now);
        assertThat(result.open()).isFalse();
        assertThat(result.label()).isEqualTo("Fechado");
    }

    @Test
    void formatsHalfHour() {
        ZonedDateTime now = ZonedDateTime.of(2026, 7, 8, 10, 0, 0, 0, SP);
        BusinessHours h = new BusinessHours(null, 3, LocalTime.of(8, 0), LocalTime.of(18, 30));
        var result = service.compute(enabled(), List.of(h), now);
        assertThat(result.label()).isEqualTo("Aberto · fecha às 18h30");
    }

    @Test
    void openWindowClosingAtMidnight() {
        // Quarta 22:00, bar aberto das 18:00 até a meia-noite (fecha às 00:00).
        ZonedDateTime now = ZonedDateTime.of(2026, 7, 8, 22, 0, 0, 0, SP);
        var result = service.compute(enabled(), List.of(hours(3, 18, 0)), now);
        assertThat(result.open()).isTrue();
        assertThat(result.label()).startsWith("Aberto");
    }
}
