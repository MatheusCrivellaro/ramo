package bio.ramo.api.billing;

import bio.ramo.api.config.AppProperties;
import com.fasterxml.jackson.databind.JsonNode;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Notificações do Mercado Pago. O corpo nunca é tomado como verdade: serve só para saber o que
 * consultar na API com a nossa credencial. Um erro nosso devolve 5xx, e o provedor reenvia.
 */
@RestController
@RequestMapping("/api/v1/public/webhooks/mercadopago")
public class MercadoPagoWebhookController {

    private static final Logger log = LoggerFactory.getLogger(MercadoPagoWebhookController.class);

    private final BillingService billing;
    private final String secret;

    public MercadoPagoWebhookController(BillingService billing, AppProperties props) {
        this.billing = billing;
        this.secret = props.getBilling().getWebhookSecret();
    }

    @PostMapping
    public ResponseEntity<Void> receive(
            @RequestParam(name = "data.id", required = false) String queryId,
            @RequestParam(name = "type", required = false) String queryType,
            @RequestHeader(name = "x-signature", required = false) String signature,
            @RequestHeader(name = "x-request-id", required = false) String requestId,
            @RequestBody(required = false) JsonNode body) {
        String dataId = queryId != null ? queryId : body == null ? null : body.path("data").path("id").asText(null);
        String type = queryType != null ? queryType : body == null ? null : body.path("type").asText(null);
        if (dataId == null || type == null) {
            return ResponseEntity.ok().build(); // formato antigo (IPN): sem assinatura, ignorado
        }
        if (!isAuthentic(signature, requestId, dataId, secret)) {
            log.warn("Webhook do Mercado Pago com assinatura inválida (tipo {})", type);
            return ResponseEntity.status(401).build();
        }
        billing.onNotification(type, dataId);
        return ResponseEntity.ok().build();
    }

    /** HMAC-SHA256 de "id:{data.id};request-id:{x-request-id};ts:{ts};"; partes ausentes ficam de fora. */
    static boolean isAuthentic(String signature, String requestId, String dataId, String secret) {
        if (signature == null || secret == null || secret.isBlank()) return false;
        String ts = null;
        String v1 = null;
        for (String part : signature.split(",")) {
            String[] kv = part.trim().split("=", 2);
            if (kv.length != 2) continue;
            if (kv[0].trim().equals("ts")) ts = kv[1].trim();
            if (kv[0].trim().equals("v1")) v1 = kv[1].trim();
        }
        if (ts == null || v1 == null) return false;
        String manifest = "id:" + dataId.toLowerCase(Locale.ROOT) + ";"
                + (requestId == null || requestId.isBlank() ? "" : "request-id:" + requestId + ";")
                + "ts:" + ts + ";";
        return MessageDigest.isEqual(hmacHex(manifest, secret).getBytes(StandardCharsets.UTF_8),
                v1.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8));
    }

    static String hmacHex(String text, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(text.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HmacSHA256 indisponível", e);
        }
    }
}
