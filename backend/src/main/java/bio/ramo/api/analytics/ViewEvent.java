package bio.ramo.api.analytics;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDate;
import java.util.UUID;

/**
 * A deduplicated page view. Uniqueness on (page, day, visitorHash) means a
 * repeat visit the same day is ignored. No IP is ever stored.
 */
@Entity
@Table(name = "view_event", uniqueConstraints =
        @UniqueConstraint(name = "uq_view_dedup", columnNames = {"page_id", "event_day", "visitor_hash"}))
public class ViewEvent {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "page_id", nullable = false)
    private UUID pageId;

    @Column(name = "event_day", nullable = false)
    private LocalDate day;

    @Column(name = "visitor_hash", nullable = false)
    private String visitorHash;

    /** De onde veio a visita (ver VisitSource); nunca a URL completa do referenciador. */
    @Column(nullable = false)
    private String source;

    protected ViewEvent() {}

    public ViewEvent(UUID pageId, LocalDate day, String visitorHash, String source) {
        this.id = UUID.randomUUID();
        this.pageId = pageId;
        this.day = day;
        this.visitorHash = visitorHash;
        this.source = source;
    }

    public UUID getId() { return id; }
    public UUID getPageId() { return pageId; }
    public LocalDate getDay() { return day; }
    public String getSource() { return source; }
    public String getVisitorHash() { return visitorHash; }
}
