package bio.ramo.api.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.config.AppProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** O que sai na rede para o Mercado Pago, conferido contra um servidor HTTP local. */
class MercadoPagoGatewayTest {

    record Call(String method, String uri, String auth, String idempotency, String body) {}

    private final List<Call> calls = new CopyOnWriteArrayList<>();
    private final ObjectMapper mapper = new ObjectMapper();
    private volatile int status = 200;
    private volatile String reply = "{}";
    private HttpServer server;
    private MercadoPagoGateway gateway;

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", ex -> {
            String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            calls.add(new Call(ex.getRequestMethod(), ex.getRequestURI().toString(),
                    ex.getRequestHeaders().getFirst("Authorization"),
                    ex.getRequestHeaders().getFirst("X-Idempotency-Key"), body));
            byte[] out = reply.getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(status, out.length);
            ex.getResponseBody().write(out);
            ex.close();
        });
        server.start();
        AppProperties props = new AppProperties();
        props.setPublicBaseUrl("https://ramo.bio/");
        props.getBilling().setAccessToken("TOKEN");
        props.getBilling().setWebhookSecret("S");
        props.getBilling().setApiBaseUrl("http://127.0.0.1:" + server.getAddress().getPort());
        gateway = new MercadoPagoGateway(props);
    }

    @AfterEach
    void stop() { server.stop(0); }

    private static Subscription sub(Plan plan, Cycle cycle) {
        return new Subscription(UUID.randomUUID(), plan, cycle, "mercadopago");
    }

    @Test
    void mensalAbreAssinaturaPendente() throws Exception {
        reply = "{\"id\":\"pre1\",\"init_point\":\"https://mp/pre1\"}";
        Subscription s = sub(Plan.PRO, Cycle.MENSAL);
        var checkout = gateway.openCheckout(s, "a@b.com");

        assertThat(checkout.providerRef()).isEqualTo("pre1");
        assertThat(checkout.url()).isEqualTo("https://mp/pre1");
        Call c = calls.get(0);
        assertThat(c.uri()).isEqualTo("/preapproval");
        assertThat(c.auth()).isEqualTo("Bearer TOKEN");
        JsonNode b = mapper.readTree(c.body());
        assertThat(b.path("status").asText()).isEqualTo("pending");
        assertThat(b.path("payer_email").asText()).isEqualTo("a@b.com");
        assertThat(b.path("external_reference").asText()).isEqualTo(s.getId().toString());
        assertThat(b.path("back_url").asText()).startsWith("https://ramo.bio/painel/plano?retorno=");
        assertThat(b.at("/auto_recurring/transaction_amount").decimalValue()).isEqualByComparingTo("4.90");
        assertThat(b.at("/auto_recurring/currency_id").asText()).isEqualTo("BRL");
        assertThat(b.at("/auto_recurring/frequency_type").asText()).isEqualTo("months");
    }

    @Test
    void anualAbreCheckoutAvulso() throws Exception {
        reply = "{\"id\":\"pref1\",\"init_point\":\"https://mp/pref1\"}";
        gateway.openCheckout(sub(Plan.NEGOCIOS, Cycle.ANUAL), "a@b.com");
        Call c = calls.get(0);
        assertThat(c.uri()).isEqualTo("/checkout/preferences");
        JsonNode b = mapper.readTree(c.body());
        assertThat(b.at("/items/0/unit_price").decimalValue()).isEqualByComparingTo("79.00");
        assertThat(b.path("notification_url").asText()).isEqualTo("https://ramo.bio/api/v1/public/webhooks/mercadopago");
    }

    @Test
    void lePagamentoSemErrarCentavos() {
        UUID ref = UUID.randomUUID();
        reply = """
                {"id":123,"status":"approved","transaction_amount":4.9,"currency_id":"BRL",
                 "external_reference":"%s","date_approved":"2026-12-21T10:00:00.000-04:00","payment_type_id":"credit_card"}"""
                .formatted(ref);
        var p = gateway.getPayment("123");
        assertThat(p.id()).isEqualTo("123");
        assertThat(p.amountCents()).isEqualTo(490);
        assertThat(p.subscriptionId()).isEqualTo(ref);
        assertThat(p.approvedAt()).isEqualTo("2026-12-21T14:00:00Z");
    }

    @Test
    void referenciaDeOutroSistemaViraNulo() {
        reply = "{\"id\":1,\"status\":\"approved\",\"transaction_amount\":10,\"currency_id\":\"BRL\",\"external_reference\":\"pedido-7\"}";
        assertThat(gateway.getPayment("1").subscriptionId()).isNull();
    }

    @Test
    void cancelaEReembolsaComChaveFixa() {
        gateway.cancelRecurring("pre1");
        gateway.refund("55");
        assertThat(calls.get(0).method()).isEqualTo("PUT");
        assertThat(calls.get(0).body()).contains("cancelled");
        assertThat(calls.get(1).uri()).isEqualTo("/v1/payments/55/refunds");
        assertThat(calls.get(1).idempotency()).isEqualTo("ramo-reembolso-55");
    }

    @Test
    void erroDoProvedorVira502SemVazarDetalhe() {
        status = 400;
        reply = "{\"message\":\"segredo interno\"}";
        assertThatThrownBy(() -> gateway.getPayment("1")).isInstanceOf(ApiException.class)
                .hasMessageNotContaining("segredo interno");
    }
}
