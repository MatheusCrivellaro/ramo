package bio.ramo.api.page;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.page.dto.UpdateHoursRequest;
import bio.ramo.api.page.dto.UpdateHoursRequest.HourInput;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class PageServiceHoursTest {

    @Mock PageRepository pages;
    @Mock BusinessHoursRepository hoursRepo;

    private PageService service;
    private final UUID userId = UUID.randomUUID();

    @BeforeEach
    void setup() {
        service = new PageService(pages, hoursRepo);
        Page page = new Page(userId, "cafe", "Café");
        when(pages.findByUserId(userId)).thenReturn(Optional.of(page));
    }

    @Test
    void aceitaFechamentoMeiaNoite() {
        // 18:00–00:00 (bar aberto até a meia-noite) deve ser aceito.
        var req = new UpdateHoursRequest(List.of(new HourInput(3, "18:00", "00:00")));
        var result = service.updateHours(userId, req);
        assertThat(result.hours()).hasSize(1);
    }

    @Test
    void rejeitaJanelaDeComprimentoZero() {
        // 00:00–00:00 continua inválido (janela de comprimento zero).
        var req = new UpdateHoursRequest(List.of(new HourInput(3, "00:00", "00:00")));
        assertThatThrownBy(() -> service.updateHours(userId, req))
                .isInstanceOf(ApiException.class);
    }
}
