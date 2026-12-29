package bio.ramo.api.page;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** "Aberto agora" configuration. Hours live in a separate table. */
@Embeddable
public class OpenNowConfig {

    @Column(name = "opennow_enabled", nullable = false)
    private boolean enabled = false;

    @Column(name = "opennow_timezone", nullable = false)
    private String timezone = "America/Sao_Paulo";

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean v) { this.enabled = v; }
    public String getTimezone() { return timezone; }
    public void setTimezone(String v) { this.timezone = v; }
}
