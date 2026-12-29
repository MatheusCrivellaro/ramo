package bio.ramo.api.config;

import bio.ramo.api.contact.Contact;
import bio.ramo.api.contact.ContactRepository;
import bio.ramo.api.link.Link;
import bio.ramo.api.link.LinkGroup;
import bio.ramo.api.link.LinkGroupRepository;
import bio.ramo.api.link.LinkRepository;
import bio.ramo.api.page.BusinessHours;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.page.SocialLink;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import java.time.LocalTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds the demo account and the "Café Jardim" page exactly as in the API
 * contract, so the frontend can consume real data. Dev profile only.
 */
@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
public class DevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDataSeeder.class);

    static final String DEMO_EMAIL = "demo@cafejardim.com.br";
    static final String DEMO_PASSWORD = "cafejardim123";

    private final UserRepository users;
    private final PageRepository pages;
    private final LinkGroupRepository groups;
    private final LinkRepository links;
    private final ContactRepository contacts;
    private final PasswordEncoder passwordEncoder;

    public DevDataSeeder(UserRepository users, PageRepository pages, LinkGroupRepository groups,
                         LinkRepository links, ContactRepository contacts, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.pages = pages;
        this.groups = groups;
        this.links = links;
        this.contacts = contacts;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(org.springframework.boot.ApplicationArguments args) {
        if (pages.existsBySlug("cafejardim")) {
            return;
        }
        log.info("Seed: criando conta demo e página cafejardim");

        User user = new User(DEMO_EMAIL, passwordEncoder.encode(DEMO_PASSWORD), "Café Jardim");
        users.save(user);

        Page page = new Page(user.getId(), "cafejardim", "Café Jardim");
        page.setBio("Café de bairro, pães de fermentação natural e plantas demais.");
        page.setPublished(true);

        page.getTheme().setPreset("vitrine");
        page.getTheme().setAccentColor("#1F6B4A");
        page.getTheme().setButtonShape("arredondado");
        page.getTheme().setFontPair("popular");
        page.getTheme().setLivingTheme(false);

        page.getOpenNow().setEnabled(true);
        page.getOpenNow().setTimezone("America/Sao_Paulo");

        page.getPix().setEnabled(true);
        page.getPix().setKeyType("CNPJ");
        page.getPix().setKey("12.345.678/0001-90");
        page.getPix().setMerchantName("Café Jardim LTDA");

        page.getVcard().setEnabled(true);
        page.getVcard().setPhone("+5511999990000");
        page.getVcard().setEmail("oi@cafejardim.com.br");

        page.getSocials().add(new SocialLink(page, "instagram", "https://instagram.com/cafejardim", 0));
        page.getSocials().add(new SocialLink(page, "whatsapp", "https://wa.me/5511999990000", 1));

        // Open every day 08:00–18:00.
        for (int day = 1; day <= 7; day++) {
            page.getHours().add(new BusinessHours(page, day, LocalTime.of(8, 0), LocalTime.of(18, 0)));
        }
        page.setContactCaptureEnabled(true);
        pages.save(page);

        contacts.save(new Contact(page.getId(), "Ana Cliente", "ana@exemplo.com", null,
                bio.ramo.api.contact.ContactService.consentText(page)));
        contacts.save(new Contact(page.getId(), "Bruno Vizinho", null, "11988887777",
                bio.ramo.api.contact.ContactService.consentText(page)));

        LinkGroup main = new LinkGroup(page, null, false, 0);
        groups.save(main);
        Link cardapio = new Link(main, "Cardápio da semana", "https://cafejardim.com.br/cardapio", 0);
        cardapio.setEmoji("☕");
        cardapio.setHighlighted(true);
        cardapio.setHighlightOnlyWhenOpen(false);
        cardapio.setBadge("novo");
        links.save(cardapio);

        LinkGroup delivery = new LinkGroup(page, "Delivery", true, 1);
        groups.save(delivery);
        Link ifood = new Link(delivery, "iFood", "https://www.ifood.com.br/delivery/cafejardim", 0);
        ifood.setHighlightOnlyWhenOpen(true);
        links.save(ifood);

        LinkGroup paraLevar = new LinkGroup(page, "Para levar", false, 2);
        paraLevar.setLayout("grade-2");
        groups.save(paraLevar);
        Link bolo = Link.product(paraLevar, "Bolo de fubá", 1800, 0);
        links.save(bolo);
        Link graos = Link.product(paraLevar, "Café em grãos 250g", 3200, 1);
        links.save(graos);

        log.info("Seed concluído. Login demo: {} / (senha no backend/README.md)", DEMO_EMAIL);
    }
}
