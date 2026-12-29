package bio.ramo.api.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import bio.ramo.api.billing.PaymentGateway.RemotePayment;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/** Vida de uma assinatura de ponta a ponta, com o provedor simulado. */
@SpringBootTest
@ActiveProfiles("test")
class BillingLifecycleTest {

    @Autowired BillingService billing;
    @Autowired SubscriptionLedger ledger;
    @Autowired SimulatedGateway gateway;
    @Autowired SubscriptionRepository subscriptions;
    @Autowired PaymentRepository payments;
    @Autowired PlanService plans;
    @Autowired UserRepository users;

    private UUID user;

    @BeforeEach
    void novaConta() {
        user = users.save(new User(UUID.randomUUID() + "@cobranca.com", "x", "Conta")).getId();
    }

    private Subscription checkout(Plan plan, Cycle cycle) {
        String url = billing.checkout(user, plan, cycle, "pagador@exemplo.com");
        return subscriptions.findById(UUID.fromString(url.substring(url.indexOf('=') + 1))).orElseThrow();
    }

    private void notify(Subscription s, String status, Instant at) {
        billing.onNotification("payment", gateway.pay(s, status, at).id());
    }

    private Subscription buy(Plan plan, Cycle cycle) {
        Subscription s = checkout(plan, cycle);
        notify(s, "approved", Instant.now());
        return reload(s);
    }

    private Subscription reload(Subscription s) { return subscriptions.findById(s.getId()).orElseThrow(); }

    private static long daysUntil(Instant end) { return Duration.between(Instant.now(), end).toDays(); }

    @Test
    void abrirCheckoutNaoLiberaNada() {
        checkout(Plan.PRO, Cycle.ANUAL);
        assertThat(plans.planOf(user)).isEqualTo(Plan.GRATIS);
    }

    @Test
    void pagamentoAprovadoLiberaUmaVezSo() {
        Subscription s = checkout(Plan.PRO, Cycle.MENSAL);
        String id = gateway.pay(s, "approved", Instant.now()).id();
        billing.onNotification("payment", id);
        Instant end = reload(s).getPeriodEnd();
        billing.onNotification("payment", id);
        billing.onNotification("payment", id);

        assertThat(plans.planOf(user)).isEqualTo(Plan.PRO);
        assertThat(reload(s).getPeriodEnd()).isEqualTo(end);
        assertThat(daysUntil(end)).isBetween(27L, 31L);
        assertThat(billing.view(user).payments()).hasSize(1);
    }

    @Test
    void pagamentoRecusadoNaoLibera() {
        notify(checkout(Plan.PRO, Cycle.ANUAL), "rejected", null);
        assertThat(plans.planOf(user)).isEqualTo(Plan.GRATIS);
    }

    @Test
    void valorMenorOuOutraMoedaNaoLibera() {
        Subscription s = checkout(Plan.NEGOCIOS, Cycle.ANUAL);
        ledger.apply(s.getId(), new RemotePayment("baixo-" + s.getId(), "approved", 100, "BRL", s.getId(), Instant.now(), "pix"));
        ledger.apply(s.getId(), new RemotePayment("dolar-" + s.getId(), "approved", 7900, "USD", s.getId(), Instant.now(), "pix"));
        assertThat(plans.planOf(user)).isEqualTo(Plan.GRATIS);
    }

    @Test
    void assinaturaAutorizadaLiberaSoUmDiaAteAPrimeiraCobranca() {
        Subscription s = checkout(Plan.PRO, Cycle.MENSAL);
        ledger.applyRemoteStatus(s.getId(), "authorized");
        assertThat(plans.planOf(user)).isEqualTo(Plan.PRO);
        assertThat(reload(s).entitledUntil(5)).isBefore(Instant.now().plus(Duration.ofHours(25)));
        assertThat(billing.view(user).subscription().confirming()).isTrue();
        // Cancelar já nesse estado não pode estender nada.
        notify(s, "approved", Instant.now());
        assertThat(billing.view(user).subscription().confirming()).isFalse();
    }

    @Test
    void renovacaoRecusadaMantemOPlanoDuranteATolerancia() {
        Subscription s = checkout(Plan.PRO, Cycle.MENSAL);
        notify(s, "approved", Instant.now().minus(Duration.ofDays(32)));
        notify(s, "rejected", null);
        assertThat(reload(s).getStatus()).isEqualTo(SubscriptionStatus.ATRASADA);
        assertThat(plans.planOf(user)).isEqualTo(Plan.PRO);
        notify(s, "approved", Instant.now());
        assertThat(reload(s).getStatus()).isEqualTo(SubscriptionStatus.ATIVA);
    }

