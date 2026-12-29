package bio.ramo.api.account;

import bio.ramo.api.auth.PasswordService;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.common.Slugs;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AccountController {

    private final AccountService account;
    private final PasswordService passwords;
    private final PageRepository pages;

    public AccountController(AccountService account, PasswordService passwords, PageRepository pages) {
        this.account = account;
        this.passwords = passwords;
        this.pages = pages;
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "é obrigatória") @Size(max = 100, message = "é longa demais") String currentPassword,
            @NotBlank(message = "é obrigatória") @Size(min = 8, max = 100, message = "deve ter entre 8 e 100 caracteres")
            String newPassword) {}

    public record DeleteRequest(@NotBlank(message = "é obrigatória") @Size(max = 100, message = "é longa demais") String password) {}

    public record SlugRequest(@NotBlank(message = "é obrigatório") @Size(max = 30, message = "é longo demais") String slug) {}

    @PostMapping("/api/v1/my/account/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@Valid @RequestBody ChangePasswordRequest req) {
        passwords.change(CurrentUser.id(), req.currentPassword(), req.newPassword());
    }

    @PutMapping("/api/v1/my/account/slug")
    public Map<String, String> changeSlug(@Valid @RequestBody SlugRequest req) {
        return Map.of("slug", account.changeSlug(CurrentUser.id(), req.slug()));
    }

    @GetMapping("/api/v1/my/account/export")
    public ResponseEntity<Map<String, Object>> export() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"meus-dados-ramo.json\"")
                .body(account.export(CurrentUser.id()));
    }

    /** POST, e não DELETE: leva a senha no corpo. */
    @PostMapping("/api/v1/my/account/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@Valid @RequestBody DeleteRequest req) {
        account.delete(CurrentUser.id(), req.password());
    }

    /** O endereço está livre? Slugs já são públicos (é a URL da página), então isto não vaza nada. */
    @GetMapping("/api/v1/public/slugs/{slug}")
    public Map<String, Boolean> available(@PathVariable String slug) {
        String s = slug.toLowerCase();
        if (!Slugs.isValid(s)) throw ApiException.badRequest("Use de 3 a 30 letras minúsculas, números ou hífen.");
        return Map.of("available", !Slugs.isReserved(s) && !pages.existsBySlug(s));
    }
}
