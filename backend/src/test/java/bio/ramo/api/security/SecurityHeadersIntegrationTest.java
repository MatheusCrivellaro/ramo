package bio.ramo.api.security;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityHeadersIntegrationTest {

    @Autowired MockMvc mvc;

    @Test
    void responseCarriesHardeningHeaders() throws Exception {
        mvc.perform(get("/api/v1/public/pages/inexistente"))
                .andExpect(header().string("Referrer-Policy", "no-referrer"))
                .andExpect(header().string("Permissions-Policy", "camera=(), microphone=(), geolocation=()"));
    }

    @Test
    void authResponseIsNotCached() throws Exception {
        // Guarda de regressão: o Cache-Control no-store (default do Spring Security) deve permanecer.
        mvc.perform(get("/api/v1/me"))
                .andExpect(header().string("Cache-Control", containsString("no-store")));
    }
}
