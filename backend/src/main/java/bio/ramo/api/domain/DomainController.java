package bio.ramo.api.domain;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.domain.DomainService.DomainView;
import bio.ramo.api.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class DomainController {

    private final DomainService domains;

    public DomainController(DomainService domains) {
        this.domains = domains;
    }

    public record DomainRequest(@NotBlank(message = "é obrigatório") @Size(max = 253, message = "é longo demais") String host) {}

    @GetMapping("/api/v1/my/domain")
    public DomainView get() { return domains.get(CurrentUser.id()); }

    @PutMapping("/api/v1/my/domain")
    public DomainView set(@Valid @RequestBody DomainRequest req) { return domains.set(CurrentUser.id(), req.host()); }

    @PostMapping("/api/v1/my/domain/verify")
    public DomainView verify() { return domains.verify(CurrentUser.id()); }

    @DeleteMapping("/api/v1/my/domain")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove() { domains.remove(CurrentUser.id()); }

    /** A SPA aberta num domínio próprio pergunta qual página mostrar. */
    @GetMapping("/api/v1/public/domains/{host}")
    public Map<String, String> slug(@PathVariable String host) {
        return Map.of("slug", domains.servedBy(host).map(DomainService.Served::slug)
                .orElseThrow(() -> ApiException.notFound("Domínio não encontrado.")));
    }

    /** Caddy (on_demand_tls ask): só emitimos certificado para domínios que reconhecemos. */
    @GetMapping("/api/v1/public/tls-check")
    public ResponseEntity<Void> tlsCheck(@RequestParam String domain) {
        return ResponseEntity.status(domains.servedBy(domain).isPresent() ? 200 : 404).build();
    }
}
