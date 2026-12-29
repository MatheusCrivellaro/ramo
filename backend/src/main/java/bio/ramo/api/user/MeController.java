package bio.ramo.api.user;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.security.CurrentUser;
import bio.ramo.api.user.dto.MeResponse;
import bio.ramo.api.user.dto.UpdateMeRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/me")
public class MeController {

    private final UserRepository users;
    private final PageRepository pages;

    private final bio.ramo.api.billing.PlanService plans;

    public MeController(UserRepository users, PageRepository pages, bio.ramo.api.billing.PlanService plans) {
        this.plans = plans;
        this.users = users;
        this.pages = pages;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public MeResponse me() {
        return toResponse(currentUser());
    }

    @PatchMapping
    @Transactional
    public MeResponse update(@Valid @RequestBody UpdateMeRequest req) {
        User user = currentUser();
        if (req.displayName() != null && !req.displayName().isBlank()) {
            user.setDisplayName(req.displayName().trim());
        }
        if (req.weeklyReport() != null) user.setWeeklyReport(req.weeklyReport());
        return toResponse(user);
    }

    private User currentUser() {
        UUID id = CurrentUser.id();
        return users.findById(id)
                .orElseThrow(() -> ApiException.unauthorized("Sessão inválida."));
    }

    private MeResponse toResponse(User user) {
        String slug = pages.findByUserId(user.getId()).map(Page::getSlug).orElse(null);
        return new MeResponse(user.getId().toString(), user.getEmail(), user.getDisplayName(), slug,
                plans.planOf(user.getId()), user.isWeeklyReport());
    }
}
