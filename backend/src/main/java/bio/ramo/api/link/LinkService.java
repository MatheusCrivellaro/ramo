package bio.ramo.api.link;

import bio.ramo.api.billing.Plan;
import bio.ramo.api.billing.PlanService;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.common.Urls;
import bio.ramo.api.link.dto.GroupRequests.CreateGroup;
import bio.ramo.api.link.dto.GroupRequests.UpdateGroup;
import bio.ramo.api.link.dto.GroupResponse;
import bio.ramo.api.link.dto.LinkRequests.CreateLink;
import bio.ramo.api.link.dto.LinkRequests.UpdateLink;
import bio.ramo.api.link.dto.LinkResponse;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LinkService {

    private final PageRepository pages;
    private final LinkGroupRepository groups;
    private final LinkRepository links;

    private final PlanService plans;

    public LinkService(PageRepository pages, LinkGroupRepository groups, LinkRepository links, PlanService plans) {
        this.plans = plans;
        this.pages = pages;
        this.groups = groups;
        this.links = links;
    }

    @Transactional(readOnly = true)
    public List<GroupResponse> listGroups(UUID userId) {
        UUID pageId = pageId(userId);
        return groups.findByPage_IdOrderByPositionAsc(pageId).stream()
                .map(this::toGroupResponse)
                .toList();
    }

    @Transactional
    public GroupResponse createGroup(UUID userId, CreateGroup req) {
        Page page = requireOwnPage(userId);
        int position = (int) groups.countByPage_Id(page.getId());
        LinkGroup group = new LinkGroup(page, blankToNull(req.title()),
                Boolean.TRUE.equals(req.collapsible()), position);
        if (req.layout() != null) group.setLayout(req.layout());
        groups.save(group);
        return toGroupResponse(group);
    }

    @Transactional
    public GroupResponse updateGroup(UUID userId, UUID groupId, UpdateGroup req) {
        LinkGroup group = requireOwnGroup(userId, groupId);
        if (req.title() != null) group.setTitle(blankToNull(req.title()));
        if (req.collapsible() != null) group.setCollapsible(req.collapsible());
        if (req.layout() != null) group.setLayout(blankToNull(req.layout()));
        return toGroupResponse(group);
    }

    @Transactional
    public void deleteGroup(UUID userId, UUID groupId) {
        LinkGroup group = requireOwnGroup(userId, groupId);
        groups.delete(group);
    }

    @Transactional
    public LinkResponse createLink(UUID userId, CreateLink req) {
        LinkGroup group = requireOwnGroup(userId, req.groupId());
        String kind = (req.kind() == null || req.kind().isBlank()) ? "link" : req.kind();
        if (kind.equals("texto")) {
            if (req.body() == null || req.body().isBlank()) {
                throw ApiException.badRequest("O texto do bloco é obrigatório.");
            }
        } else if (kind.equals("produto")) {
            if (req.priceCents() == null) {
                throw ApiException.badRequest("O preço do produto é obrigatório.");
            }
            requireRoomForProduct(userId, group.getPage().getId());
        } else {
            if (req.url() == null || req.url().isBlank()) {
                throw ApiException.badRequest("A URL é obrigatória.");
            }
            validateUrl(req.url());
        }
        validateSchedule(req.publishAt(), req.expireAt());
        int position = (int) links.countByGroup_Id(group.getId());
        Link link = new Link(group, req.title().trim(), kind.equals("link") ? req.url().trim() : null, position);
        link.setKind(kind);
        if (kind.equals("texto") && req.body() != null) link.setBody(req.body().trim());
        if (kind.equals("produto")) link.setPriceCents(req.priceCents());
        link.setEmoji(blankToNull(req.emoji()));
        link.setHighlighted(Boolean.TRUE.equals(req.highlighted()));
        link.setHighlightOnlyWhenOpen(Boolean.TRUE.equals(req.highlightOnlyWhenOpen()));
        link.setBadge(blankToNull(req.badge()));
        link.setPublishAt(req.publishAt());
        link.setExpireAt(req.expireAt());
        if (req.imageUrl() != null && !req.imageUrl().isBlank()) {
            validateUrl(req.imageUrl());
            link.setImageUrl(req.imageUrl().trim());
        }
        if (req.appearance() != null) link.setAppearance(req.appearance());
        if (kind.equals("link")) {
            link.setEmbedEnabled(Boolean.TRUE.equals(req.embedEnabled()));
        }
        links.save(link);
        return toLinkResponse(link);
    }

    @Transactional
    public LinkResponse updateLink(UUID userId, UUID linkId, UpdateLink req) {
        UUID pageId = pageId(userId);
        Link link = links.findByIdAndGroup_Page_Id(linkId, pageId)
                .orElseThrow(() -> ApiException.notFound("Link não encontrado."));

        if (req.groupId() != null && !req.groupId().equals(link.getGroup().getId())) {
            LinkGroup target = requireOwnGroup(userId, req.groupId());
            link.setGroup(target);
            link.setPosition((int) links.countByGroup_Id(target.getId()));
        }
        if (req.title() != null && !req.title().isBlank()) link.setTitle(req.title().trim());
        if (req.url() != null && link.getKind().equals("link")) {
            validateUrl(req.url());
            link.setUrl(req.url().trim());
            // URL changed → reset health until the Guardian re-checks.
            link.setHealthStatus(HealthStatus.UNCHECKED);
            link.setLastCheckedAt(null);
        }
        if (req.body() != null && link.getKind().equals("texto")) {
            if (req.body().isBlank()) {
                throw ApiException.badRequest("O texto do bloco é obrigatório.");
            }
            link.setBody(req.body().trim());
        }
        if (req.priceCents() != null && link.getKind().equals("produto")) {
            link.setPriceCents(req.priceCents());
        }
        if (req.emoji() != null) link.setEmoji(blankToNull(req.emoji()));
        if (req.highlighted() != null) link.setHighlighted(req.highlighted());
        if (req.highlightOnlyWhenOpen() != null) link.setHighlightOnlyWhenOpen(req.highlightOnlyWhenOpen());
        if (req.badge() != null) link.setBadge(blankToNull(req.badge()));
        if (req.enabled() != null) link.setEnabled(req.enabled());
        if (req.imageUrl() != null) {
            if (req.imageUrl().isBlank()) {
                link.setImageUrl(null);
            } else {
                validateUrl(req.imageUrl());
                link.setImageUrl(req.imageUrl().trim());
            }
        }
        if (req.appearance() != null) link.setAppearance(blankToNull(req.appearance()));
        if (req.embedEnabled() != null && link.getKind().equals("link")) {
            link.setEmbedEnabled(req.embedEnabled());
        }

        // Senha no link é fricção intencional, não segurança. Trocar ou tirar a senha de um link já
        // protegido segue livre em qualquer plano: voltar ao Grátis nunca expõe o que estava fechado.
        if (req.lockCode() != null && link.getKind().equals("link")) {
            if (req.lockCode().isBlank()) {
                link.setLockCodeHash(null);
                link.setLockHint(null);
            } else {
                if (!link.isLocked()) {
                    plans.requirePaid(userId, "Link com senha faz parte do plano Pro.");
                }
                String code = req.lockCode().trim();
                if (code.length() < 3) {
                    throw ApiException.badRequest("O código deve ter entre 3 e 32 caracteres.");
                }
                link.setLockCodeHash(LockCodes.hash(pageId, code));
            }
        }
        if (req.lockHint() != null && link.getKind().equals("link") && link.isLocked()) {
            link.setLockHint(blankToNull(req.lockHint()));
        }

        Instant publishAt = req.publishAt() != null ? req.publishAt() : link.getPublishAt();
        Instant expireAt = req.expireAt() != null ? req.expireAt() : link.getExpireAt();
        validateSchedule(publishAt, expireAt);
        if (req.publishAt() != null) link.setPublishAt(req.publishAt());
        if (req.expireAt() != null) link.setExpireAt(req.expireAt());

        return toLinkResponse(link);
    }

    @Transactional
    public void deleteLink(UUID userId, UUID linkId) {
        UUID pageId = pageId(userId);
        Link link = links.findByIdAndGroup_Page_Id(linkId, pageId)
                .orElseThrow(() -> ApiException.notFound("Link não encontrado."));
        links.delete(link);
    }

    @Transactional
    public void reorder(UUID userId, List<UUID> orderedIds) {
        UUID pageId = pageId(userId);
        List<Link> pageLinks = links.findByGroup_Page_IdOrderByPositionAsc(pageId);
        var byId = pageLinks.stream().collect(
                java.util.stream.Collectors.toMap(Link::getId, l -> l));
        // Positions live per group (createLink/move use countByGroup_Id). Number the
        // received order within each group so the two position spaces stay aligned;
        // a global 0..N-1 numbering would collide with the next createLink.
        var nextPos = new java.util.HashMap<UUID, Integer>();
        for (UUID id : orderedIds) {
            Link link = byId.get(id);
            if (link == null) {
                throw ApiException.badRequest("Link inválido na reordenação.");
            }
            UUID groupId = link.getGroup().getId();
            int pos = nextPos.getOrDefault(groupId, 0);
            link.setPosition(pos);
            nextPos.put(groupId, pos + 1);
        }
    }

    // ---- helpers ----

    /** O limite vale para criar; produtos que já existem continuam no ar em qualquer plano. */
    private void requireRoomForProduct(UUID userId, UUID pageId) {
        Plan plan = plans.planOf(userId);
        if (links.countByPageAndKind(pageId, "produto") < plan.maxProducts()) return;
        String next = plan == Plan.GRATIS ? "PRO" : "NEGOCIOS";
        throw ApiException.planRequired(next, plan == Plan.GRATIS
                ? "O plano Grátis tem até 3 produtos no catálogo. No Pro cabem 50."
                : "O plano Pro tem até 50 produtos no catálogo. No Negócios não há limite.");
    }

    private void validateUrl(String url) {
        if (!Urls.isSafeHttpUrl(url)) {
            throw ApiException.badRequest("A URL deve começar com http:// ou https://.");
        }
    }

    private void validateSchedule(Instant publishAt, Instant expireAt) {
        if (publishAt != null && expireAt != null && !expireAt.isAfter(publishAt)) {
            throw ApiException.badRequest("A data de expiração deve ser depois da data de publicação.");
        }
    }

    private UUID pageId(UUID userId) {
        return requireOwnPage(userId).getId();
    }

    private Page requireOwnPage(UUID userId) {
        return pages.findByUserId(userId)
                .orElseThrow(() -> ApiException.notFound("Página não encontrada."));
    }

    private LinkGroup requireOwnGroup(UUID userId, UUID groupId) {
        UUID pageId = pageId(userId);
        return groups.findByIdAndPage_Id(groupId, pageId)
                .orElseThrow(() -> ApiException.notFound("Grupo não encontrado."));
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }

    private GroupResponse toGroupResponse(LinkGroup g) {
        List<LinkResponse> linkDtos = g.getLinks().stream()
                .sorted((a, b) -> Integer.compare(a.getPosition(), b.getPosition()))
                .map(this::toLinkResponse)
                .toList();
        return new GroupResponse(g.getId().toString(), g.getTitle(), g.isCollapsible(),
                g.getLayout(), g.getPosition(), linkDtos);
    }

    private LinkResponse toLinkResponse(Link l) {
        return new LinkResponse(
                l.getId().toString(),
                l.getGroup().getId().toString(),
                l.getTitle(),
                l.getUrl(),
                l.getEmoji(),
                l.isHighlighted(),
                l.isHighlightOnlyWhenOpen(),
                l.getBadge(),
                l.getPublishAt(),
                l.getExpireAt(),
                l.getPosition(),
                l.getHealthStatus().name(),
                l.getLastCheckedAt(),
                l.getImageUrl(),
                l.getAppearance(),
                l.isEnabled(),
                l.getKind(),
                l.getBody(),
                l.getPriceCents(),
                l.isEmbedEnabled(),
                l.isLocked(),
                l.getLockHint());
    }
}
