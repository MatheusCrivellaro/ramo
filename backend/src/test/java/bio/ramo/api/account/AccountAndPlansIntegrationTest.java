package bio.ramo.api.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.billing.Plan;
import bio.ramo.api.billing.PlanFixtures;
import bio.ramo.api.contact.Contact;
import bio.ramo.api.contact.ContactRepository;
import bio.ramo.api.domain.HostResolver;
import bio.ramo.api.mail.MailService;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.user.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Conta, limites de plano, imagens, domínio próprio e prévia de compartilhamento, pela API. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AccountAndPlansIntegrationTest {

    private static final AtomicInteger SEQ = new AtomicInteger();

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired PlanFixtures planFixtures;
    @Autowired PageRepository pages;
    @Autowired UserRepository users;
    @Autowired ContactRepository contacts;
    @MockitoBean MailService mail;
    @MockitoBean HostResolver resolver;

    private String ip;
    private String email;
    private String slug;
    private String token;

    @BeforeEach
    void conta() throws Exception {
        int n = SEQ.incrementAndGet();
        ip = "10.88.0." + n; // cada teste com o seu balde de rate limit
        slug = "conta-teste-" + n;
        email = slug + "@exemplo.com";
        send(post("/api/v1/auth/register"), """
                {"email":"%s","password":"senhaforte123","slug":"%s","displayName":"Padaria <Sol>"}""".formatted(email, slug));
        token = login("senhaforte123");
    }

    private org.springframework.test.web.servlet.ResultActions send(MockHttpServletRequestBuilder b, String json) throws Exception {
        b.with(r -> { r.setRemoteAddr(ip); return r; });
        if (token != null) b.header("Authorization", "Bearer " + token);
        if (json != null) b.contentType(MediaType.APPLICATION_JSON).content(json);
        return mvc.perform(b);
    }

    private String login(String password) throws Exception {
        token = null;
        var res = send(post("/api/v1/auth/login"), """
                {"email":"%s","password":"%s"}""".formatted(email, password)).andReturn().getResponse();
        return res.getStatus() == 200 ? mapper.readTree(res.getContentAsString()).get("accessToken").asText() : null;
    }

    private void publish() throws Exception {
        send(patch("/api/v1/my/page"), "{\"published\":true}").andExpect(status().isOk());
    }

    @Test
    void cobrancaExigeLogin() throws Exception {
        token = null;
        send(get("/api/v1/my/billing"), null).andExpect(status().isUnauthorized());
        send(post("/api/v1/my/billing/checkout"), "{}").andExpect(status().isUnauthorized());
    }

    @Test
    void compraPelaApiLigaOPlano() throws Exception {
        var res = send(post("/api/v1/my/billing/checkout"), """
                {"plan":"PRO","cycle":"ANUAL","payerEmail":"%s"}""".formatted(email)).andExpect(status().isOk()).andReturn();
        String url = mapper.readTree(res.getResponse().getContentAsString()).get("url").asText();
        String id = url.substring(url.indexOf('=') + 1);
        send(post("/api/v1/public/webhooks/simulado/" + id), null).andExpect(status().isNoContent());
        send(get("/api/v1/my/billing"), null).andExpect(jsonPath("$.plan").value("PRO"))
                .andExpect(jsonPath("$.subscription.refundable").value(true));
        send(get("/api/v1/my"), null);
        send(post("/api/v1/my/billing/checkout"), """
                {"plan":"PRO","cycle":"ANUAL","payerEmail":"nao-e-email"}""").andExpect(status().isBadRequest());
    }

    @Test
    void webhookSemAssinaturaValidaE401() throws Exception {
        token = null;
        send(post("/api/v1/public/webhooks/mercadopago?data.id=1&type=payment"), "{}").andExpect(status().isUnauthorized());
    }

    @Test
    void esqueciASenha() throws Exception {
        reset(mail);
        String old = token;
        token = null;
        send(post("/api/v1/auth/forgot"), "{\"email\":\"ninguem@exemplo.com\"}").andExpect(status().isAccepted());
        verifyNoInteractions(mail);
        send(post("/api/v1/auth/forgot"), "{\"email\":\"%s\"}".formatted(email)).andExpect(status().isAccepted());
        ArgumentCaptor<MailService.Message> sent = ArgumentCaptor.forClass(MailService.Message.class);
        verify(mail, atLeastOnce()).send(sent.capture());
        String raw = sent.getValue().buttonPath().replace("/redefinir#", "");

        String body = "{\"token\":\"%s\",\"password\":\"novasenha456\"}".formatted(raw);
        send(post("/api/v1/auth/reset"), body).andExpect(status().isNoContent());
        send(post("/api/v1/auth/reset"), body).andExpect(status().isBadRequest());
        assertThat(login("senhaforte123")).isNull();
        assertThat(login("novasenha456")).isNotNull();
        assertThat(old).isNotNull();
    }

    @Test
    void trocarASenhaDerrubaLinksDeRecuperacaoPendentes() throws Exception {
        reset(mail);
        send(post("/api/v1/auth/forgot"), "{\"email\":\"%s\"}".formatted(email)).andExpect(status().isAccepted());
        ArgumentCaptor<MailService.Message> sent = ArgumentCaptor.forClass(MailService.Message.class);
        verify(mail, atLeastOnce()).send(sent.capture());
        String raw = sent.getValue().buttonPath().replace("/redefinir#", "");
        send(post("/api/v1/my/account/password"), "{\"currentPassword\":\"senhaforte123\",\"newPassword\":\"novasenha456\"}")
                .andExpect(status().isNoContent());
        send(post("/api/v1/auth/reset"), "{\"token\":\"%s\",\"password\":\"invasor789\"}".formatted(raw))
                .andExpect(status().isBadRequest());
    }

    @Test
    void trocarSenhaPedeAAtual() throws Exception {
        send(post("/api/v1/my/account/password"), "{\"currentPassword\":\"errada\",\"newPassword\":\"novasenha456\"}")
                .andExpect(status().isBadRequest());
        send(post("/api/v1/my/account/password"), "{\"currentPassword\":\"senhaforte123\",\"newPassword\":\"novasenha456\"}")
                .andExpect(status().isNoContent());
    }

    @Test
    void trocarEnderecoEDisponibilidade() throws Exception {
        String novo = "novo-" + slug;
        send(get("/api/v1/public/slugs/" + novo), null).andExpect(jsonPath("$.available").value(true));
        send(get("/api/v1/public/slugs/painel"), null).andExpect(jsonPath("$.available").value(false));
        send(put("/api/v1/my/account/slug"), "{\"slug\":\"painel\"}").andExpect(status().isBadRequest());
        send(put("/api/v1/my/account/slug"), "{\"slug\":\"%s\"}".formatted(novo)).andExpect(status().isOk());
        send(get("/api/v1/public/slugs/" + novo), null).andExpect(jsonPath("$.available").value(false));
        send(get("/api/v1/public/slugs/" + slug), null).andExpect(jsonPath("$.available").value(true));
    }

    @Test
    void exportarEExcluirConta() throws Exception {
        send(get("/api/v1/my/account/export"), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.conta.email").value(email)).andExpect(jsonPath("$.pagina.slug").value(slug));
        send(post("/api/v1/my/account/delete"), "{\"password\":\"errada\"}").andExpect(status().isBadRequest());
        send(post("/api/v1/my/account/delete"), "{\"password\":\"senhaforte123\"}").andExpect(status().isNoContent());
        assertThat(users.findByEmailIgnoreCase(email)).isEmpty();
        assertThat(pages.findBySlug(slug)).isEmpty();
    }

    @Test
    void visualProSoSaiNaPaginaPublicaComPlano() throws Exception {
        send(patch("/api/v1/my/page"), """
                {"published":true,"seoTitle":"Meu título","theme":{"buttonStyle":"vidro","cover":{"type":"toldo","cores":["#112233","#FFFFFF"]}}}""")
                .andExpect(status().isOk()).andExpect(jsonPath("$.theme.buttonStyle").value("vidro"));
        send(get("/api/v1/public/pages/" + slug), null)
                .andExpect(jsonPath("$.theme.buttonStyle").value("cartao"))
                .andExpect(jsonPath("$.theme.cover.type").value("toldo"))
                .andExpect(jsonPath("$.seoTitle").doesNotExist())
                .andExpect(jsonPath("$.branding").value(true));
        planFixtures.grant(email, Plan.PRO);
        send(get("/api/v1/public/pages/" + slug), null)
                .andExpect(jsonPath("$.theme.buttonStyle").value("vidro"))
                .andExpect(jsonPath("$.seoTitle").value("Meu título"))
                .andExpect(jsonPath("$.branding").value(false));
    }

    @Test
    void limiteDeProdutosDizQualPlanoResolve() throws Exception {
        var g = send(post("/api/v1/my/groups"), "{}").andReturn().getResponse().getContentAsString();
        String group = mapper.readTree(g).get("id").asText();
        String body = "{\"groupId\":\"%s\",\"title\":\"Pão\",\"kind\":\"produto\",\"priceCents\":100}".formatted(group);
        for (int i = 0; i < 3; i++) send(post("/api/v1/my/links"), body).andExpect(status().is2xxSuccessful());
        send(post("/api/v1/my/links"), body).andExpect(status().isPaymentRequired())
                .andExpect(jsonPath("$.plano").value("PRO"));
        planFixtures.grant(email, Plan.PRO);
        send(post("/api/v1/my/links"), body).andExpect(status().is2xxSuccessful());
    }

    @Test
    void contatosAlemDoLimiteFicamMascaradosMasGuardados() throws Exception {
        var pageId = pages.findBySlug(slug).orElseThrow().getId();
        for (int i = 0; i < 12; i++) contacts.save(new Contact(pageId, "Cliente " + i, "c" + i + "@x.com", null, "ok"));
        String free = send(get("/api/v1/my/contacts"), null).andReturn().getResponse().getContentAsString();
        var list = mapper.readTree(free);
        assertThat(list).hasSize(12);
        assertThat(list.findValuesAsText("locked").stream().filter("true"::equals)).hasSize(2);
        assertThat(list.get(0).get("email").isNull()).isTrue();
        planFixtures.grant(email, Plan.PRO);
        String paid = send(get("/api/v1/my/contacts"), null).andReturn().getResponse().getContentAsString();
        assertThat(mapper.readTree(paid).findValuesAsText("locked")).containsOnly("false");
    }

    @Test
    void origemDasVisitasSoNoPlanoPago() throws Exception {
        publish();
        send(post("/api/v1/public/pages/" + slug + "/views?origem=instagram"), null).andExpect(status().isAccepted());
        send(get("/api/v1/my/analytics?from=2020-01-01"), null).andExpect(jsonPath("$.maxDays").value(7))
                .andExpect(jsonPath("$.sources").isEmpty()).andExpect(jsonPath("$.views[0].count").value(1));
        planFixtures.grant(email, Plan.PRO);
        send(get("/api/v1/my/analytics"), null).andExpect(jsonPath("$.sources[0].source").value("instagram"));
    }

    @Test
    void imagemEnviadaERegravadaEmJpeg() throws Exception {
        var img = new BufferedImage(3000, 1500, BufferedImage.TYPE_INT_ARGB);
        var out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        var res = mvc.perform(multipart("/api/v1/my/uploads").file(new MockMultipartFile("file", "a.png", "image/png", out.toByteArray()))
                .header("Authorization", "Bearer " + token)).andExpect(status().isCreated()).andReturn();
        String url = mapper.readTree(res.getResponse().getContentAsString()).get("url").asText();
        byte[] jpeg = send(get(url.substring(url.indexOf("/arquivos/"))), null)
                .andExpect(status().isOk()).andExpect(content().contentType("image/jpeg")).andReturn().getResponse().getContentAsByteArray();
        BufferedImage saved = ImageIO.read(new ByteArrayInputStream(jpeg));
        assertThat(saved.getWidth()).isEqualTo(1600);

        mvc.perform(multipart("/api/v1/my/uploads").file(new MockMultipartFile("file", "a.png", "image/png", "<svg onload=x>".getBytes()))
                .header("Authorization", "Bearer " + token)).andExpect(status().isBadRequest());
        send(get("/arquivos/application.properties"), null).andExpect(status().isNotFound());
    }

    @Test
    void dominioProprioSoResolveVerificadoEComPlano() throws Exception {
        publish();
        String host = "links." + slug + ".com.br";
        send(put("/api/v1/my/domain"), "{\"host\":\"%s\"}".formatted(host)).andExpect(status().isPaymentRequired())
                .andExpect(jsonPath("$.plano").value("NEGOCIOS"));
        planFixtures.grant(email, Plan.NEGOCIOS);
        send(put("/api/v1/my/domain"), "{\"host\":\"https://%s/abc\"}".formatted(host.toUpperCase())).andExpect(status().isOk())
                .andExpect(jsonPath("$.host").value(host)).andExpect(jsonPath("$.verified").value(false));
        send(get("/api/v1/public/tls-check?domain=" + host), null).andExpect(status().isNotFound());

        when(resolver.resolve(anyString())).thenReturn(Set.of("203.0.113.9"));
        when(resolver.resolve(host)).thenReturn(Set.of("198.51.100.1"));
        send(post("/api/v1/my/domain/verify"), null).andExpect(status().isBadRequest());
        when(resolver.resolve(any())).thenReturn(Set.of("203.0.113.9"));
        // Apontar não prova posse: sem o TXT do pedido, ninguém toma o domínio alheio.
        send(post("/api/v1/my/domain/verify"), null).andExpect(status().isBadRequest());
        String view = send(get("/api/v1/my/domain"), null).andExpect(jsonPath("$.txtName").value("_ramo." + host))
                .andReturn().getResponse().getContentAsString();
        when(resolver.txt("_ramo." + host)).thenReturn(Set.of("outro", mapper.readTree(view).get("txtValue").asText()));
        send(post("/api/v1/my/domain/verify"), null).andExpect(status().isOk()).andExpect(jsonPath("$.verified").value(true));
        send(get("/api/v1/public/tls-check?domain=" + host), null).andExpect(status().isOk());
        send(get("/api/v1/public/domains/" + host), null).andExpect(jsonPath("$.slug").value(slug));
        // O host do endereço vem do cadastro, nunca do texto da requisição.
        String html = mvc.perform(get("/api/v1/public/share").param("host", host + "/@golpe.com")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(html).contains("https://" + host + "\"").doesNotContain("golpe.com");
    }

    @Test
    void previaParaRobosEscapaHtmlEEsconderNaoPublicada() throws Exception {
        send(get("/api/v1/public/share/" + slug), null).andExpect(status().isNotFound());
        publish();
        String html = send(get("/api/v1/public/share/" + slug), null).andExpect(status().isOk()).andReturn()
                .getResponse().getContentAsString();
        assertThat(html).contains("og:image").contains("Padaria &lt;Sol&gt;").doesNotContain("<Sol>");
        byte[] png = send(get("/api/v1/public/share/" + slug + "/imagem.png"), null).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        java.nio.file.Files.write(java.nio.file.Path.of("target/share.png"), png);
        assertThat(ImageIO.read(new ByteArrayInputStream(png)).getWidth()).isEqualTo(1200);
    }
}
