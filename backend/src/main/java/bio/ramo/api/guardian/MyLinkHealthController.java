package bio.ramo.api.guardian;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.guardian.dto.LinkHealthResponse;
import bio.ramo.api.link.LinkRepository;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.security.CurrentUser;
import java.util.List;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/my/links/health")
public class MyLinkHealthController {

    private final LinkRepository links;
    private final PageRepository pages;

    public MyLinkHealthController(LinkRepository links, PageRepository pages) {
        this.links = links;
        this.pages = pages;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<LinkHealthResponse> health() {
        UUID pageId = pages.findByUserId(CurrentUser.id())
                .orElseThrow(() -> ApiException.notFound("Página não encontrada."))
                .getId();
        return links.findByGroup_Page_IdOrderByPositionAsc(pageId).stream()
                .filter(l -> l.getUrl() != null)
                .map(l -> new LinkHealthResponse(
                        l.getId().toString(),
                        l.getTitle(),
                        l.getUrl(),
                        l.getHealthStatus().name(),
                        l.getLastCheckedAt()))
                .toList();
    }
}
