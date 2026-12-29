package bio.ramo.api.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AnalyticsServiceZoneTest {

    @Mock ViewEventRepository views;
    @Mock ClickEventRepository clicks;
    @Mock VisitorHashService hashService;

    @Test
    void bucketsViewDayInSaoPauloZoneNotUtc() {
        // 2026-07-09T00:05:00Z = 2026-07-08 21:05 em São Paulo (UTC-3) → dia de negócio 08/07.
        Clock utcJustAfterMidnight = Clock.fixed(Instant.parse("2026-07-09T00:05:00Z"), ZoneOffset.UTC);
        AnalyticsService service = new AnalyticsService(views, clicks, hashService, utcJustAfterMidnight);
        when(views.existsByPageIdAndDayAndVisitorHash(any(), any(), any())).thenReturn(false);
        when(hashService.hash(any(), any(), any())).thenReturn("h");

        service.recordView(UUID.randomUUID(), "203.0.113.7", "UA", null);

        ArgumentCaptor<ViewEvent> captor = ArgumentCaptor.forClass(ViewEvent.class);
        verify(views).saveAndFlush(captor.capture());
        assertThat(captor.getValue().getDay()).isEqualTo(LocalDate.of(2026, 7, 8));
    }
}
