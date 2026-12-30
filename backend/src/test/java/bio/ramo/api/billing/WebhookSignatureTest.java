package bio.ramo.api.billing;

import static bio.ramo.api.billing.MercadoPagoWebhookController.hmacHex;
import static bio.ramo.api.billing.MercadoPagoWebhookController.isAuthentic;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class WebhookSignatureTest {

    private static final String SECRET = "segredo-de-teste";

    @Test
    void aceitaAssinaturaValidaComIdEmMinusculas() {
        String v1 = hmacHex("id:abc123;request-id:req-1;ts:1700000000;", SECRET);
        assertThat(isAuthentic("ts=1700000000,v1=" + v1, "req-1", "ABC123", SECRET)).isTrue();
        assertThat(isAuthentic(" ts=1700000000 , v1=" + v1, "req-1", "abc123", SECRET)).isTrue();
    }

    @Test
    void omiteRequestIdAusente() {
        String v1 = hmacHex("id:9;ts:1;", SECRET);
        assertThat(isAuthentic("ts=1,v1=" + v1, null, "9", SECRET)).isTrue();
    }

    @Test
    void recusaQualquerParteTrocada() {
        String ok = "ts=1,v1=" + hmacHex("id:9;request-id:r;ts:1;", SECRET);
        assertThat(isAuthentic(ok, "r", "10", SECRET)).isFalse();
        assertThat(isAuthentic(ok, "outro", "9", SECRET)).isFalse();
        assertThat(isAuthentic(ok.replace("ts=1", "ts=2"), "r", "9", SECRET)).isFalse();
        assertThat(isAuthentic(ok, "r", "9", "outro-segredo")).isFalse();
        assertThat(isAuthentic(null, "r", "9", SECRET)).isFalse();
        assertThat(isAuthentic("lixo", "r", "9", SECRET)).isFalse();
        assertThat(isAuthentic(ok, "r", "9", "")).isFalse();
    }
}
