package bio.ramo.api.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "custom_domain")
public class CustomDomain {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "page_id", nullable = false, unique = true)
    private UUID pageId;

    @Column(nullable = false)
    private String host;

    /** Prova de posse: o dono publica este valor num registro TXT do domínio. */
    @Column(nullable = false, updatable = false)
    private String token;

    @Column(nullable = false)
    private boolean verified = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected CustomDomain() {}

    public CustomDomain(UUID pageId, String host, String token) {
        this.id = UUID.randomUUID();
        this.pageId = pageId;
        this.host = host;
        this.token = token;
        this.createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getPageId() { return pageId; }
    public String getHost() { return host; }
    public String getToken() { return token; }
    public boolean isVerified() { return verified; }
    public void setVerified(boolean v) { this.verified = v; }
    public Instant getCreatedAt() { return createdAt; }
}
