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

// Validação da chave PIX + sugestões de valor: register+login uma vez em @BeforeAll,
// IP dedicado 10.77.0.6 => bucket próprio de rate-limit de auth.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PixKeyValidationIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.6"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "pixtester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"pixtester","displayName":"Pix"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private org.springframework.test.web.servlet.ResultActions patchPix(String pixJson) throws Exception {
        return mvc.perform(patch("/api/v1/my/page")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"pix\":" + pixJson + "}"));
    }

    @Test
    void aceitaCnpjComPontuacaoECanonicalizaTipo() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"cnpj","key":"12.345.678/0001-90","merchantName":"Loja Teste"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.keyType").value("CNPJ"))
                .andExpect(jsonPath("$.pix.key").value("12.345.678/0001-90"));
    }

    @Test
    void canonicalizaTipoLegadoComAcento() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"Aleatória","key":"123e4567-e12b-12d1-a456-426655440000"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.keyType").value("ALEATORIA"));
    }

    @Test
    void rejeitaChaveQueNaoConfereComTipo() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"EMAIL","key":"nao-e-um-email"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A chave PIX não confere com o tipo selecionado."));
    }

    @Test
    void rejeitaEmailNaoAsciiOuLongoDemais() throws Exception {
        // Não-ASCII/longa corromperia o TLV do BR Code (len em chars vs bytes) — e o DICT não aceita.
        patchPix("""
                {"enabled":true,"keyType":"EMAIL","key":"josé@exemplo.com"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A chave PIX não confere com o tipo selecionado."));
        patchPix("{\"enabled\":true,\"keyType\":\"EMAIL\",\"key\":\"" + "a".repeat(70) + "@exemplo.com\"}")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejeitaHabilitarSemChave() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"CPF","key":""}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Informe o tipo e a chave PIX para habilitar o PIX."));
    }

    @Test
    void rejeitaTipoDesconhecido() throws Exception {
        patchPix("""
                {"keyType":"PASSAPORTE"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Tipo de chave PIX inválido."));
    }

    @Test
    void persisteSugestoesNormalizadasERoundTrip() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"EMAIL","key":"oi@loja.com","suggestedAmounts":["10","25.5","50.00"]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.suggestedAmounts[0]").value("10.00"))
                .andExpect(jsonPath("$.pix.suggestedAmounts[1]").value("25.50"))
                .andExpect(jsonPath("$.pix.suggestedAmounts[2]").value("50.00"));

        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.suggestedAmounts.length()").value(3));
    }

    @Test
    void listaVaziaLimpaSugestoes() throws Exception {
        patchPix("""
                {"suggestedAmounts":[]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.suggestedAmounts.length()").value(0));
    }

    @Test
    void rejeitaSugestaoInvalida() throws Exception {
        patchPix("""
                {"suggestedAmounts":["abc"]}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Sugestão de valor inválida. Use números como 10.00."));
    }

    @Test
    void rejeitaMaisDeTresSugestoes() throws Exception {
        patchPix("""
                {"suggestedAmounts":["1.00","2.00","3.00","4.00"]}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void paginaPublicaExpoeSugestoes() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"EMAIL","key":"oi@loja.com","suggestedAmounts":["10.00"]}""")
                .andExpect(status().isOk());
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"published\":true}"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/pages/pixtester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.suggestedAmounts[0]").value("10.00"));
    }
}
