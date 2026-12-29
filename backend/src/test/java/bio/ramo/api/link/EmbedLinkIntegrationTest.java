package bio.ramo.api.link;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

// Embed sob demanda: opt-in do dono por link (embed_enabled). IP dedicado 10.77.0.10.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class EmbedLinkIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;
    private String groupId;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.10"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "embedtester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"embedtester","displayName":"Embed"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"published\":true}"));
        var group = mvc.perform(post("/api/v1/my/groups").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andReturn();
        groupId = mapper.readTree(group.getResponse().getContentAsString()).get("id").asText();
    }

    private String createLink(String json) throws Exception {
        var res = mvc.perform(post("/api/v1/my/links").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isCreated())
                .andReturn();
        return mapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }

    @Test
    void createComEmbedEnabledEcoaNoPainelENaPublica() throws Exception {
        createLink("""
                {"groupId":"%s","title":"Clipe novo","url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ","embedEnabled":true}"""
                .formatted(groupId));
        mvc.perform(get("/api/v1/public/pages/embedtester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].links[?(@.title=='Clipe novo')].embedEnabled").value(true));
    }

    @Test
    void patchLigaEDesligaOEmbed() throws Exception {
        String id = createLink("""
                {"groupId":"%s","title":"Mapa","url":"https://www.google.com/maps?q=Curitiba"}"""
                .formatted(groupId));
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"embedEnabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.embedEnabled").value(true));
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"embedEnabled\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.embedEnabled").value(false));
    }

    @Test
    void embedNaoSeAplicaABlocoDeTexto() throws Exception {
        String id = createLink("""
                {"groupId":"%s","title":"Aviso","kind":"texto","body":"Só um aviso.","embedEnabled":true}"""
                .formatted(groupId));
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"embedEnabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.embedEnabled").value(false));
    }
}
