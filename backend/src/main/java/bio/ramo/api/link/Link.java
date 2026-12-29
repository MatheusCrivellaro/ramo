package bio.ramo.api.link;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "link")
public class Link {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "group_id", nullable = false)
    private LinkGroup group;

    @Column(nullable = false)
    private String title;

    @Column(length = 2048)
    private String url;

    @Column(nullable = false, length = 10)
    private String kind = "link";

    @Column(length = 500)
    private String body;

    @Column
    private String emoji;

    @Column(nullable = false)
    private boolean highlighted = false;

    @Column(name = "highlight_only_when_open", nullable = false)
    private boolean highlightOnlyWhenOpen = false;

    @Column(nullable = false)
    private boolean enabled = true;

    @Column
    private String badge;

    @Column(name = "image_url", length = 2048)
    private String imageUrl;

    @Column(name = "appearance")
    private String appearance;

    @Column(name = "publish_at")
    private Instant publishAt;

    @Column(name = "expire_at")
    private Instant expireAt;

    @Column(nullable = false)
    private int position;

    @Enumerated(EnumType.STRING)
    @Column(name = "health_status", nullable = false)
    private HealthStatus healthStatus = HealthStatus.UNCHECKED;

    @Column(name = "last_checked_at")
    private Instant lastCheckedAt;

    /** Preço em centavos (BRL). Só para kind='produto'. */
    @Column(name = "price_cents")
    private Integer priceCents;

    /** Embed sob demanda (YouTube/Maps): opt-in do dono. Só kind='link'. */
    @Column(name = "embed_enabled", nullable = false)
    private boolean embedEnabled = false;

    /** Lock de link (fricção, não segurança): SHA-256(pageId:código). Null = sem lock. */
    @Column(name = "lock_code_hash", length = 64)
    private String lockCodeHash;

    @Column(name = "lock_hint", length = 80)
    private String lockHint;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Link() {}

    public Link(LinkGroup group, String title, String url, int position) {
        this.id = UUID.randomUUID();
        this.group = group;
        this.title = title;
        this.url = url;
        this.position = position;
    }

    /** Bloco de texto: item de grupo sem URL — o Guardião o ignora. */
    public static Link textBlock(LinkGroup group, String title, String body, int position) {
        Link l = new Link(group, title, null, position);
        l.kind = "texto";
        l.body = body;
        return l;
    }

    /** Item de catálogo: produto com preço, sem URL — o botão de pedido monta o wa.me no cliente. */
    public static Link product(LinkGroup group, String title, int priceCents, int position) {
        Link l = new Link(group, title, null, position);
        l.kind = "produto";
        l.priceCents = priceCents;
        return l;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public LinkGroup getGroup() { return group; }
    public void setGroup(LinkGroup group) { this.group = group; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }
    public String getKind() { return kind; }
    public void setKind(String kind) { this.kind = kind; }
    public String getBody() { return body; }
    public void setBody(String body) { this.body = body; }
    public String getEmoji() { return emoji; }
    public void setEmoji(String emoji) { this.emoji = emoji; }
    public boolean isHighlighted() { return highlighted; }
    public void setHighlighted(boolean highlighted) { this.highlighted = highlighted; }
    public boolean isHighlightOnlyWhenOpen() { return highlightOnlyWhenOpen; }
    public void setHighlightOnlyWhenOpen(boolean v) { this.highlightOnlyWhenOpen = v; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public String getBadge() { return badge; }
    public void setBadge(String badge) { this.badge = badge; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    public String getAppearance() { return appearance; }
    public void setAppearance(String appearance) { this.appearance = appearance; }
    public Instant getPublishAt() { return publishAt; }
    public void setPublishAt(Instant publishAt) { this.publishAt = publishAt; }
    public Instant getExpireAt() { return expireAt; }
    public void setExpireAt(Instant expireAt) { this.expireAt = expireAt; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public HealthStatus getHealthStatus() { return healthStatus; }
    public void setHealthStatus(HealthStatus healthStatus) { this.healthStatus = healthStatus; }
    public Instant getLastCheckedAt() { return lastCheckedAt; }
    public void setLastCheckedAt(Instant lastCheckedAt) { this.lastCheckedAt = lastCheckedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Integer getPriceCents() { return priceCents; }
    public void setPriceCents(Integer priceCents) { this.priceCents = priceCents; }
    public boolean isEmbedEnabled() { return embedEnabled; }
    public void setEmbedEnabled(boolean embedEnabled) { this.embedEnabled = embedEnabled; }
    public String getLockCodeHash() { return lockCodeHash; }
    public void setLockCodeHash(String lockCodeHash) { this.lockCodeHash = lockCodeHash; }
    public String getLockHint() { return lockHint; }
    public void setLockHint(String lockHint) { this.lockHint = lockHint; }
    public boolean isLocked() { return lockCodeHash != null; }

    /** True when the link is within its publish/expire window at the given instant. */
    public boolean isVisibleAt(Instant now) {
        if (publishAt != null && now.isBefore(publishAt)) {
            return false;
        }
        if (expireAt != null && !now.isBefore(expireAt)) {
            return false;
        }
        return true;
    }
}
