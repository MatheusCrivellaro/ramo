package bio.ramo.api.contact;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Contato deixado por um visitante (LGPD: consentimento + timestamp; IP nunca armazenado). */
@Entity
@Table(name = "contact")
public class Contact {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "page_id", nullable = false, updatable = false)
    private UUID pageId;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(length = 254)
    private String email;

    @Column(length = 20)
    private String phone;

    /** Texto exato de consentimento mostrado ao visitante, gerado no servidor. */
    @Column(name = "consent_text", nullable = false, length = 200)
    private String consentText;

    /** Momento do consentimento. */
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Contact() {}

    public Contact(UUID pageId, String name, String email, String phone, String consentText) {
        this.id = UUID.randomUUID();
        this.pageId = pageId;
        this.name = name;
        this.email = email;
        this.phone = phone;
        this.consentText = consentText;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getPageId() { return pageId; }
    public String getName() { return name; }
    public String getEmail() { return email; }
    public String getPhone() { return phone; }
    public String getConsentText() { return consentText; }
    public Instant getCreatedAt() { return createdAt; }
}
