package bio.ramo.api.page;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PixBrCodeEndpointIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired PageRepository pages;

    @BeforeEach
    @Transactional
    void seed() {
        if (!pages.existsBySlug("lojapix")) {
            User u1 = users.save(new User("dono@lojapix.com", "x", "Loja Pix"));
            Page comPix = new Page(u1.getId(), "lojapix", "Loja Pix");
            comPix.setPublished(true);
            comPix.getPix().setEnabled(true);
            comPix.getPix().setKeyType("EMAIL");
            comPix.getPix().setKey("oi@lojapix.com");
            comPix.getPix().setMerchantName("Loja Pix LTDA");
            pages.save(comPix);
        }
        if (!pages.existsBySlug("sempix")) {
            User u2 = users.save(new User("dono@sempix.com", "x", "Sem Pix"));
            Page semPix = new Page(u2.getId(), "sempix", "Sem Pix");
            semPix.setPublished(true);
            pages.save(semPix);
        }
    }

    @Test
    void retornaPayloadEQrSvg() throws Exception {
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.payload", Matchers.startsWith("000201")))
                .andExpect(jsonPath("$.payload", Matchers.containsString("br.gov.bcb.pix")))
                .andExpect(jsonPath("$.qrSvg", Matchers.startsWith("<svg")));
    }

    @Test
    void incluiValorNoPayload() throws Exception {
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "12.5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.payload", Matchers.containsString("540512.50")));
    }

    @Test
    void rejeitaValorInvalido() throws Exception {
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Valor inválido."));
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "0"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "-5"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "100000"))
                .andExpect(status().isBadRequest());
        // scale > 2 arredondaria para um BR Code de R$ 0,00.
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "0.001"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void paginaSemPixRetorna404IgualAInexistente() throws Exception {
        var semPix = mvc.perform(get("/api/v1/public/pages/sempix/pix/brcode"))
                .andExpect(status().isNotFound()).andReturn();
        var inexistente = mvc.perform(get("/api/v1/public/pages/nao-existe/pix/brcode"))
                .andExpect(status().isNotFound()).andReturn();
        org.assertj.core.api.Assertions.assertThat(semPix.getResponse().getContentAsString())
                .isEqualTo(inexistente.getResponse().getContentAsString()
                        .replace("/nao-existe/", "/sempix/"));
    }
}
