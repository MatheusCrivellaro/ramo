package bio.ramo.api.page;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.analytics.ClickEventRepository;
import bio.ramo.api.link.Link;
import bio.ramo.api.link.LinkGroup;
import bio.ramo.api.link.LinkGroupRepository;
import bio.ramo.api.link.LinkRepository;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** Fase 1 fix: the click endpoint must not record clicks on disabled links
 * (nor on text blocks, which have no URL) while still returning 202 always,
 * so a bad actor can't tell disabled/missing links apart from live ones. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PublicLinkClickIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired PageRepository pages;
    @Autowired LinkGroupRepository groups;
    @Autowired LinkRepository links;
    @Autowired ClickEventRepository clickEvents;

    private String disabledLinkId;

    @BeforeEach
    @Transactional
    void seed() {
        if (pages.existsBySlug("cliquecafe")) {
            return;
        }
        User user = users.save(new User("dono@cliquecafe.com", "x", "Clique Café"));
        Page page = new Page(user.getId(), "cliquecafe", "Clique Café");
        page.setPublished(true);
        pages.save(page);

        LinkGroup group = groups.save(new LinkGroup(page, null, false, 0));

        Link disabled = new Link(group, "Promo pausada", "https://cliquecafe.com/promo", 0);
        disabled.setEnabled(false);
        links.save(disabled);
        disabledLinkId = disabled.getId().toString();
    }

    @Test
    void clickOnDisabledLinkIsAccepted202ButNotRecorded() throws Exception {
        long before = clickEvents.count();

        mvc.perform(post("/api/v1/public/pages/cliquecafe/links/" + disabledLinkId + "/clicks"))
                .andExpect(status().isAccepted());

        assertThat(clickEvents.count()).isEqualTo(before);
    }
}
