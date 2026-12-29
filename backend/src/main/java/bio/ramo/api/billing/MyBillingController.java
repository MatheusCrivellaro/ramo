package bio.ramo.api.billing;

import bio.ramo.api.billing.BillingService.BillingView;
import bio.ramo.api.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/my/billing")
public class MyBillingController {

    private final BillingService billing;

    public MyBillingController(BillingService billing) {
        this.billing = billing;
    }

    /** payerEmail: na assinatura mensal precisa ser o e-mail da conta Mercado Pago que vai pagar. */
    public record CheckoutRequest(
            @NotNull(message = "é obrigatório") Plan plan,
            @NotNull(message = "é obrigatório") Cycle cycle,
            @NotBlank(message = "é obrigatório") @Email(message = "deve ser um e-mail válido")
            @Size(max = 254, message = "é longo demais") String payerEmail) {}

    public record CheckoutResponse(String url) {}

    public record CancelRequest(boolean refund) {}

    @GetMapping
    public BillingView get() {
        return billing.view(CurrentUser.id());
    }

    @PostMapping("/checkout")
    public CheckoutResponse checkout(@Valid @RequestBody CheckoutRequest req) {
        return new CheckoutResponse(billing.checkout(CurrentUser.id(), req.plan(), req.cycle(), req.payerEmail().trim()));
    }

    @PostMapping("/sync")
    public BillingView sync() {
        billing.sync(CurrentUser.id());
        return billing.view(CurrentUser.id());
    }

    @PostMapping("/cancel")
    public BillingView cancel(@RequestBody CancelRequest req) {
        billing.cancel(CurrentUser.id(), req.refund());
        return billing.view(CurrentUser.id());
    }
}
