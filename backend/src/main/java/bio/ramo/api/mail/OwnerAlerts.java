package bio.ramo.api.mail;

import bio.ramo.api.analytics.ClickEventRepository;
import bio.ramo.api.analytics.ViewEventRepository;
import bio.ramo.api.billing.PlanService;
import bio.ramo.api.billing.SubscriptionRepository;
import bio.ramo.api.contact.ContactRepository;
import bio.ramo.api.link.Link;
import bio.ramo.api.link.LinkRepository;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/** Avisos que o Ramo manda por conta própria: link quebrado (Pro) e resumo da semana (Negócios). */
@Service
public class OwnerAlerts {

    private static final Logger log = LoggerFactory.getLogger(OwnerAlerts.class);
    private static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");

    private final MailService mail;
    private final PlanService plans;
    private final SubscriptionRepository subscriptions;
    private final UserRepository users;
    private final PageRepository pages;
    private final LinkRepository links;
    private final ViewEventRepository views;
    private final ClickEventRepository clicks;
    private final ContactRepository contacts;

    public OwnerAlerts(MailService mail, PlanService plans, SubscriptionRepository subscriptions, UserRepository users,
                       PageRepository pages, LinkRepository links, ViewEventRepository views,
                       ClickEventRepository clicks, ContactRepository contacts) {
        this.mail = mail;
        this.plans = plans;
        this.subscriptions = subscriptions;
        this.users = users;
        this.pages = pages;
        this.links = links;
        this.views = views;
        this.clicks = clicks;
        this.contacts = contacts;
    }

    /** No máximo um e-mail por dia por página, com todos os links que caíram. */
    public void linksBroke(UUID pageId, List<String> titles) {
        Page page = pages.findById(pageId).orElse(null);
        if (page == null || !plans.planOf(page.getUserId()).isPaid()) return;
        Instant now = Instant.now();
        if (page.getBrokenAlertAt() != null && page.getBrokenAlertAt().isAfter(now.minus(Duration.ofDays(1)))) return;
        User user = users.findById(page.getUserId()).orElse(null);
        if (user == null) return;
        pages.markBrokenAlert(pageId, now);
        boolean one = titles.size() == 1;
        mail.send(new MailService.Message(user.getEmail(),
                one ? "Um link da sua página parou de abrir" : titles.size() + " links da sua página pararam de abrir",
                one ? "\"" + titles.get(0) + "\" não está abrindo" : "Estes links não estão abrindo",
                new String[] {
                        one ? "Testamos duas vezes e o endereço não respondeu." : String.join("\n", titles),
                        "Seus clientes não veem aviso nenhum, só o link que não abre. Vale conferir." },
                "Ver os links", "/painel/saude"));
    }

    /** Segunda-feira, 8h: a semana que passou, em poucas frases. */
    @Scheduled(cron = "0 0 8 * * MON", zone = "America/Sao_Paulo")
    public void weeklyReports() {
        LocalDate to = LocalDate.now(ZONE).minusDays(1);
        for (UUID userId : subscriptions.findBusinessUserIds()) {
            try {
                if (plans.planOf(userId).isBusiness()) sendWeekly(userId, to.minusDays(6), to);
            } catch (Exception e) {
                log.warn("Relatório semanal falhou para uma conta: {}", e.getMessage());
            }
        }
    }

    void sendWeekly(UUID userId, LocalDate from, LocalDate to) {
        User user = users.findById(userId).filter(User::isWeeklyReport).orElse(null);
        Page page = pages.findByUserId(userId).orElse(null);
        if (user == null || page == null) return;

        long visits = views.countByPageIdAndDayBetween(page.getId(), from, to);
        long before = views.countByPageIdAndDayBetween(page.getId(), from.minusDays(7), from.minusDays(1));
        long taps = clicks.countByPageIdAndDayBetween(page.getId(), from, to);
        long people = contacts.countByPageIdAndCreatedAtAfter(page.getId(), from.atStartOfDay(ZONE).toInstant());

        List<String> body = new ArrayList<>();
        body.add(plural(visits, "pessoa visitou", "pessoas visitaram") + " sua página, "
                + (visits == before ? "o mesmo que na semana anterior." : "contra " + before + " na semana anterior."));
        body.add(plural(taps, "clique", "cliques") + " nos seus links" + topLink(page.getId(), from, to) + ".");
        if (people > 0) body.add(plural(people, "cliente deixou", "clientes deixaram") + " o contato com você.");
        body.add("Para parar de receber este resumo, desligue em Conta, no painel.");
        mail.send(new MailService.Message(user.getEmail(), "Sua semana no Ramo: " + plural(visits, "visita", "visitas"),
                "A semana de " + page.getDisplayName(), body.toArray(String[]::new), "Ver as métricas", "/painel/metricas"));
    }

    private String topLink(UUID pageId, LocalDate from, LocalDate to) {
        Map<UUID, Long> totals = new HashMap<>();
        clicks.countByDayAndLink(pageId, from, to).forEach(c -> totals.merge(c.getLinkId(), c.getCount(), Long::sum));
        return totals.entrySet().stream().max(Map.Entry.comparingByValue())
                .flatMap(e -> links.findById(e.getKey())).map(Link::getTitle)
                .map(t -> ". O mais clicado foi \"" + t + "\"").orElse("");
    }

    private static String plural(long n, String one, String many) {
        return n + " " + (n == 1 ? one : many);
    }
}
