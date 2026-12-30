package bio.ramo.api.page;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.link.Link;
import bio.ramo.api.link.LinkGroup;
import bio.ramo.api.link.LinkGroupRepository;
import bio.ramo.api.link.LinkRepository;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PublicPageIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired bio.ramo.api.billing.PlanFixtures planFixtures;
    @Autowired PageRepository pages;
    @Autowired LinkGroupRepository groups;
    @Autowired LinkRepository links;

    private String visibleLinkId;

    @BeforeEach
    @Transactional
    void seed() {
        if (pages.existsBySlug("testecafe")) {
            return;
        }
        User user = users.save(new User("dono@testecafe.com", "x", "Teste Café"));
        planFixtures.grant(user.getId(), bio.ramo.api.billing.Plan.PRO);

        Page published = new Page(user.getId(), "testecafe", "Teste Café");
        published.setBio("Um café de teste.");
        published.setPublished(true);
        pages.save(published);

        LinkGroup group = groups.save(new LinkGroup(published, null, false, 0));

        group.setLayout("grade-2");
        groups.save(group);
        bio.ramo.api.page.Theme th = published.getTheme();
        th.setButtonStyle("vidro");
        th.setBackground(new bio.ramo.api.page.PageBackground(
                "degrade", null, "ipe-ao-sol", null, null, null, null));
        th.setCover(new bio.ramo.api.page.PageCover("cor", "#e2557b", null, null));
        pages.save(published);

        Link visible = new Link(group, "Cardápio", "https://testecafe.com/cardapio", 0);
        visible.setImageUrl("https://testecafe.com/capa.png");
        visible.setAppearance("post");
        links.save(visible);
        visibleLinkId = visible.getId().toString();

        Link expired = new Link(group, "Promo antiga", "https://testecafe.com/promo", 1);
        expired.setExpireAt(Instant.now().minus(1, ChronoUnit.DAYS));
        links.save(expired);

        Link future = new Link(group, "Promo futura", "https://testecafe.com/futuro", 2);
        future.setPublishAt(Instant.now().plus(1, ChronoUnit.DAYS));
        links.save(future);

        // A second, unpublished page must look identical to a missing one (404).
        User u2 = users.save(new User("dono2@teste.com", "x", "Oculto"));
        Page hidden = new Page(u2.getId(), "ocultocafe", "Oculto");
        hidden.setPublished(false);
        pages.save(hidden);
    }

    @Test
    void returnsPublishedPageWithVisibleLinksOnly() throws Exception {
        mvc.perform(get("/api/v1/public/pages/testecafe"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slug").value("testecafe"))
                .andExpect(jsonPath("$.displayName").value("Teste Café"))
                .andExpect(jsonPath("$.groups[0].links.length()").value(1))
                .andExpect(jsonPath("$.groups[0].links[0].title").value("Cardápio"));
    }

    @Test
    void serializesExpandedThemeAndLinkFields() throws Exception {
        mvc.perform(get("/api/v1/public/pages/testecafe"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme.buttonStyle").value("vidro"))
                .andExpect(jsonPath("$.theme.background.estilo").value("ipe-ao-sol"))
                .andExpect(jsonPath("$.theme.cover.cor").value("#e2557b"))
                .andExpect(jsonPath("$.groups[0].layout").value("grade-2"))
                .andExpect(jsonPath("$.groups[0].links[0].imageUrl")
                        .value("https://testecafe.com/capa.png"))
                .andExpect(jsonPath("$.groups[0].links[0].appearance").value("post"));
    }

    @Test
    void unknownSlugReturns404() throws Exception {
        mvc.perform(get("/api/v1/public/pages/naoexiste"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("Não encontrado"));
    }

    @Test
    void unpublishedPageReturns404LikeMissing() throws Exception {
        mvc.perform(get("/api/v1/public/pages/ocultocafe"))
                .andExpect(status().isNotFound());
    }

    @Test
    void viewEndpointAccepts202() throws Exception {
        mvc.perform(post("/api/v1/public/pages/testecafe/views"))
                .andExpect(status().isAccepted());
    }

    @Test
    void qrEndpointReturnsSvg() throws Exception {
        mvc.perform(get("/api/v1/public/pages/testecafe/qr").param("format", "svg"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("image/svg+xml"));
    }
}
