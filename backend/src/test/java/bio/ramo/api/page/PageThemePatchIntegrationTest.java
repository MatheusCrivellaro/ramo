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

// Auth (register+login) runs once for the whole class in @BeforeAll rather than
// per test method. @TestInstance(PER_CLASS) is what allows @BeforeAll to be a
// non-static instance method with access to the autowired MockMvc/ObjectMapper.
// Both auth requests are pinned to a dedicated remote IP (clientIp()) so this
// class's 2 auth calls land in their own per-IP rate-limit bucket (10 req/min
// on /api/v1/auth/**, see RateLimitService) — fully decoupled from whatever
// bucket state the shared/cached ApplicationContext carries from other
// auth-using test classes (AuthFlowIntegrationTest, LinkSanitizationIntegrationTest,
// ...). Because auth happens exactly once no matter how many @Test methods
// exist, this class stays robust as more tests are added here.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PageThemePatchIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;

    /** Dedicated remote IP => this class gets its own auth rate-limit bucket. */
    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.1"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "themetester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"themetester","displayName":"Tema"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private org.springframework.test.web.servlet.ResultActions patchTheme(String themeJson) throws Exception {
        return mvc.perform(patch("/api/v1/my/page")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"theme\":" + themeJson + "}"));
    }

    @Test
    void rejectsInvalidButtonShape() throws Exception {
        patchTheme("""
                {"buttonShape":"triangulo"}""").andExpect(status().isBadRequest());
    }

    @Test
    void rejectsOversizedBackgroundImageUrl() throws Exception {
        String longUrl = "https://exemplo.com/" + "a".repeat(2100); // válida por esquema, > 2048
        patchTheme("""
                {"background":{"type":"imagem","imagemUrl":"%s"}}""".formatted(longUrl))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidVcardEmail() throws Exception {
        mvc.perform(patch("/api/v1/my/page")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"vcard":{"email":"nao-e-email"}}"""))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidAccentColor2() throws Exception {
        patchTheme("""
                {"accentColor2":"vermelho"}""").andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidStemStyle() throws Exception {
        patchTheme("""
                {"stemStyle":"cipreste"}""").andExpect(status().isBadRequest());
    }

    @Test
    void acceptsNewFontPairValue() throws Exception {
        patchTheme("""
                {"fontPair":"editorial","buttonShape":"pilula"}""").andExpect(status().isOk());
    }

    @Test
    void paginaNovaNasceSemToldo() throws Exception {
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"semtoldo@exemplo.com","password":"senhaforte123","slug":"semtoldo","displayName":"Novo"}"""));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"semtoldo@exemplo.com","password":"senhaforte123"}""")).andReturn();
        String t = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + t))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme.preset").value("vitrine"))
                .andExpect(jsonPath("$.theme.cover").isEmpty());
    }

    @Test
    void bannerCompletoVaiEVolta() throws Exception {
        patchTheme("""
                {"cover":{"type":"estampa","estilo":"confete","cores":["#112233","#ffffff"],"altura":"alta",
                 "forma":"onda","avatar":"abaixo","texto":"  Frete grátis hoje  "}}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme.cover.estilo").value("confete"))
                .andExpect(jsonPath("$.theme.cover.forma").value("onda"))
                .andExpect(jsonPath("$.theme.cover.texto").value("Frete grátis hoje"));
        patchTheme("""
                {"cover":{"type":"toldo","cores":["#112233","#ffffff"]}}""")
                .andExpect(status().isOk()).andExpect(jsonPath("$.theme.cover.type").value("toldo"));
        patchTheme("""
                {"cover":null}""").andExpect(jsonPath("$.theme.cover").isEmpty());
    }

    @Test
    void bannerInvalidoEhRecusado() throws Exception {
        for (String cover : new String[] {
                "{\"type\":\"estampa\",\"estilo\":\"oncinha\"}",
                "{\"type\":\"cor\",\"estilo\":\"confete\"}",
                "{\"type\":\"cor\",\"forma\":\"estrela\"}",
                "{\"type\":\"imagem\",\"veu\":90}",
                "{\"type\":\"cor\",\"texto\":\"" + "a".repeat(61) + "\"}" }) {
            patchTheme("{\"cover\":" + cover + "}").andExpect(status().isBadRequest());
        }
    }

    @Test
    void detalhesSaoTrocadosPorInteiro() throws Exception {
        patchTheme("""
                {"fontPair":"manuscrito","avatarShape":"arco",
                 "details":{"nameSize":"enorme","nameColor":"#112233","align":"esquerda","buttonArrow":false}}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme.fontPair").value("manuscrito"))
                .andExpect(jsonPath("$.theme.details.nameSize").value("enorme"))
                .andExpect(jsonPath("$.theme.details.buttonArrow").value(false));
        patchTheme("""
                {"livingTheme":false}""").andExpect(jsonPath("$.theme.details.align").value("esquerda"));
        patchTheme("""
                {"details":{"spacing":"solto"}}""")
                .andExpect(jsonPath("$.theme.details.spacing").value("solto"))
                .andExpect(jsonPath("$.theme.details.align").isEmpty());
        patchTheme("""
                {"details":{"nameColor":"red;}"}}""").andExpect(status().isBadRequest());
        patchTheme("""
                {"details":null}""").andExpect(jsonPath("$.theme.details").isEmpty());
    }

    @Test
    void persistsAndReturnsFullTheme() throws Exception {
        patchTheme("""
                {"stemStyle":"bambu","buttonStyle":"vidro","avatarFrame":true,
                 "background":{"type":"degrade-custom","cores":["#112233","#445566"],"direcao":180},
                 "cover":{"type":"cor","cor":"#e2557b"}}""")
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme.stemStyle").value("bambu"))
                .andExpect(jsonPath("$.theme.avatarFrame").value(true))
                .andExpect(jsonPath("$.theme.background.cores[0]").value("#112233"))
                .andExpect(jsonPath("$.theme.background.direcao").value(180))
                .andExpect(jsonPath("$.theme.cover.cor").value("#e2557b"));
    }

    @Test
    void clearsBackgroundWithExplicitNull() throws Exception {
        patchTheme("""
                {"background":{"type":"solido","cor":"#112233"}}""").andExpect(status().isOk());
        patchTheme("""
                {"background":null}""").andExpect(status().isOk());
        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.theme.background").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void rejectsEstiloOutsideCatalog() throws Exception {
        patchTheme("""
                {"background":{"type":"degrade","estilo":"nao-existe"}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidDirecao() throws Exception {
        patchTheme("""
                {"background":{"type":"degrade-custom","cores":["#112233","#445566"],"direcao":999}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsCoverWithWrongColorCount() throws Exception {
        patchTheme("""
                {"cover":{"type":"degrade","cores":["#112233"]}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsJavascriptBackgroundImage() throws Exception {
        patchTheme("""
                {"background":{"type":"imagem","imagemUrl":"javascript:alert(1)"}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsVeuOutOfRange() throws Exception {
        patchTheme("""
                {"background":{"type":"imagem","imagemUrl":"https://exemplo.com/f.png","veu":99}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsBackgroundWithEmptyCores() throws Exception {
        patchTheme("""
                {"background":{"type":"degrade-custom","cores":[]}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsCoverWithEmptyCores() throws Exception {
        patchTheme("""
                {"cover":{"type":"degrade","cores":[]}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void clearsFreeScalarsWithEmptyString() throws Exception {
        patchTheme("""
                {"accentColor2":"#112233","cardColor":"#445566","cardTextColor":"#778899",
                 "textColor":"#aabbcc","stemStyle":"bambu"}""")
                .andExpect(status().isOk());
        patchTheme("""
                {"accentColor2":"","cardColor":"","cardTextColor":"","textColor":"","stemStyle":""}""")
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme.accentColor2").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.theme.cardColor").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.theme.cardTextColor").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.theme.textColor").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.theme.stemStyle").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void emptyPrimaryAccentColorStillRejected() throws Exception {
        patchTheme("""
                {"accentColor":""}""").andExpect(status().isBadRequest());
    }

    @Test
    void invalidFreeScalarStillRejected() throws Exception {
        patchTheme("""
                {"cardColor":"vermelho"}""").andExpect(status().isBadRequest());
        patchTheme("""
                {"stemStyle":"cipreste"}""").andExpect(status().isBadRequest());
    }
}
