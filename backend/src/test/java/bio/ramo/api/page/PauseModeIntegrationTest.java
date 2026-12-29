package bio.ramo.api.page;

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

// Modo férias: aviso no topo sem despublicar. register+login uma vez em @BeforeAll,
// IP dedicado 10.77.0.7 => bucket próprio de rate-limit de auth.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PauseModeIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.7"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "pausetester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"pausetester","displayName":"Pausa"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private org.springframework.test.web.servlet.ResultActions patchPage(String json) throws Exception {
        return mvc.perform(patch("/api/v1/my/page")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void pausaComDataFuturaFicaAtivaNaPublica() throws Exception {
        String until = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(5).toString();
        patchPage("""
                {"published":true,"pause":{"enabled":true,"message":"Voltamos logo 🌿","until":"%s"}}"""
                .formatted(until))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pause.enabled").value(true))
                .andExpect(jsonPath("$.pause.message").value("Voltamos logo 🌿"))
                .andExpect(jsonPath("$.pause.until").value(until));

        mvc.perform(get("/api/v1/public/pages/pausetester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pause.active").value(true))
                .andExpect(jsonPath("$.pause.message").value("Voltamos logo 🌿"))
                .andExpect(jsonPath("$.pause.until").value(until));
    }

    @Test
    void dataPassadaDesativaSozinha() throws Exception {
        String ontem = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).minusDays(1).toString();
        patchPage("""
                {"published":true,"pause":{"enabled":true,"until":"%s"}}""".formatted(ontem))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/pages/pausetester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pause.active").value(false))
                .andExpect(jsonPath("$.pause.message").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void nullExplicitoLimpaAData() throws Exception {
        patchPage("""
                {"published":true,"pause":{"enabled":true,"until":null}}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pause.until").value(org.hamcrest.Matchers.nullValue()));
        mvc.perform(get("/api/v1/public/pages/pausetester"))
                .andExpect(jsonPath("$.pause.active").value(true));
    }

    @Test
    void desligadaNaoVazaMensagem() throws Exception {
        patchPage("""
                {"published":true,"pause":{"enabled":false,"message":"segredo"}}""")
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/pages/pausetester"))
                .andExpect(jsonPath("$.pause.active").value(false))
                .andExpect(jsonPath("$.pause.message").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void mensagemLongaDemaisRetorna400() throws Exception {
        patchPage("{\"pause\":{\"message\":\"" + "a".repeat(201) + "\"}}")
                .andExpect(status().isBadRequest());
    }
}
