package bio.ramo.api.billing;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.config.AppProperties;
import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * Mercado Pago. MENSAL = assinatura sem plano associado, status "pending" (o cliente escolhe o
 * meio de pagamento em init_point). ANUAL = Checkout Pro avulso, onde o PIX aparece.
 *
 * Nenhum dado de cartão passa por aqui: o cliente paga no ambiente do Mercado Pago.
 */
@Component
@ConditionalOnProperty(name = "app.billing.provider", havingValue = "mercadopago")
public class MercadoPagoGateway implements PaymentGateway {

    private static final Logger log = LoggerFactory.getLogger(MercadoPagoGateway.class);

    private final RestClient http;
    private final String publicBaseUrl;

    public MercadoPagoGateway(AppProperties props) {
        var billing = props.getBilling();
        if (billing.getAccessToken() == null || billing.getAccessToken().isBlank()
                || billing.getWebhookSecret() == null || billing.getWebhookSecret().isBlank()) {
            throw new IllegalStateException(
                    "Mercado Pago sem chaves: defina APP_MP_ACCESS_TOKEN e APP_MP_WEBHOOK_SECRET.");
        }
        String base = props.getPublicBaseUrl();
        this.publicBaseUrl = base.endsWith("/") ? base.substring(0, base.length() - 1) : base;
        var factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(12));
        this.http = RestClient.builder()
                .requestFactory(factory)
                .baseUrl(billing.getApiBaseUrl())
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + billing.getAccessToken())
                .build();
    }

    @Override
    public String name() { return "mercadopago"; }

    @Override
    public Checkout openCheckout(Subscription s, String payerEmail) {
        String title = "Ramo " + s.getPlan().label() + (s.getCycle() == Cycle.MENSAL ? " mensal" : " anual");
        String back = publicBaseUrl + "/painel/plano?retorno=" + s.getId();
        BigDecimal amount = BigDecimal.valueOf(s.getAmountCents(), 2);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("external_reference", s.getId().toString());

        if (s.getCycle() == Cycle.MENSAL) {
            body.put("reason", title);
            body.put("payer_email", payerEmail);
            body.put("back_url", back);
            body.put("status", "pending");
            body.put("auto_recurring", Map.of(
                    "frequency", 1, "frequency_type", "months",
                    "transaction_amount", amount, "currency_id", "BRL"));
            JsonNode res = post("/preapproval", body, s.getId().toString());
            return new Checkout(res.path("id").asText(), res.path("init_point").asText());
        }

        body.put("items", List.of(Map.of(
                "id", s.getPlan().name() + "-" + s.getCycle().name(), "title", title, "quantity", 1,
                "unit_price", amount, "currency_id", "BRL")));
        body.put("payer", Map.of("email", payerEmail));
        body.put("back_urls", Map.of("success", back, "pending", back, "failure", back));
        body.put("auto_return", "approved");
        body.put("notification_url", publicBaseUrl + "/api/v1/public/webhooks/mercadopago");
        body.put("statement_descriptor", "RAMO");
        // Boleto fora: compensa em dias e o cliente ficaria sem o plano que acabou de comprar.
        body.put("payment_methods", Map.of("excluded_payment_types", List.of(Map.of("id", "ticket"))));
        JsonNode res = post("/checkout/preferences", body, s.getId().toString());
        return new Checkout(res.path("id").asText(), res.path("init_point").asText());
    }

    @Override
    public RemoteSubscription getSubscription(String ref) {
        JsonNode n = get("/preapproval/{id}", ref);
        return new RemoteSubscription(n.path("id").asText(), n.path("status").asText());
    }

    @Override
    public RemotePayment getPayment(String paymentId) {
        return toPayment(get("/v1/payments/{id}", paymentId));
    }

    @Override
    public RemoteInvoice getInvoice(String invoiceId) {
        return toInvoice(get("/authorized_payments/{id}", invoiceId));
    }

    @Override
    public List<RemotePayment> findPayments(Subscription s) {
        List<RemotePayment> found = new ArrayList<>();
        if (s.getCycle() == Cycle.MENSAL && s.getProviderRef() != null) {
            for (JsonNode n : get("/authorized_payments/search?preapproval_id={id}", s.getProviderRef()).path("results")) {
                RemoteInvoice invoice = toInvoice(n);
                if (invoice.paymentId() != null) found.add(getPayment(invoice.paymentId()));
            }
            return found;
        }
        for (JsonNode n : get("/v1/payments/search?external_reference={ref}", s.getId().toString()).path("results")) {
            found.add(toPayment(n));
        }
        return found;
    }

    @Override
    public void cancelRecurring(String ref) {
        call(() -> http.put().uri("/preapproval/{id}", ref)
                .contentType(MediaType.APPLICATION_JSON).body(Map.of("status", "cancelled"))
                .retrieve().body(JsonNode.class));
    }

    @Override
    public void refund(String paymentId) {
        // Chave fixa por pagamento: um clique duplo ou um retry não reembolsa duas vezes.
        call(() -> http.post().uri("/v1/payments/{id}/refunds", paymentId)
                .header("X-Idempotency-Key", "ramo-reembolso-" + paymentId)
                .contentType(MediaType.APPLICATION_JSON).body(Map.of())
                .retrieve().body(JsonNode.class));
    }

    private JsonNode post(String path, Object body, String idempotencyKey) {
        return call(() -> http.post().uri(path)
                .header("X-Idempotency-Key", idempotencyKey)
                .contentType(MediaType.APPLICATION_JSON).body(body)
                .retrieve().body(JsonNode.class));
    }

    private JsonNode get(String path, String arg) {
        return call(() -> http.get().uri(path, arg).retrieve().body(JsonNode.class));
    }

    private JsonNode call(Supplier<JsonNode> request) {
        try {
            JsonNode res = request.get();
            if (res == null) throw new RestClientException("resposta vazia");
            return res;
        } catch (RestClientResponseException e) {
            // O corpo de erro do provedor explica a recusa e não carrega credenciais.
            log.error("Mercado Pago respondeu {}: {}", e.getStatusCode().value(), e.getResponseBodyAsString());
            throw ApiException.badGateway("O Mercado Pago recusou a operação. Confira os dados e tente de novo.");
        } catch (RestClientException e) {
            log.error("Mercado Pago inacessível: {}", e.getMessage());
            throw ApiException.badGateway("Não conseguimos falar com o Mercado Pago agora. Tente em instantes.");
        }
    }

    private static RemoteInvoice toInvoice(JsonNode n) {
        JsonNode payment = n.path("payment");
        return new RemoteInvoice(n.path("preapproval_id").asText(null),
                payment.hasNonNull("id") ? payment.get("id").asText() : null,
                payment.path("status").asText(null));
    }

    private static RemotePayment toPayment(JsonNode n) {
        int cents = new BigDecimal(n.path("transaction_amount").asText("0"))
                .movePointRight(2).setScale(0, RoundingMode.HALF_UP).intValueExact();
        Instant approved = n.hasNonNull("date_approved")
                ? OffsetDateTime.parse(n.get("date_approved").asText()).toInstant() : null;
        return new RemotePayment(n.path("id").asText(), n.path("status").asText(), cents,
                n.path("currency_id").asText(), parseUuid(n.path("external_reference").asText("")),
                approved, n.path("payment_type_id").asText(null));
    }

    static UUID parseUuid(String raw) {
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
