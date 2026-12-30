package bio.ramo.api.page;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalTime;
import java.util.UUID;

/**
 * One opening window on a given day of week. A day may have several windows
 * (e.g. lunch and dinner). dayOfWeek follows java.time: 1=Monday .. 7=Sunday.
 */
@Entity
@Table(name = "business_hours")
public class BusinessHours {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "page_id", nullable = false)
    private Page page;

    @Column(name = "day_of_week", nullable = false)
    private int dayOfWeek;

    @Column(name = "opens_at", nullable = false)
    private LocalTime opensAt;

    @Column(name = "closes_at", nullable = false)
    private LocalTime closesAt;

    protected BusinessHours() {}

    public BusinessHours(Page page, int dayOfWeek, LocalTime opensAt, LocalTime closesAt) {
        this.id = UUID.randomUUID();
        this.page = page;
        this.dayOfWeek = dayOfWeek;
        this.opensAt = opensAt;
        this.closesAt = closesAt;
    }

    public UUID getId() { return id; }
    public Page getPage() { return page; }
    public int getDayOfWeek() { return dayOfWeek; }
    public LocalTime getOpensAt() { return opensAt; }
    public LocalTime getClosesAt() { return closesAt; }
}
