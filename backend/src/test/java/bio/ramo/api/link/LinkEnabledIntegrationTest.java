package bio.ramo.api.link;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LinkEnabledIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired PageRepository pages;
    @Autowired LinkGroupRepository groups;
    @Autowired LinkRepository links;

    @BeforeEach
    @Transactional
    void seed() {
        if (pages.existsBySlug("cafetoggle")) return;
        User user = users.save(new User("dono@cafetoggle.com", "x", "Café Toggle"));
        Page page = new Page(user.getId(), "cafetoggle", "Café Toggle");
        page.setPublished(true);
        pages.save(page);
        LinkGroup group = groups.save(new LinkGroup(page, null, false, 0));

        Link on = new Link(group, "Cardápio", "https://cafetoggle.com/cardapio", 0);
        links.save(on);

        Link off = new Link(group, "Promo desligada", "https://cafetoggle.com/promo", 1);
        off.setEnabled(false);
        links.save(off);
    }

    @Test
    void paginaPublicaOmiteLinkDesativado() throws Exception {
        mvc.perform(get("/api/v1/public/pages/cafetoggle"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].links.length()").value(1))
                .andExpect(jsonPath("$.groups[0].links[0].title").value("Cardápio"));
    }
}
