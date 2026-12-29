package bio.ramo.api.link;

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

// Auth (register+login) runs once for the whole class in @BeforeAll rather than
// per test method. @TestInstance(PER_CLASS) is what allows @BeforeAll to be a
// non-static instance method with access to the autowired MockMvc/ObjectMapper.
// Both auth requests are pinned to a dedicated remote IP (clientIp()) so this
// class's 2 auth calls land in their own per-IP rate-limit bucket (10 req/min
// on /api/v1/auth/**, see RateLimitService) — fully decoupled from whatever
// bucket state the shared/cached ApplicationContext carries from other
// auth-using test classes (AuthFlowIntegrationTest, PageThemePatchIntegrationTest,
// ...). Because auth happens exactly once no matter how many @Test methods
// exist, this class stays robust as more tests are added here.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class LinkSanitizationIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;
    private String groupId;

    /** Dedicated remote IP => this class gets its own auth rate-limit bucket. */
    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.2"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "linktester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"linktester","displayName":"Link"}"""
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

    @Test
    void rejectsJavascriptUrl() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Perigo","url":"javascript:alert(1)"}""".formatted(groupId)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void acceptsHttpsUrl() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Site","url":"https://exemplo.com"}""".formatted(groupId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.url").value("https://exemplo.com"));
    }

    @Test
    void rejectsJavascriptImageUrl() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Com img","url":"https://exemplo.com","imageUrl":"javascript:alert(1)"}"""
                                .formatted(groupId)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void acceptsImageUrlAndAppearance() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Com img","url":"https://exemplo.com","imageUrl":"https://exemplo.com/f.png","appearance":"post"}"""
                                .formatted(groupId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.imageUrl").value("https://exemplo.com/f.png"))
                .andExpect(jsonPath("$.appearance").value("post"));
    }

    @Test
    void rejectsOversizedImageUrl() throws Exception {
        String longUrl = "https://exemplo.com/" + "a".repeat(2100); // URL válida por esquema, mas > 2048
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Grande","url":"https://exemplo.com","imageUrl":"%s"}"""
                                .formatted(groupId, longUrl)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void groupUpdatePersistsLayout() throws Exception {
        mvc.perform(patch("/api/v1/my/groups/" + groupId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"layout":"grade-2"}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.layout").value("grade-2"));
    }
}