    @Test
    void passadaAToleranciaVoltaAoGratis() {
        notify(checkout(Plan.PRO, Cycle.MENSAL), "approved", Instant.now().minus(Duration.ofDays(40)));
        assertThat(plans.planOf(user)).isEqualTo(Plan.GRATIS);
    }

    @Test
    void cancelarMantemAteOFimEParaACobranca() {
        Subscription s = buy(Plan.PRO, Cycle.MENSAL);
        billing.cancel(user, false);
        assertThat(plans.planOf(user)).isEqualTo(Plan.PRO);
        assertThat(gateway.getSubscription(s.getProviderRef()).status()).isEqualTo("cancelled");
        assertThat(billing.view(user).subscription().renews()).isFalse();
    }

    @Test
    void arrependimentoDevolveTudoNaHora() {
        Subscription s = buy(Plan.PRO, Cycle.ANUAL);
        billing.cancel(user, true);
        assertThat(plans.planOf(user)).isEqualTo(Plan.GRATIS);
        assertThat(gateway.findPayments(s)).allMatch(p -> p.status().equals("refunded"));
        // Notificação atrasada do pagamento original não religa o plano.
        ledger.apply(s.getId(), new RemotePayment(gateway.findPayments(s).get(0).id(), "approved", 3900, "BRL",
                s.getId(), Instant.now(), "pix"));
        assertThat(plans.planOf(user)).isEqualTo(Plan.GRATIS);
    }

    @Test
    void depoisDeSeteDiasNaoHaReembolsoAutomatico() {
        notify(checkout(Plan.PRO, Cycle.ANUAL), "approved", Instant.now().minus(Duration.ofDays(8)));
        assertThatThrownBy(() -> billing.cancel(user, true)).isInstanceOf(ApiException.class);
        assertThat(plans.planOf(user)).isEqualTo(Plan.PRO);
    }

    @Test
    void contestacaoNoCartaoEncerraOPlano() {
        Subscription s = buy(Plan.PRO, Cycle.ANUAL);
        String id = gateway.findPayments(s).get(0).id();
        ledger.apply(s.getId(), new RemotePayment(id, "charged_back", 3900, "BRL", s.getId(), null, "credit_card"));
        assertThat(plans.planOf(user)).isEqualTo(Plan.GRATIS);
    }

    @Test
    void contestacaoQuePassaPorMediacaoTambemEncerra() {
        Subscription s = buy(Plan.PRO, Cycle.ANUAL);
        String id = gateway.findPayments(s).get(0).id();
        Instant end = reload(s).getPeriodEnd();
        ledger.apply(s.getId(), remote(id, "in_mediation", 3900, s));
        assertThat(plans.planOf(user)).isEqualTo(Plan.PRO);
        ledger.apply(s.getId(), remote(id, "approved", 3900, s)); // disputa ganha: nada muda
        assertThat(reload(s).getPeriodEnd()).isEqualTo(end);
        ledger.apply(s.getId(), remote(id, "in_mediation", 3900, s));
        ledger.apply(s.getId(), remote(id, "charged_back", 3900, s));
        assertThat(plans.planOf(user)).isEqualTo(Plan.GRATIS);
    }

    @Test
    void estornoDoAnualTrocadoRetiraOSaldoConvertido() {
        Subscription old = buy(Plan.PRO, Cycle.ANUAL);
        Subscription neu = buy(Plan.NEGOCIOS, Cycle.ANUAL);
        assertThat(daysUntil(neu.getPeriodEnd())).isGreaterThan(500);
        ledger.apply(old.getId(), remote(gateway.findPayments(old).get(0).id(), "charged_back", 3900, old));
        assertThat(daysUntil(reload(neu).getPeriodEnd())).isBetween(363L, 367L);
        assertThat(plans.planOf(user)).isEqualTo(Plan.NEGOCIOS);
    }

