package bio.ramo.api.page;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class PixBrCodeServiceTest {

    private final PixBrCodeService service = new PixBrCodeService();

    @Test
    void buildsStaticPayloadWithoutAmount() {
        String p = service.payload("EMAIL", "oi@cafejardim.com.br", "Café Jardim LTDA", null);
        assertThat(p).startsWith("000201");
        assertThat(p).contains("0014br.gov.bcb.pix");
        assertThat(p).contains("0120oi@cafejardim.com.br"); // subcampo 01, len 20
        assertThat(p).contains("52040000").contains("5802BR");
        // Sem valor, o campo 58 vem imediatamente após o 53 (não existe campo 54):
        assertThat(p).contains("53039865802BR");
        assertThat(p).contains("62070503***");
        // CRC autoconsistente: os 4 últimos dígitos conferem com o corpo até "6304".
        String bodyComPrefixo = p.substring(0, p.length() - 4);
        assertThat(bodyComPrefixo).endsWith("6304");
        assertThat(p).endsWith(Crc16.hex(bodyComPrefixo));
    }

    @Test
    void includesAmountFieldWhenGiven() {
        String p = service.payload("EMAIL", "oi@cafejardim.com.br", "Café Jardim", new BigDecimal("12.5"));
        assertThat(p).contains("540512.50"); // campo 54, len 05, "12.50"
    }

    @Test
    void normalizesMerchantNameToAsciiMax25() {
        String p = service.payload("EMAIL", "oi@x.com", "Açougue São João da Esquina do Bairro", null);
        // "Acougue Sao Joao da Esqui" = 25 chars sem acento
        assertThat(p).contains("5925Acougue Sao Joao da Esqui");
    }

    @Test
    void fallsBackWhenMerchantNameEmpty() {
        String p = service.payload("EMAIL", "oi@x.com", "  ", null);
        assertThat(p).contains("5904RAMO");
    }

    @Test
    void includesFixedCityBrasil() {
        String p = service.payload("EMAIL", "oi@x.com", "Loja", null);
        assertThat(p).contains("6006BRASIL");
    }

    @Test
    void stripsPunctuationFromCpfCnpjKeys() {
        String p = service.payload("CNPJ", "12.345.678/0001-90", "Loja", null);
        assertThat(p).contains("011412345678000190"); // subcampo 01, len 14, só dígitos
    }

    @Test
    void prefixesPhoneKeysWithPlus55() {
        String p = service.payload("TELEFONE", "(11) 99999-0000", "Loja", null);
        assertThat(p).contains("0114+5511999990000");
    }

    @Test
    void keepsAlreadyInternationalPhone() {
        String p = service.payload("TELEFONE", "+5511999990000", "Loja", null);
        assertThat(p).contains("0114+5511999990000");
    }
}
