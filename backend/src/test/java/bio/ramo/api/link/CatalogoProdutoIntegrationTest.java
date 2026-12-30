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

// Auth (register+login) runs once for the whole class in @BeforeAll — see the
// rationale in LinkSanitizationIntegrationTest. Pinned to a dedicated remote IP
// so this class's auth calls land in their own per-IP rate-limit bucket.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class CatalogoProdutoIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;
    private String groupId;

    /** Dedicated remote IP => this class gets its own auth rate-limit bucket. */
    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.8"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "produtotester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"produtotester","displayName":"Produto"}"""
                        .formatted(email)));

        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();

        var group = mvc.perform(post("/api/v1/my/groups")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andReturn();
        groupId = mapper.readTree(group.getResponse().getContentAsString()).get("id").asText();
    }

    @Test
    void criaProdutoComPrecoSemUrl() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Bolo de fubá","kind":"produto","priceCents":1800}"""
                                .formatted(groupId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("produto"))
                .andExpect(jsonPath("$.priceCents").value(1800))
                .andExpect(jsonPath("$.url").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void produtoSemPrecoRetorna400() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Sem preço","kind":"produto"}""".formatted(groupId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("O preço do produto é obrigatório."));
    }

    @Test
    void precoZeroOuNegativoRetorna400() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Grátis?","kind":"produto","priceCents":0}"""
                                .formatted(groupId)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void atualizaPrecoDeProdutoEIgnoraPrecoEmLinkComum() throws Exception {
        String produtoId = criarProduto("Café 250g", 3200);
        mvc.perform(patch("/api/v1/my/links/" + produtoId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"priceCents\":3500}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.priceCents").value(3500));

        var comum = mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Site","url":"https://exemplo.com"}""".formatted(groupId)))
                .andReturn();
        String comumId = mapper.readTree(comum.getResponse().getContentAsString()).get("id").asText();
        mvc.perform(patch("/api/v1/my/links/" + comumId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"priceCents\":9900}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.priceCents").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void paginaPublicaExpoeProdutoEPrecoECliqueConta() throws Exception {
        String produtoId = criarProduto("Trufa", 900);
        mvc.perform(patch("/api/v1/my/page")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"published\":true}"))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/public/pages/produtotester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].links[?(@.id == '%s')].priceCents".formatted(produtoId))
                        .value(org.hamcrest.Matchers.contains(900)));

        // Clique em produto conta (produto não tem URL, mas o destino wa.me é real).
        mvc.perform(post("/api/v1/public/pages/produtotester/links/" + produtoId + "/clicks"))
                .andExpect(status().isAccepted());
        String hoje = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).toString();
        mvc.perform(get("/api/v1/my/analytics").param("from", hoje).param("to", hoje)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.clicks[?(@.linkId == '%s')].count".formatted(produtoId))
                        .value(org.hamcrest.Matchers.contains(1)));
    }

    private String criarProduto(String title, int priceCents) throws Exception {
        var res = mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"%s","kind":"produto","priceCents":%d}"""
                                .formatted(groupId, title, priceCents)))
                .andReturn();
        return mapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }
}
