package bio.ramo.api.guardian;

import static org.assertj.core.api.Assertions.assertThat;

import bio.ramo.api.link.HealthStatus;
import bio.ramo.api.link.Link;
import bio.ramo.api.link.LinkGroup;
import bio.ramo.api.link.LinkGroupRepository;
import bio.ramo.api.link.LinkRepository;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;

/**
 * Exercita o caminho real do Guardião: {@link LinkGuardianService#checkAll()}
 * agendado, e não {@code updateStatus} chamado diretamente pelo bean autowired
 * (isso passaria pelo proxy do Spring, abriria transação e mascararia o bug de
 * auto-invocação).
 *
 * <p>Contexto isolado: liga o Guardião (desligado por padrão no perfil de
 * teste) e aponta para um H2 em memória próprio, para não iterar sobre links
 * de outras classes de teste — o que faria chamadas HTTP reais para domínios
 * usados em outros fixtures.
 */
@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "app.guardian.enabled=true",
        "spring.datasource.url=jdbc:h2:mem:ramo-test-guardian;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE"
})
class LinkGuardianCheckAllIntegrationTest {

    @Autowired LinkGuardianService guardian;
    @Autowired UserRepository users;
    @Autowired PageRepository pages;
    @Autowired LinkGroupRepository groups;
    @Autowired LinkRepository links;

    private UUID linkId;

    @BeforeEach
    void seed() {
        User user = users.save(new User("dono@guardiao.com", "x", "Dono Guardião"));

        Page published = new Page(user.getId(), "guardiaocheck", "Guardião Check");
        published.setPublished(true);
        pages.save(published);

        LinkGroup group = groups.save(new LinkGroup(published, null, false, 0));

        // Loopback: o SsrfGuard reprova de forma determinística, sem tocar a rede.
        Link broken = new Link(group, "Loopback", "http://127.0.0.1:1/x", 0);
        links.save(broken);
        linkId = broken.getId();
    }

    @Test
    void checkAllPersistsHealthStatusThroughTheScheduledPath() {
        assertThat(links.findById(linkId).orElseThrow().getHealthStatus())
                .isEqualTo(HealthStatus.UNCHECKED);

        guardian.checkAll();

        // Releitura "fresca": nova chamada ao repositório proxied abre uma nova
        // transação/EntityManager, então não reaproveita cache de 1º nível de
        // nenhum estado anterior — se o bug de auto-invocação estiver presente,
        // o status abaixo continuará UNCHECKED.
        Link reread = links.findById(linkId).orElseThrow();
        assertThat(reread.getHealthStatus()).isEqualTo(HealthStatus.BROKEN);
        assertThat(reread.getLastCheckedAt()).isNotNull();
    }
}
