package bio.ramo.api.analytics;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDate;
import java.util.UUID;

/**
 * A deduplicated link click. Uniqueness on (link, day, visitorHash).
 * No IP is ever stored.
 */
@Entity
@Table(name = "click_event", uniqueConstraints =
        @UniqueConstraint(name = "uq_click_dedup", columnNames = {"link_id", "event_day", "visitor_hash"}))
public class ClickEvent {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "page_id", nullable = false)
    private UUID pageId;

    @Column(name = "link_id", nullable = false)
    private UUID linkId;

    @Column(name = "event_day", nullable = false)
    private LocalDate day;

    @Column(name = "visitor_hash", nullable = false)
    private String visitorHash;

    protected ClickEvent() {}

    public ClickEvent(UUID pageId, UUID linkId, LocalDate day, String visitorHash) {
        this.id = UUID.randomUUID();
        this.pageId = pageId;
        this.linkId = linkId;
        this.day = day;
        this.visitorHash = visitorHash;
    }

    public UUID getId() { return id; }
    public UUID getPageId() { return pageId; }
    public UUID getLinkId() { return linkId; }
    public LocalDate getDay() { return day; }
    public String getVisitorHash() { return visitorHash; }
}
