package bio.ramo.api.contact;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.contact.dto.ContactDtos.PublicContactRequest;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PublicPageService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/pages")
public class PublicContactController {

    private final PublicPageService publicPageService;
    private final ContactService contactService;

    public PublicContactController(PublicPageService publicPageService, ContactService contactService) {
        this.publicPageService = publicPageService;
        this.contactService = contactService;
    }

    // Rate limit próprio: RateLimitService.allowContactSubmit (5/min por IP).
    //
    // Bean Validation roda ANTES do curto-circuito do honeypot — de propósito:
    // um payload malformado leva 400 COM ou SEM honeypot preenchido, então a
    // resposta nunca depende do honeypot (devolver 202 nesses casos criaria
    // exatamente o canal que revelaria o honeypot a um bot sondando o form).
    // O 202 idêntico vale para payloads bem-formados: sucesso, duplicado e bot.
    @PostMapping("/{slug}/contacts")
    public ResponseEntity<Void> submit(@PathVariable String slug,
                                       @Valid @RequestBody PublicContactRequest req) {
        Page page = publicPageService.requirePublishedPage(slug);
        if (!page.isContactCaptureEnabled()) {
            // Indistinguível de slug inexistente: não revela se a página capta contatos.
            throw ApiException.notFound("Página não encontrada.");
        }
        contactService.submit(page, req);
        return ResponseEntity.accepted().build();
    }
}
