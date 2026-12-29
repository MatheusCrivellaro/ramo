package bio.ramo.api.page;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class Crc16Test {

    /** Vetor oficial do manual do BR Code (Banco Central): o exemplo canônico termina em 6304 1D3D. */
    @Test
    void computesOfficialBrCodeExampleChecksum() {
        String body = "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-426655440000"
                + "5204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304";
        assertThat(Crc16.hex(body)).isEqualTo("1D3D");
    }

    @Test
    void returnsFourUppercaseHexDigits() {
        assertThat(Crc16.hex("ramo")).matches("[0-9A-F]{4}");
    }
}
