package bio.ramo.api.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import bio.ramo.api.link.Link;
import bio.ramo.api.link.LinkGroup;
import bio.ramo.api.link.LinkGroupRepository;
import bio.ramo.api.link.LinkRepository;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class AnalyticsCascadeTest {

    @Autowired UserRepository users;
    @Autowired PageRepository pages;
    @Autowired LinkGroupRepository groups;
    @Autowired LinkRepository links;
    @Autowired ClickEventRepository clickEvents;
    @Autowired AnalyticsService analyticsService;

    @Test
    void deletingLinkCascadesItsClickEvents() {
        User user = users.save(new User("cascade@exemplo.com", "hash", "Cascade"));
        Page page = pages.save(new Page(user.getId(), "cascade", "Cascade"));
        LinkGroup group = groups.save(new LinkGroup(page, "G", false, 0));
        Link link = links.save(new Link(group, "L", "https://exemplo.com", 0));

        analyticsService.recordClick(page.getId(), link.getId(), "203.0.113.7", "UA");
        long afterRecord = clickEvents.count();

        links.deleteById(link.getId());
        long afterDelete = clickEvents.count();

        // Com ON DELETE CASCADE, apagar o link apaga o click_event dele (sem órfão).
        assertThat(afterRecord - afterDelete).isEqualTo(1L);
    }
}
