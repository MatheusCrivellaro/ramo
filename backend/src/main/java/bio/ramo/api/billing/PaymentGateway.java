package bio.ramo.api.billing;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** O que o Ramo precisa de um provedor de pagamento. Implementações: Mercado Pago e simulado. */
public interface PaymentGateway {

    String name();

    /** Abre o checkout (recorrente no MENSAL, avulso no ANUAL) e devolve para onde mandar o cliente. */
    Checkout openCheckout(Subscription subscription, String payerEmail);

    RemoteSubscription getSubscription(String ref);

    RemotePayment getPayment(String paymentId);

    /** Cobrança de uma assinatura recorrente, citada nos webhooks de fatura. */
    RemoteInvoice getInvoice(String invoiceId);

    /** Pagamentos conhecidos pelo provedor para esta assinatura — base da reconciliação. */
    List<RemotePayment> findPayments(Subscription subscription);

    void cancelRecurring(String ref);

    void refund(String paymentId);

    record Checkout(String providerRef, String url) {}

    /** status: pending | authorized | paused | cancelled. */
    record RemoteSubscription(String ref, String status) {}

    /** subscriptionId = external_reference que gravamos ao abrir o checkout; pode ser nulo. */
    record RemotePayment(String id, String status, int amountCents, String currency, UUID subscriptionId,
                         Instant approvedAt, String method) {}

    record RemoteInvoice(String subscriptionRef, String paymentId, String paymentStatus) {}
}
