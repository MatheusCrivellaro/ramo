package bio.ramo.api.page;

import bio.ramo.api.page.dto.MyPageResponse;
import bio.ramo.api.page.dto.UpdateHoursRequest;
import bio.ramo.api.page.dto.UpdatePageRequest;
import bio.ramo.api.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/my/page")
public class MyPageController {

    private final PageService pageService;

    public MyPageController(PageService pageService) {
        this.pageService = pageService;
    }

    @GetMapping
    public MyPageResponse get() {
        return pageService.getMyPage(CurrentUser.id());
    }

    @PatchMapping
    public MyPageResponse update(@Valid @RequestBody UpdatePageRequest req) {
        return pageService.updateMyPage(CurrentUser.id(), req);
    }

    @PutMapping("/hours")
    public MyPageResponse updateHours(@Valid @RequestBody UpdateHoursRequest req) {
        return pageService.updateHours(CurrentUser.id(), req);
    }
}
