package bio.ramo.api.link;

import bio.ramo.api.link.dto.LinkRequests.CreateLink;
import bio.ramo.api.link.dto.LinkRequests.Reorder;
import bio.ramo.api.link.dto.LinkRequests.UpdateLink;
import bio.ramo.api.link.dto.LinkResponse;
import bio.ramo.api.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/my/links")
public class MyLinkController {

    private final LinkService linkService;

    public MyLinkController(LinkService linkService) {
        this.linkService = linkService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public LinkResponse create(@Valid @RequestBody CreateLink req) {
        return linkService.createLink(CurrentUser.id(), req);
    }

    @PatchMapping("/reorder")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reorder(@Valid @RequestBody Reorder req) {
        linkService.reorder(CurrentUser.id(), req.orderedIds());
    }

    @PatchMapping("/{id}")
    public LinkResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateLink req) {
        return linkService.updateLink(CurrentUser.id(), id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        linkService.deleteLink(CurrentUser.id(), id);
    }
}
