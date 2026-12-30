package bio.ramo.api.page;

import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.stereotype.Service;

/**
 * Computes the ready-to-render "Aberto agora" label in the page's timezone.
 * Windows are assumed not to cross midnight; a window may close exactly at
 * midnight (closesAt == 00:00), which is treated as end-of-day (24:00).
 */
@Service
public class OpenNowService {

    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");
    private static final String[] WEEKDAY = {
            "", "segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"
    };

    public record Result(boolean enabled, boolean open, String label, String timezone) {}

    public Result compute(OpenNowConfig config, List<BusinessHours> hours) {
        return compute(config, hours, ZonedDateTime.now(safeZone(config.getTimezone())));
    }

    /** Overload with an explicit clock, for testing. */
    public Result compute(OpenNowConfig config, List<BusinessHours> hours, ZonedDateTime now) {
        String tz = config.getTimezone();
        if (!config.isEnabled()) {
            return new Result(false, false, null, tz);
        }

        int today = now.getDayOfWeek().getValue(); // 1..7
        LocalTime nowTime = now.toLocalTime();

        // Currently inside an open window today?
        Optional<BusinessHours> current = hours.stream()
                .filter(h -> h.getDayOfWeek() == today)
                .filter(h -> !nowTime.isBefore(h.getOpensAt())
                        && (h.getClosesAt().equals(LocalTime.MIDNIGHT) || nowTime.isBefore(h.getClosesAt())))
                .findFirst();
        if (current.isPresent()) {
            String label = "Aberto · fecha às " + formatTime(current.get().getClosesAt());
            return new Result(true, true, label, tz);
        }

        // Find the next opening, scanning today (later) and up to 7 days ahead.
        for (int offset = 0; offset <= 7; offset++) {
            final int off = offset;
            final int day = ((today - 1 + offset) % 7) + 1;
            final LocalTime after = (offset == 0) ? nowTime : LocalTime.MIN;
            Optional<BusinessHours> next = hours.stream()
                    .filter(h -> h.getDayOfWeek() == day)
                    .filter(h -> h.getOpensAt().isAfter(after) || (off > 0 && !h.getOpensAt().isBefore(after)))
                    .min((a, b) -> a.getOpensAt().compareTo(b.getOpensAt()));
            if (next.isPresent()) {
                String time = formatTime(next.get().getOpensAt());
                String when;
                if (offset == 0) {
                    when = "abre às " + time;
                } else if (offset == 1) {
                    when = "abre amanhã às " + time;
                } else {
                    when = "abre " + WEEKDAY[day] + " às " + time;
                }
                return new Result(true, false, "Fechado · " + when, tz);
            }
        }

        // No hours configured at all → simply closed.
        return new Result(true, false, "Fechado", tz);
    }

    private ZoneId safeZone(String tz) {
        try {
            return ZoneId.of(tz);
        } catch (Exception e) {
            return ZoneId.of("America/Sao_Paulo");
        }
    }

    /** 8:00 -> "8h", 18:30 -> "18h30", 8:05 -> "8h05". */
    private String formatTime(LocalTime t) {
        if (t.getMinute() == 0) {
            return t.getHour() + "h";
        }
        return String.format(PT_BR, "%dh%02d", t.getHour(), t.getMinute());
    }
}
