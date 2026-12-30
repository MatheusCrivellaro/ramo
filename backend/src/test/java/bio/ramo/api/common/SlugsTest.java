package bio.ramo.api.common;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SlugsTest {

    @ParameterizedTest
    @ValueSource(strings = {
            // rotas do app que nunca podem virar slug de usuário
            "entrar", "criar", "painel",
            // rotas do site de marketing
            "recursos", "planos", "exemplos", "modelos", "ajuda",
            // já reservados antes — não podem regredir
            "admin", "api", "ramo"
    })
    void reservaSlugsDeRotas(String slug) {
        assertTrue(Slugs.isReserved(slug), slug + " deveria ser reservado");
    }

    @Test
    void naoReservaSlugComum() {
        assertFalse(Slugs.isReserved("padaria-da-ana"));
        assertTrue(Slugs.isReserved("cafejardim"));
    }
}
