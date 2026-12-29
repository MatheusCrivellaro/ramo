package bio.ramo.api.contact;

import static org.assertj.core.api.Assertions.assertThat;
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

// Captura de contatos (LGPD): consentimento explícito com timestamp, honeypot,
// IP nunca armazenado, 202 idêntico para duplicado/honeypot (não enumerável).
// Auth no IP 10.77.0.13; cada teste envia contato de um IP PRÓPRIO (10.79.0.x)
// porque o rate limit do envio é 5/min por IP — um IP só estouraria na suíte.
// Rate limit testado isolado no 10.77.0.14.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class ContactCaptureIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor ip(String addr) {
        return request -> { request.setRemoteAddr(addr); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "contatotester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(ip("10.77.0.13")).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"contatotester","displayName":"Estúdio Contato"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(ip("10.77.0.13")).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"published\":true,\"contactCapture\":{\"enabled\":true}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contactCapture.enabled").value(true));
    }

    private org.springframework.test.web.servlet.ResultActions submit(String json, String addr) throws Exception {
        return mvc.perform(post("/api/v1/public/pages/contatotester/contacts")
                .with(ip(addr)).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void fluxoFeliz202ComConsentimentoRegistrado() throws Exception {
        submit("""
                {"name":"Ana","phone":"(11) 99999-0001","consent":true,"website":""}""", "10.79.0.1")
                .andExpect(status().isAccepted());
        var list = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        String body = list.getResponse().getContentAsString();
        assertThat(body).contains("Ana");
        assertThat(body).contains("11999990001"); // telefone normalizado (só dígitos)
        assertThat(body).contains("Autorizo Estúdio Contato");
        assertThat(body).contains("createdAt");
    }

    @Test
    void semConsentimentoDa400() throws Exception {
        submit("""
                {"name":"Beto","email":"beto@exemplo.com","consent":false,"website":""}""", "10.79.0.2")
                .andExpect(status().isBadRequest());
        submit("""
                {"name":"Beto","email":"beto@exemplo.com","website":""}""", "10.79.0.2")
                .andExpect(status().isBadRequest());
    }

    @Test
    void semNenhumContatoDa400() throws Exception {
        submit("""
                {"name":"Caio","consent":true,"website":""}""", "10.79.0.3")
                .andExpect(status().isBadRequest());
    }

    /** O honeypot não pode virar oráculo: um payload inválido responde o MESMO
     *  400 com ou sem a armadilha preenchida, senão o bot descobre qual campo é. */
    @Test
    void payloadInvalidoDa400IgualComOuSemHoneypot() throws Exception {
        submit("""
                {"name":"Bot","email":"bot@spam.com","consent":false,"website":"https://spam.com"}""", "10.79.0.8")
                .andExpect(status().isBadRequest());
        submit("""
                {"name":"Bot","consent":true,"website":"https://spam.com"}""", "10.79.0.8")
                .andExpect(status().isBadRequest());
        submit("""
                {"name":"Bot","phone":"123","consent":true,"website":"https://spam.com"}""", "10.79.0.8")
                .andExpect(status().isBadRequest());
    }

    @Test
    void honeypotPreenchidoResponde202SemGravar() throws Exception {
        submit("""
                {"name":"Bot","email":"bot@spam.com","consent":true,"website":"https://spam.com"}""", "10.79.0.4")
                .andExpect(status().isAccepted());
        var list = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + token)).andReturn();
        assertThat(list.getResponse().getContentAsString()).doesNotContain("bot@spam.com");
    }

    @Test
    void duplicadoResponde202SemDuplicar() throws Exception {
        submit("""
                {"name":"Dani","email":"dani@exemplo.com","consent":true,"website":""}""", "10.79.0.5")
                .andExpect(status().isAccepted());
        submit("""
                {"name":"Dani de novo","email":"DANI@exemplo.com","consent":true,"website":""}""", "10.79.0.5")
                .andExpect(status().isAccepted());
        var list = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + token)).andReturn();
        String body = list.getResponse().getContentAsString();
        assertThat(body.split("dani@exemplo.com", -1)).hasSize(2); // aparece 1 vez
    }

    @Test
    void capturaDesligadaDa404IdenticoAoSlugInexistente() throws Exception {
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"contactCapture\":{\"enabled\":false}}"));
        submit("""
                {"name":"Eva","email":"eva@exemplo.com","consent":true,"website":""}""", "10.79.0.6")
                .andExpect(status().isNotFound());
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"contactCapture\":{\"enabled\":true}}"));
    }

    @Test
    void payloadPublicoExpoeSoOEnabled() throws Exception {
        mvc.perform(get("/api/v1/public/pages/contatotester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contactCapture.enabled").value(true));
    }

    @Test
    void telefoneForaDoPadraoDa400() throws Exception {
        submit("""
                {"name":"Gil","phone":"123","consent":true,"website":""}""", "10.79.0.7")
                .andExpect(status().isBadRequest());
    }

    @Test
    void envioTemRateLimitProprioPorIp() throws Exception {
        for (int i = 0; i < 5; i++) {
            submit("""
                    {"name":"Flood %d","email":"flood%d@exemplo.com","consent":true,"website":""}"""
                    .formatted(i, i), "10.77.0.14")
                    .andExpect(status().isAccepted());
        }
        submit("""
                {"name":"Flood 6","email":"flood6@exemplo.com","consent":true,"website":""}""", "10.77.0.14")
                .andExpect(status().isTooManyRequests());
    }
}
