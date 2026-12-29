package bio.ramo.api.page;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.time.LocalDate;

/** Modo férias: aviso no topo da página pública, sem despublicar. */
@Embeddable
public class PauseInfo {

    @Column(name = "pause_enabled", nullable = false)
    private boolean enabled = false;

    @Column(name = "pause_message", length = 200)
    private String message;

    @Column(name = "pause_until")
    private LocalDate until;

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public LocalDate getUntil() { return until; }
    public void setUntil(LocalDate until) { this.until = until; }
}
