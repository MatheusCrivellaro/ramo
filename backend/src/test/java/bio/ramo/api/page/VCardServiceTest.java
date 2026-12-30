package bio.ramo.api.page;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class VCardServiceTest {

    @Test
    void escapaCarriageReturnParaEvitarCrlfInjection() {
        Page page = new Page(UUID.randomUUID(), "cafe", "Café Jardim");
        page.getVcard().setEnabled(true);
        page.getVcard().setPhone("999\rX-EVIL:1"); // CR bruto = tentativa de injetar propriedade

        String vcf = new VCardService().build(page, "https://ramo.bio/cafe");

        // Nenhuma linha do vCard pode conter um CR solto (parsers lenientes o tratam como quebra de linha).
        for (String linha : vcf.split("\r\n")) {
            assertThat(linha).doesNotContain("\r");
        }
        assertThat(vcf).doesNotContain("999\rX-EVIL:1");
    }
}
