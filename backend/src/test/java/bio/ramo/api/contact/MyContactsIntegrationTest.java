package bio.ramo.api.contact;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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

// Painel de contatos: isolamento entre donos + CSV Excel BR. IP 10.77.0.15.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class MyContactsIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired bio.ramo.api.billing.PlanFixtures planFixtures;

    private String tokenA;
    private String tokenB;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.15"); return request; };
    }

    private String registerAndLogin(String email, String slug, String name) throws Exception {
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"%s","displayName":"%s"}"""
                        .formatted(email, slug, name)));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        return mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @BeforeAll
    void setup() throws Exception {
        tokenA = registerAndLogin("donoa@exemplo.com", "donoa", "Açaí da Ana");
        tokenB = registerAndLogin("donob@exemplo.com", "donob", "Barbearia do Beto");
        planFixtures.grant("donoa@exemplo.com", bio.ramo.api.billing.Plan.PRO);
        planFixtures.grant("donob@exemplo.com", bio.ramo.api.billing.Plan.PRO);
        for (String token : new String[]{tokenA, tokenB}) {
            mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"published\":true,\"contactCapture\":{\"enabled\":true}}"));
        }
        mvc.perform(post("/api/v1/public/pages/donoa/contacts").with(clientIp())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"Cliente da Ana — açaí & cia","email":"cliente@exemplo.com","consent":true,"website":""}"""));
    }

    @Test
    void donoSoVeOsProprosContatos() throws Exception {
        var deA = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk()).andReturn();
        assertThat(deA.getResponse().getContentAsString()).contains("cliente@exemplo.com");
        var deB = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk()).andReturn();
        assertThat(deB.getResponse().getContentAsString()).doesNotContain("cliente@exemplo.com");
    }

    @Test
    void excluirContatoAlheioDa404() throws Exception {
        // Contato próprio deste teste: não consome o do @BeforeAll, senão a
        // ordem dos métodos (não declarada) derrubaria donoSoVeOsProprosContatos.
        mvc.perform(post("/api/v1/public/pages/donoa/contacts").with(clientIp())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"Contato temporário","email":"temporario@exemplo.com","consent":true,"website":""}"""));
        var deA = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + tokenA)).andReturn();
        var lista = mapper.readTree(deA.getResponse().getContentAsString());
        String id = null;
        for (var c : lista) {
            if ("temporario@exemplo.com".equals(c.get("email").asText(null))) {
                id = c.get("id").asText();
            }
        }
        assertThat(id).isNotNull();
        mvc.perform(delete("/api/v1/my/contacts/" + id).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());
        // o dono certo exclui de verdade
        mvc.perform(delete("/api/v1/my/contacts/" + id).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNoContent());
        var depois = mvc.perform(get("/api/v1/my/contacts").header("Authorization", "Bearer " + tokenA)).andReturn();
        assertThat(depois.getResponse().getContentAsString()).doesNotContain("temporario@exemplo.com");
    }

    @Test
    void csvTemBomSeparadorPontoEVirgulaEAcentos() throws Exception {
        mvc.perform(post("/api/v1/public/pages/donob/contacts").with(clientIp())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"João; o Fiel","phone":"(41) 98888-0000","consent":true,"website":""}"""));
        var res = mvc.perform(get("/api/v1/my/contacts/export").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andReturn();
        byte[] body = res.getResponse().getContentAsByteArray();
        // BOM UTF-8
        assertThat(body[0] & 0xFF).isEqualTo(0xEF);
        assertThat(body[1] & 0xFF).isEqualTo(0xBB);
        assertThat(body[2] & 0xFF).isEqualTo(0xBF);
        String csv = new String(body, java.nio.charset.StandardCharsets.UTF_8);
        assertThat(csv).contains("nome;email;telefone;consentimento;data");
        assertThat(csv).contains("\"João; o Fiel\""); // ; no valor => aspas
        assertThat(csv).contains("41988880000");
        assertThat(res.getResponse().getHeader("Content-Disposition")).contains("contatos.csv");
    }

    /** O nome vem de um formulário público e o CSV existe para abrir no Excel:
     *  uma célula iniciada por = + - @ vira fórmula ativa na planilha do dono. */
    @Test
    void csvNeutralizaFormulaEnviadaPeloVisitante() throws Exception {
        mvc.perform(post("/api/v1/public/pages/donob/contacts").with(clientIp())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"=HYPERLINK(\\"https://evil.tld\\",\\"Clique\\")","email":"bot@evil.tld","consent":true,"website":""}"""));
        var res = mvc.perform(get("/api/v1/my/contacts/export").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andReturn();
        String csv = new String(res.getResponse().getContentAsByteArray(), java.nio.charset.StandardCharsets.UTF_8);
        assertThat(csv).contains("'=HYPERLINK");     // apóstrofo neutraliza a fórmula
        assertThat(csv).doesNotContain(";=HYPERLINK"); // e nunca abre a célula com '='
        assertThat(csv).doesNotContain("\n=HYPERLINK");
    }
}
