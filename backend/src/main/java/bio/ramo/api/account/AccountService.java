package bio.ramo.api.account;

import bio.ramo.api.auth.PasswordService;
import bio.ramo.api.billing.BillingService;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.common.Slugs;
import bio.ramo.api.contact.ContactRepository;
import bio.ramo.api.link.LinkService;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.page.PageService;
import bio.ramo.api.upload.UploadService;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Direitos do titular (LGPD) e endereço da página. */
@Service
public class AccountService {

    private final UserRepository users;
    private final PageRepository pages;
    private final PageService pageService;
    private final LinkService linkService;
    private final ContactRepository contacts;
    private final BillingService billing;
    private final PasswordService passwords;
    private final UploadService uploads;

    public AccountService(UserRepository users, PageRepository pages, PageService pageService, LinkService linkService,
                          ContactRepository contacts, BillingService billing, PasswordService passwords,
                          UploadService uploads) {
        this.users = users;
        this.pages = pages;
        this.pageService = pageService;
        this.linkService = linkService;
        this.contacts = contacts;
        this.billing = billing;
        this.passwords = passwords;
        this.uploads = uploads;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> export(UUID userId) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.unauthorized("Sessão inválida."));
        Page page = ownPage(userId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("geradoEm", Instant.now());
        out.put("conta", Map.of("email", user.getEmail(), "nome", user.getDisplayName(), "criadaEm", user.getCreatedAt()));
        out.put("pagina", pageService.getMyPage(userId));
        out.put("links", linkService.listGroups(userId));
        out.put("contatos", contacts.findByPageIdOrderByCreatedAtDesc(page.getId()).stream().map(c -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("nome", c.getName());
            m.put("email", c.getEmail());
            m.put("telefone", c.getPhone());
            m.put("consentimento", c.getConsentText());
            m.put("data", c.getCreatedAt());
            return m;
        }).toList());
        out.put("cobranca", billing.view(userId));
        return out;
    }

    /** Sem @Transactional: primeiro para as cobranças (HTTP), depois apaga. As FKs levam o resto. */
    public void delete(UUID userId, String password) {
        User user = passwords.requirePassword(userId, password);
        billing.stopAllCharges(userId);
        uploads.deleteAll(userId);
        users.delete(user);
    }

    @Transactional
    public String changeSlug(UUID userId, String rawSlug) {
        String slug = rawSlug.trim().toLowerCase();
        if (!Slugs.isValid(slug) || Slugs.isReserved(slug)) {
            throw ApiException.badRequest("Este endereço não está disponível.");
        }
        Page page = ownPage(userId);
        if (slug.equals(page.getSlug())) return slug;
        if (pages.existsBySlug(slug)) throw ApiException.conflict("Este endereço já está em uso.");
        page.setSlug(slug);
        return slug;
    }

    private Page ownPage(UUID userId) {
        return pages.findByUserId(userId).orElseThrow(() -> ApiException.notFound("Página não encontrada."));
    }
}
