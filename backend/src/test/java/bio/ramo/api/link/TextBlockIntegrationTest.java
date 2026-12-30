package bio.ramo.api.link;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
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

// Auth (register+login) runs once for the whole class in @BeforeAll — see the
// rationale in LinkSanitizationIntegrationTest. Pinned to a dedicated remote IP
// so this class's auth calls land in their own per-IP rate-limit bucket.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class TextBlockIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UserRepository users;
    @Autowired PageRepository pages;
    @Autowired LinkGroupRepository groups;
    @Autowired LinkRepository links;

    private String token;
    private String groupId;

    /** Dedicated remote IP => this class gets its own auth rate-limit bucket. */
    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.3"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "textblocktester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"textblocktester","displayName":"Texto"}"""
                        .formatted(email)));

        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();

        var group = mvc.perform(post("/api/v1/my/groups")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Meus links","collapsible":false}"""))
                .andExpect(status().isCreated())
                .andReturn();
        groupId = mapper.readTree(group.getResponse().getContentAsString()).get("id").asText();
    }

    @BeforeEach
    @Transactional
    void seed() {
        if (pages.existsBySlug("cafetexto")) return;
        User user = users.save(new User("dono@cafetexto.com", "x", "Café Texto"));
        Page page = new Page(user.getId(), "cafetexto", "Café Texto");
        page.setPublished(true);
        pages.save(page);
        LinkGroup group = groups.save(new LinkGroup(page, null, false, 0));

        Link texto = Link.textBlock(group, "Aviso", "Fechados de 12 a 20 de julho. Boas férias!", 0);
        links.save(texto);
    }

    @Test
    void paginaPublicaEntregaBlocoDeTexto() throws Exception {
        mvc.perform(get("/api/v1/public/pages/cafetexto"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].links[0].kind").value("texto"))
                .andExpect(jsonPath("$.groups[0].links[0].body").value("Fechados de 12 a 20 de julho. Boas férias!"))
                .andExpect(jsonPath("$.groups[0].links[0].url").doesNotExist());
    }

    @Test
    void createLinkComumIgnoraBodyEnviado() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Site","url":"https://exemplo.com","body":"Isso não deveria persistir"}"""
                                .formatted(groupId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("link"))
                .andExpect(jsonPath("$.body").doesNotExist());
    }

    @Test
    void patchComBodyVazioEmBlocoDeTextoRejeitado() throws Exception {
        var created = mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Aviso","kind":"texto","body":"Texto original"}"""
                                .formatted(groupId)))
                .andExpect(status().isCreated())
                .andReturn();
        String linkId = mapper.readTree(created.getResponse().getContentAsString()).get("id").asText();

        mvc.perform(patch("/api/v1/my/links/" + linkId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"body":""}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("O texto do bloco é obrigatório."));
    }
}