    @Test
    void doisAnuaisPagosAoMesmoTempoConvertemOSaldoUmaVezSo() throws Exception {
        Subscription old = buy(Plan.PRO, Cycle.ANUAL);
        Subscription a = checkout(Plan.NEGOCIOS, Cycle.ANUAL);
        Subscription b = checkout(Plan.NEGOCIOS, Cycle.ANUAL);
        String idA = gateway.pay(a, "approved", Instant.now()).id();
        String idB = gateway.pay(b, "approved", Instant.now()).id();
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var fa = pool.submit(() -> billing.onNotification("payment", idA));
            var fb = pool.submit(() -> billing.onNotification("payment", idB));
            fa.get();
            fb.get();
        }
        // 365 + 365 dos dois Negócios + ~180 do Pro; o saldo do Pro contado em dobro passaria de 1000.
        long total = Math.max(daysUntil(reload(a).getPeriodEnd()), daysUntil(reload(b).getPeriodEnd()));
        assertThat(total).isLessThan(920);
        assertThat(reload(old).getStatus()).isEqualTo(SubscriptionStatus.SUBSTITUIDA);
    }

    @Test
    void desistirDoUpgradeDevolveOAnualAnterior() {
        Subscription old = buy(Plan.PRO, Cycle.ANUAL);
        buy(Plan.NEGOCIOS, Cycle.ANUAL);
        billing.cancel(user, true);
        assertThat(plans.planOf(user)).isEqualTo(Plan.PRO);
        assertThat(daysUntil(reload(old).getPeriodEnd())).isBetween(363L, 367L);
    }

    private static RemotePayment remote(String id, String status, int cents, Subscription s) {
        return new RemotePayment(id, status, cents, "BRL", s.getId(), Instant.now(), "credit_card");
    }

    @Test
    void upgradeDeMensalParaDeCobrarAAntiga() throws Exception {
        Subscription old = buy(Plan.PRO, Cycle.MENSAL);
        buy(Plan.NEGOCIOS, Cycle.MENSAL);
        assertThat(plans.planOf(user)).isEqualTo(Plan.NEGOCIOS);
        for (int i = 0; i < 50 && !gateway.getSubscription(old.getProviderRef()).status().equals("cancelled"); i++) {
            Thread.sleep(50); // o cancelamento roda depois do commit, em outra thread
        }
        assertThat(gateway.getSubscription(old.getProviderRef()).status()).isEqualTo("cancelled");
    }

    @Test
    void upgradeAnualConverteOQueSobrouEmDias() {
        Subscription old = buy(Plan.PRO, Cycle.ANUAL);
        Subscription neu = buy(Plan.NEGOCIOS, Cycle.ANUAL);
        // R$ 39 intactos valem ~180 dias do plano de R$ 79.
        assertThat(daysUntil(neu.getPeriodEnd())).isBetween(540L, 548L);
        assertThat(reload(old).getStatus()).isEqualTo(SubscriptionStatus.SUBSTITUIDA);
        assertThat(plans.planOf(user)).isEqualTo(Plan.NEGOCIOS);
    }

    @Test
    void naoVendeDuasVezesOMesmoPlano() {
        buy(Plan.PRO, Cycle.MENSAL);
        assertThatThrownBy(() -> billing.checkout(user, Plan.PRO, Cycle.MENSAL, "a@b.com")).isInstanceOf(ApiException.class);
        assertThat(checkout(Plan.PRO, Cycle.ANUAL)).isNotNull(); // trocar para o anual pode
        buy(Plan.NEGOCIOS, Cycle.ANUAL);
        assertThatThrownBy(() -> billing.checkout(user, Plan.PRO, Cycle.ANUAL, "a@b.com")).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> billing.checkout(user, Plan.GRATIS, Cycle.ANUAL, "a@b.com")).isInstanceOf(ApiException.class);
    }

    @Test
    void sincronizarRecuperaWebhookPerdido() {
        Subscription s = checkout(Plan.PRO, Cycle.ANUAL);
        gateway.pay(s, "approved", Instant.now()); // pagou, mas a notificação nunca chegou
        billing.sync(user);
        assertThat(plans.planOf(user)).isEqualTo(Plan.PRO);
    }

    @Test
    void historicoSobreviveAExclusaoDaConta() {
        Subscription s = buy(Plan.PRO, Cycle.MENSAL);
        billing.stopAllCharges(user);
        users.deleteById(user);
        assertThat(reload(s).getUserId()).isNull();
        assertThat(payments.findBySubscriptionIdInOrderByCreatedAtDesc(List.of(s.getId()))).hasSize(1);
        assertThat(gateway.getSubscription(s.getProviderRef()).status()).isEqualTo("cancelled");
    }
}
