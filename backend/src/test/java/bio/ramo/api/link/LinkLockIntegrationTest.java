package bio.ramo.api.link;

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

// Lock de link: fricção intencional, não segurança. A URL protegida NUNCA sai
// no payload público; abrir exige POST /unlock com o código. IP 10.77.0.11
// (fluxo) e 10.77.0.12 (rate limit do unlock, bucket próprio por IP).
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class LinkLockIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired bio.ramo.api.billing.PlanFixtures planFixtures;

    private String token;
    private String groupId;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor ip(String addr) {
        return request -> { request.setRemoteAddr(addr); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "locktester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"locktester","displayName":"Lock"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        planFixtures.grant(email, bio.ramo.api.billing.Plan.PRO);
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"published\":true}"));
        var group = mvc.perform(post("/api/v1/my/groups").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andReturn();
        groupId = mapper.readTree(group.getResponse().getContentAsString()).get("id").asText();
    }

    /** Fronteira multi-tenant: o unlock resolve o link SEMPRE no escopo do slug
     *  da URL — o link de uma página não abre pelo slug de outra, mesmo com o
     *  código certo. IP .16 só no unlock (bucket de 5/min do .11 já tem uso). */
    @Test
    void unlockPeloSlugDeOutraPaginaDa404() throws Exception {
        String id = createLockedLink("Da página A", "chaveA1");
        mvc.perform(post("/api/v1/auth/register").with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"locktester2@exemplo.com","password":"senhaforte123","slug":"locktester2","displayName":"Lock B"}"""));
        var login = mvc.perform(post("/api/v1/auth/login").with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"locktester2@exemplo.com","password":"senhaforte123"}"""))
                .andReturn();
        String tokenB = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + tokenB)
                .contentType(MediaType.APPLICATION_JSON).content("{\"published\":true}"));
        mvc.perform(post("/api/v1/public/pages/locktester2/links/" + id + "/unlock")
                        .with(ip("10.77.0.16")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"chaveA1\"}"))
                .andExpect(status().isNotFound());
    }

    /** URL única por link (derivada do código): os testes rodam em ordem qualquer
     *  e uma URL compartilhada vazaria de um teste para a asserção de outro. */
    private String createLockedLink(String title, String code) throws Exception {
        var res = mvc.perform(post("/api/v1/my/links").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"%s","url":"https://exemplo.com.br/%s"}"""
                                .formatted(groupId, title, code)))
                .andExpect(status().isCreated())
                .andReturn();
        String id = mapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"lockCode":"%s","lockHint":"o código está no cupom"}""".formatted(code)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(true))
                .andExpect(jsonPath("$.lockHint").value("o código está no cupom"));
        return id;
    }

    @Test
    void urlProtegidaNaoSaiNoPayloadPublico() throws Exception {
        createLockedLink("Lista VIP", "vip2026");
        var res = mvc.perform(get("/api/v1/public/pages/locktester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].links[?(@.title=='Lista VIP')].locked").value(true))
                .andExpect(jsonPath("$.groups[0].links[?(@.title=='Lista VIP')].lockHint")
                        .value("o código está no cupom"))
                .andReturn();
        assertThat(res.getResponse().getContentAsString()).doesNotContain("exemplo.com.br/vip2026");
    }

    @Test
    void respostaDoPainelNuncaExpoeOHash() throws Exception {
        createLockedLink("Cupom", "cupom10");
        var res = mvc.perform(get("/api/v1/my/groups").header("Authorization", "Bearer " + token))
                .andReturn();
        assertThat(res.getResponse().getContentAsString()).doesNotContain("lockCodeHash");
        assertThat(res.getResponse().getContentAsString()).doesNotContain("lock_code_hash");
    }

    @Test
    void unlockComCodigoCertoDevolveAUrl() throws Exception {
        String id = createLockedLink("Alunos", "turma42");
        mvc.perform(post("/api/v1/public/pages/locktester/links/" + id + "/unlock")
                        .with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"turma42\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.url").value("https://exemplo.com.br/turma42"));
    }

    @Test
    void codigoErradoDa403SemVazarAUrl() throws Exception {
        String id = createLockedLink("Sócios", "socio99");
        var res = mvc.perform(post("/api/v1/public/pages/locktester/links/" + id + "/unlock")
                        .with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"chute\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Código não confere."))
                .andReturn();
        assertThat(res.getResponse().getContentAsString()).doesNotContain("exemplo.com.br/socio99");
    }

    @Test
    void unlockDeLinkSemLockDa404() throws Exception {
        var res = mvc.perform(post("/api/v1/my/links").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Aberto","url":"https://exemplo.com.br/aberto"}"""
                                .formatted(groupId)))
                .andReturn();
        String id = mapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
        mvc.perform(post("/api/v1/public/pages/locktester/links/" + id + "/unlock")
                        .with(ip("10.77.0.11")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"qualquer\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void lockCodeVazioRemoveOLock() throws Exception {
        String id = createLockedLink("Temporário", "abc123");
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"lockCode\":\"\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(false))
                .andExpect(jsonPath("$.lockHint").value(org.hamcrest.Matchers.nullValue()));
        var pub = mvc.perform(get("/api/v1/public/pages/locktester")).andReturn();
        assertThat(pub.getResponse().getContentAsString()).contains("exemplo.com.br/abc123");
    }

    @Test
    void codigoCurtoDemaisDa400() throws Exception {
        String id = createLockedLink("Curto", "curto9");
        mvc.perform(patch("/api/v1/my/links/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"lockCode\":\"ab\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void unlockTemRateLimitProprioPorIp() throws Exception {
        String id = createLockedLink("Limitado", "lim2026");
        // 5/min por IP: as 5 primeiras passam pelo filtro (403 do código errado), a 6ª leva 429.
        for (int i = 0; i < 5; i++) {
            mvc.perform(post("/api/v1/public/pages/locktester/links/" + id + "/unlock")
                            .with(ip("10.77.0.12")).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"code\":\"errado\"}"))
                    .andExpect(status().isForbidden());
        }
        mvc.perform(post("/api/v1/public/pages/locktester/links/" + id + "/unlock")
                        .with(ip("10.77.0.12")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"errado\"}"))
                .andExpect(status().isTooManyRequests());
    }
}
