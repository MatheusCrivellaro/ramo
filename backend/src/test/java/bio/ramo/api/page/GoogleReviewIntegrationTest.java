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

// Avaliações do Google (versão manual): o dono informa a nota e cola o link do perfil.
// register+login uma vez em @BeforeAll, IP dedicado 10.77.0.9 => bucket próprio de rate-limit de auth.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class GoogleReviewIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.9"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "googletester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"googletester","displayName":"Google"}"""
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
    void salvaNotaELinkERefleteNaPublica() throws Exception {
        patchPage("""
                {"published":true,"google":{"enabled":true,"rating":4.8,"reviewUrl":"https://g.page/r/abc/review"}}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.google.enabled").value(true))
                .andExpect(jsonPath("$.google.rating").value(4.8))
                .andExpect(jsonPath("$.google.reviewUrl").value("https://g.page/r/abc/review"));

        mvc.perform(get("/api/v1/public/pages/googletester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.google.rating").value(4.8));
    }

    @Test
    void arredondaNotaParaUmaCasa() throws Exception {
        patchPage("""
                {"google":{"enabled":true,"rating":4.75,"reviewUrl":"https://g.page/r/abc/review"}}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.google.rating").value(4.8));
    }

    @Test
    void rejeitaNotaForaDaFaixa() throws Exception {
        patchPage("""
                {"google":{"rating":5.5}}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A nota deve estar entre 0 e 5."));
        patchPage("""
                {"google":{"rating":-1}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejeitaUrlPerigosa() throws Exception {
        patchPage("""
                {"google":{"reviewUrl":"javascript:alert(1)"}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void habilitarSemNotaOuLinkRetorna400() throws Exception {
        patchPage("""
                {"google":{"enabled":false,"rating":null,"reviewUrl":""}}""")
                .andExpect(status().isOk());
        patchPage("""
                {"google":{"enabled":true}}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Informe a nota e o link do seu perfil no Google."));
    }

    @Test
    void desligadoNaoVazaNaPublica() throws Exception {
        patchPage("""
                {"published":true,"google":{"enabled":true,"rating":4.8,"reviewUrl":"https://g.page/r/abc/review"}}""")
                .andExpect(status().isOk());
        patchPage("""
                {"google":{"enabled":false}}""")
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/pages/googletester"))
                .andExpect(jsonPath("$.google.enabled").value(false))
                .andExpect(jsonPath("$.google.rating").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.google.reviewUrl").value(org.hamcrest.Matchers.nullValue()));
    }
}
