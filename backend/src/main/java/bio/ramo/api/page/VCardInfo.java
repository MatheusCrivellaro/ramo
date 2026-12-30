package bio.ramo.api.page;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** vCard contact data used to generate the .vcf file. */
@Embeddable
public class VCardInfo {

    @Column(name = "vcard_enabled", nullable = false)
    private boolean enabled = false;

    @Column(name = "vcard_phone")
    private String phone;

    @Column(name = "vcard_email")
    private String email;

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean v) { this.enabled = v; }
    public String getPhone() { return phone; }
    public void setPhone(String v) { this.phone = v; }
    public String getEmail() { return email; }
    public void setEmail(String v) { this.email = v; }
}
