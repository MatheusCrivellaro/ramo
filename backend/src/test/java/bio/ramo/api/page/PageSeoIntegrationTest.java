package bio.ramo.api.page;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

// PATCH round-trip tests reuse the register+login-once-in-@BeforeAll pattern from
// TextBlockIntegrationTest/PageThemePatchIntegrationTest, pinned to a dedicated
// remote IP so this class's auth calls land in their own per-IP rate-limit bucket.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PageSeoIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired bio.ramo.api.billing.PlanFixtures planFixtures;
    @Autowired UserRepository users;
    @Autowired PageRepository pages;

    private String token;

    /** Dedicated remote IP => this class gets its own auth rate-limit bucket. */
    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.5"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "seotester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"seotester","displayName":"Seo"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @BeforeEach
    @Transactional
    void seed() {
        if (pages.existsBySlug("cafeseo")) {
            return;
        }
        User user = users.save(new User("dono@cafeseo.com", "x", "Café Seo"));
        planFixtures.grant(user.getId(), bio.ramo.api.billing.Plan.PRO);

        Page page = new Page(user.getId(), "cafeseo", "Café Seo");
        page.setPublished(true);
        page.setSeoTitle("Café Jardim — cardápio e horários");
        page.setSeoDescription("Confira o cardápio, horário de funcionamento e localização do Café Jardim.");
        pages.save(page);
    }

    @Test
    void respostaPublicaTrazSeoTitle() throws Exception {
        mvc.perform(get("/api/v1/public/pages/cafeseo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seoTitle").value("Café Jardim — cardápio e horários"));
    }

    @Test
    void respostaPublicaTrazSeoDescription() throws Exception {
        mvc.perform(get("/api/v1/public/pages/cafeseo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seoDescription")
                        .value("Confira o cardápio, horário de funcionamento e localização do Café Jardim."));
    }

    @Test
    void patchComSeoTitleESeoDescriptionPersiste() throws Exception {
        mvc.perform(patch("/api/v1/my/page")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"seoTitle":"Título SEO da página","seoDescription":"Descrição SEO da página."}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seoTitle").value("Título SEO da página"))
                .andExpect(jsonPath("$.seoDescription").value("Descrição SEO da página."));

        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seoTitle").value("Título SEO da página"))
                .andExpect(jsonPath("$.seoDescription").value("Descrição SEO da página."));
    }

    @Test
    void patchSemCamposSeoMantemValoresEComStringVaziaLimpa() throws Exception {
        mvc.perform(patch("/api/v1/my/page")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"seoTitle":"Valor original","seoDescription":"Descrição original."}"""))
                .andExpect(status().isOk());

        // PATCH sem os campos de SEO (ausentes = null) não deve tocar nos valores existentes.
        mvc.perform(patch("/api/v1/my/page")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bio":"Uma bio qualquer"}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seoTitle").value("Valor original"))
                .andExpect(jsonPath("$.seoDescription").value("Descrição original."));

        // PATCH com string vazia limpa os campos (blankToNull).
        mvc.perform(patch("/api/v1/my/page")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"seoTitle":"","seoDescription":""}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seoTitle").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.seoDescription").value(org.hamcrest.Matchers.nullValue()));

        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seoTitle").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.seoDescription").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void patchComSeoTitleMuitoLongoRejeitado() throws Exception {
        String longo = "a".repeat(71);
        mvc.perform(patch("/api/v1/my/page")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"seoTitle":"%s"}""".formatted(longo)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("seoTitle: é longo demais"));
    }
}
