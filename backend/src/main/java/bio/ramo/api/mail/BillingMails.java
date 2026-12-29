package bio.ramo.api.mail;

import bio.ramo.api.billing.Cycle;
import bio.ramo.api.billing.SubscriptionLedger.PaymentApproved;
import bio.ramo.api.billing.SubscriptionLedger.PaymentFailed;
import bio.ramo.api.user.UserRepository;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/** Recibo e aviso de falha, só depois que o banco confirmou. */
@Component
public class BillingMails {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy")
            .withZone(ZoneId.of("America/Sao_Paulo"));

    private final MailService mail;
    private final UserRepository users;

    public BillingMails(MailService mail, UserRepository users) {
        this.mail = mail;
        this.users = users;
    }

    @Async
    @TransactionalEventListener
    public void onApproved(PaymentApproved e) {
        if (e.userId() == null) return;
        users.findById(e.userId()).ifPresent(u -> {
            String amount = String.format(Locale.of("pt", "BR"), "R$ %.2f", e.amountCents() / 100.0);
            String renewal = e.cycle() == Cycle.MENSAL
                    ? "A assinatura renova todo mês. Você cancela quando quiser, direto no painel."
                    : "O plano anual não renova sozinho: perto do vencimento, você decide.";
            mail.send(new MailService.Message(u.getEmail(),
                    e.first() ? "Seu Ramo " + e.plan().label() + " está ativo" : "Recibo da renovação do Ramo",
                    e.first() ? "Pronto, " + u.getDisplayName() + ": o plano " + e.plan().label() + " é seu"
                            : "Renovação confirmada",
                    new String[] {
                            "Recebemos " + amount + ". Seu plano vale até " + DATE.format(e.until()) + ".",
                            renewal,
                            "Mudou de ideia? Nos primeiros 7 dias da contratação devolvemos tudo, sem perguntas." },
                    "Abrir meu painel", "/painel/plano"));
        });
    }

    @Async
    @TransactionalEventListener
    public void onFailed(PaymentFailed e) {
        if (e.userId() == null) return;
        users.findById(e.userId()).ifPresent(u -> mail.send(new MailService.Message(u.getEmail(),
                "Não conseguimos renovar seu Ramo " + e.plan().label(),
                "O pagamento da renovação foi recusado",
                new String[] {
                        "O Mercado Pago vai tentar de novo nos próximos dias. Enquanto isso, nada muda na sua página.",
                        "Se preferir resolver agora, atualize o cartão na sua conta do Mercado Pago ou assine de novo pelo painel." },
                "Ver meu plano", "/painel/plano")));
    }
}
