package bio.ramo.api.link;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class LinkServiceReorderTest {

    @Mock PageRepository pages;
    @Mock LinkGroupRepository groups;
    @Mock LinkRepository links;
    @Mock bio.ramo.api.billing.PlanService plans;

    private LinkService service;
    private final UUID userId = UUID.randomUUID();

    @BeforeEach
    void setup() {
        service = new LinkService(pages, groups, links, plans);
    }

    @Test
    void reorderNumbersPositionsPerGroup() {
        Page page = new Page(userId, "cafe", "Café");
        LinkGroup a = new LinkGroup(page, "A", false, 0);
        LinkGroup b = new LinkGroup(page, "B", false, 1);
        Link a1 = new Link(a, "A1", "https://a1", 0);
        Link a2 = new Link(a, "A2", "https://a2", 1);
        Link b1 = new Link(b, "B1", "https://b1", 0);
        Link b2 = new Link(b, "B2", "https://b2", 1);

        when(pages.findByUserId(userId)).thenReturn(Optional.of(page));
        when(links.findByGroup_Page_IdOrderByPositionAsc(page.getId()))
                .thenReturn(List.of(a1, a2, b1, b2));

        service.reorder(userId, List.of(a1.getId(), a2.getId(), b1.getId(), b2.getId()));

        // Posições vivem por grupo (createLink usa countByGroup_Id). Cada grupo numera 0..k-1.
        assertThat(a1.getPosition()).isZero();
        assertThat(a2.getPosition()).isEqualTo(1);
        // Pré-fix (posição global): b1=2, b2=3 → colidiria com um createLink no grupo B.
        assertThat(b1.getPosition()).isZero();
        assertThat(b2.getPosition()).isEqualTo(1);
    }
}
