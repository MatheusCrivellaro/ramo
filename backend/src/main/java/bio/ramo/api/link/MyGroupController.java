package bio.ramo.api.link;

import bio.ramo.api.link.dto.GroupRequests.CreateGroup;
import bio.ramo.api.link.dto.GroupRequests.UpdateGroup;
import bio.ramo.api.link.dto.GroupResponse;
import bio.ramo.api.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/my/groups")
public class MyGroupController {

    private final LinkService linkService;

    public MyGroupController(LinkService linkService) {
        this.linkService = linkService;
    }

    @GetMapping
    public List<GroupResponse> list() {
        return linkService.listGroups(CurrentUser.id());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GroupResponse create(@Valid @RequestBody CreateGroup req) {
        return linkService.createGroup(CurrentUser.id(), req);
    }

    @PatchMapping("/{id}")
    public GroupResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateGroup req) {
        return linkService.updateGroup(CurrentUser.id(), id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        linkService.deleteGroup(CurrentUser.id(), id);
    }
}
