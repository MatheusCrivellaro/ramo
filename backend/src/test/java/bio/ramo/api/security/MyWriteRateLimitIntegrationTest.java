package bio.ramo.api.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class MyWriteRateLimitIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;

    /** IP dedicado => o balde de auth por-IP desta classe não colide com outras. */
    private static RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.78.0.1"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "ratelimituser@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"ratelimituser","displayName":"RL"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void throttlesWritesPerUser() throws Exception {
        // Prova que o filtro por-usuário barra escritas em /my/** (429). O balde tem refill
        // contínuo, então em vez de fixar o número exato aqui, disparamos até o throttle — o
        // limite preciso de 120/min é travado no unit RateLimitServiceTest.limitsUserWritesTo120PerMinute.
        boolean throttled = false;
        for (int i = 0; i < 250 && !throttled; i++) {
            int st = mvc.perform(patch("/api/v1/my/page")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"theme\":{}}"))
                    .andReturn().getResponse().getStatus();
            throttled = st == 429;
        }
        assertThat(throttled).isTrue();
    }
}
