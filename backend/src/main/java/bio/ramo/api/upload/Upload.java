package bio.ramo.api.upload;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "upload")
public class Upload {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "file_name", nullable = false)
    private String fileName;

    @Column(name = "size_bytes", nullable = false)
    private int sizeBytes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Upload() {}

    public Upload(UUID userId, String fileName, int sizeBytes) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.fileName = fileName;
        this.sizeBytes = sizeBytes;
        this.createdAt = Instant.now();
    }

    public UUID getUserId() { return userId; }
    public String getFileName() { return fileName; }
    public int getSizeBytes() { return sizeBytes; }
    public Instant getCreatedAt() { return createdAt; }
}
