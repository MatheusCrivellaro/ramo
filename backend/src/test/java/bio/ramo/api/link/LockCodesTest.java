package bio.ramo.api.link;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class LockCodesTest {

    private static final UUID PAGE = UUID.fromString("11111111-2222-3333-4444-555555555555");

    @Test
    void hashEDeterministaComSaltDaPagina() {
        assertThat(LockCodes.hash(PAGE, "cupom10")).isEqualTo(LockCodes.hash(PAGE, "cupom10"));
        assertThat(LockCodes.hash(PAGE, "cupom10")).matches("[0-9a-f]{64}");
        UUID outraPagina = UUID.fromString("99999999-2222-3333-4444-555555555555");
        assertThat(LockCodes.hash(outraPagina, "cupom10")).isNotEqualTo(LockCodes.hash(PAGE, "cupom10"));
    }

    @Test
    void matchesConfereEIgnoraEspacosDasPontas() {
        String stored = LockCodes.hash(PAGE, "cupom10");
        assertThat(LockCodes.matches(PAGE, "cupom10", stored)).isTrue();
        assertThat(LockCodes.matches(PAGE, "  cupom10  ", stored)).isTrue();
        assertThat(LockCodes.matches(PAGE, "errado", stored)).isFalse();
        assertThat(LockCodes.matches(PAGE, null, stored)).isFalse();
        assertThat(LockCodes.matches(PAGE, "cupom10", null)).isFalse();
    }
}
