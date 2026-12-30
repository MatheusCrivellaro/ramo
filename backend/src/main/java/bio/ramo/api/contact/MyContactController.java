package bio.ramo.api.contact;

import bio.ramo.api.contact.dto.ContactDtos.ContactResponse;
import bio.ramo.api.security.CurrentUser;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/my/contacts")
public class MyContactController {

    private final ContactService contactService;

    public MyContactController(ContactService contactService) {
        this.contactService = contactService;
    }

    @GetMapping
    public List<ContactResponse> list() {
        return contactService.list(CurrentUser.id());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        contactService.delete(CurrentUser.id(), id);
    }

    /** CSV UTF-8 com BOM e ';' — abre no Excel BR com acentos corretos. */
    @GetMapping("/export")
    public ResponseEntity<byte[]> export() {
        byte[] csv = contactService.exportCsv(CurrentUser.id());
        return ResponseEntity.ok()
                .contentType(MediaType.valueOf("text/csv; charset=utf-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"contatos.csv\"")
                .body(csv);
    }
}
