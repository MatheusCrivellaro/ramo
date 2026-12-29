package bio.ramo.api.page;

import static org.assertj.core.api.Assertions.assertThat;

import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
class ThemeJsonMappingTest {

    @Autowired PageRepository pages;
    @Autowired UserRepository users;
    @Autowired EntityManager em;

    @Test
    @Transactional
    void persistsAndReloadsBackgroundAndCoverAsJson() {
        User u = users.save(new User("jsonmap@teste.com", "x", "JSON Map"));
        Page page = new Page(u.getId(), "jsonmap", "JSON Map");
        Theme theme = page.getTheme();
        theme.setStemStyle("bambu");
        theme.setButtonStyle("vidro");
        theme.setAvatarFrame(true);
        theme.setBackground(new PageBackground(
                "degrade-custom", null, null, List.of("#112233", "#445566"), 180, null, null));
        theme.setCover(new PageCover("imagem", "#e2557b", null, "https://exemplo.com/capa.jpg"));
        pages.save(page);

        UUID id = page.getId();
        em.flush();
        em.clear(); // força releitura do banco => desserializa o JSON

        Page reloaded = pages.findById(id).orElseThrow();
        assertThat(reloaded.getTheme().getStemStyle()).isEqualTo("bambu");
        assertThat(reloaded.getTheme().isAvatarFrame()).isTrue();
        assertThat(reloaded.getTheme().getBackground().cores())
                .containsExactly("#112233", "#445566");
        assertThat(reloaded.getTheme().getBackground().veu()).isNull();
        assertThat(reloaded.getTheme().getCover().imagemUrl())
                .isEqualTo("https://exemplo.com/capa.jpg");
    }

    @org.junit.jupiter.api.Test
    @org.springframework.transaction.annotation.Transactional
    void persistsLinkImageAppearanceAndGroupLayout() {
        bio.ramo.api.user.User u = users.save(
                new bio.ramo.api.user.User("linkfields@teste.com", "x", "LF"));
        Page page = new Page(u.getId(), "linkfields", "LF");
        // em.persist (não pages.save/merge) para manter "page" gerenciado nesta
        // mesma persistence context — necessário porque o id é atribuído em
        // Java (não @GeneratedValue), então save() vira merge() e devolve uma
        // cópia gerenciada distinta, deixando "page" transiente para o cascade
        // check do em.persist(g) logo abaixo (TransientPropertyValueException).
        em.persist(page);
        bio.ramo.api.link.LinkGroup g =
                new bio.ramo.api.link.LinkGroup(page, "Grupo", false, 0);
        g.setLayout("grade-2");
        em.persist(g);
        bio.ramo.api.link.Link link =
                new bio.ramo.api.link.Link(g, "Título", "https://exemplo.com", 0);
        link.setImageUrl("https://exemplo.com/img.png");
        link.setAppearance("post");
        em.persist(link);

        java.util.UUID gid = g.getId();
        java.util.UUID lid = link.getId();
        em.flush();
        em.clear();

        bio.ramo.api.link.LinkGroup rg = em.find(bio.ramo.api.link.LinkGroup.class, gid);
        bio.ramo.api.link.Link rl = em.find(bio.ramo.api.link.Link.class, lid);
        assertThat(rg.getLayout()).isEqualTo("grade-2");
        assertThat(rl.getImageUrl()).isEqualTo("https://exemplo.com/img.png");
        assertThat(rl.getAppearance()).isEqualTo("post");
    }
}
