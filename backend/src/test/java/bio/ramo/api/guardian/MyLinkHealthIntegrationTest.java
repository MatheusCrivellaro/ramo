package bio.ramo.api.guardian;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import org.springframework.test.web.servlet.request.RequestPostProcessor;

// Auth (register+login) runs once for the whole class in @BeforeAll — see the
// rationale in LinkSanitizationIntegrationTest. Pinned to a dedicated remote IP
// so this class's auth calls land in their own per-IP rate-limit bucket.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class MyLinkHealthIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;

    private static RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.4"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "healthtester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"healthtester","displayName":"Saude"}"""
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
        String groupId = mapper.readTree(group.getResponse().getContentAsString()).get("id").asText();

        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Site","url":"https://exemplo.com"}"""
                                .formatted(groupId)))
                .andExpect(status().isCreated());

        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Aviso","kind":"texto","body":"Estamos fechados hoje."}"""
                                .formatted(groupId)))
                .andExpect(status().isCreated());
    }

    @Test
    void healthListExcludesTextBlocks() throws Exception {
        mvc.perform(get("/api/v1/my/links/health").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Site"));
    }
}
