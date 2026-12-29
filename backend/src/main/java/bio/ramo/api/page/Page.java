package bio.ramo.api.page;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "page")
public class Page {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(nullable = false, unique = true)
    private String slug;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @Column(name = "bio", length = 500)
    private String bio;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Column(nullable = false)
    private boolean published = false;

    @Column(name = "seo_title", length = 70)
    private String seoTitle;

    @Column(name = "seo_description", length = 160)
    private String seoDescription;

    @Embedded
    private Theme theme = new Theme();

    @Embedded
    private OpenNowConfig openNow = new OpenNowConfig();

    @Embedded
    private PixInfo pix = new PixInfo();

    @Embedded
    private VCardInfo vcard = new VCardInfo();

    @Embedded
    private PauseInfo pause = new PauseInfo();

    @Embedded
    private GoogleReviewInfo google = new GoogleReviewInfo();

    /** Bloco "Receber novidades" (captura de contatos). */
    @Column(name = "contact_capture_enabled", nullable = false)
    private boolean contactCaptureEnabled = false;

    /** Último aviso de link quebrado por e-mail (no máximo um por dia). */
    @Column(name = "broken_alert_at")
    private Instant brokenAlertAt;

    @OneToMany(mappedBy = "page", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<SocialLink> socials = new ArrayList<>();

    @OneToMany(mappedBy = "page", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("dayOfWeek ASC, opensAt ASC")
    private List<BusinessHours> hours = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Page() {}

    public Page(UUID userId, String slug, String displayName) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.slug = slug;
        this.displayName = displayName;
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
    public UUID getUserId() { return userId; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }
    public String getAvatarUrl() { return avatarUrl; }
    public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }
    public boolean isPublished() { return published; }
    public void setPublished(boolean published) { this.published = published; }
    public String getSeoTitle() { return seoTitle; }
    public void setSeoTitle(String seoTitle) { this.seoTitle = seoTitle; }
    public String getSeoDescription() { return seoDescription; }
    public void setSeoDescription(String seoDescription) { this.seoDescription = seoDescription; }
    public Theme getTheme() { return theme; }
    public void setTheme(Theme theme) { this.theme = theme; }
    public OpenNowConfig getOpenNow() { return openNow; }
    public void setOpenNow(OpenNowConfig openNow) { this.openNow = openNow; }
    public PixInfo getPix() { return pix; }
    public void setPix(PixInfo pix) { this.pix = pix; }
    public VCardInfo getVcard() { return vcard; }
    public void setVcard(VCardInfo vcard) { this.vcard = vcard; }
    public PauseInfo getPause() { return pause; }
    public void setPause(PauseInfo pause) { this.pause = pause; }
    public GoogleReviewInfo getGoogle() { return google; }
    public void setGoogle(GoogleReviewInfo google) { this.google = google; }
    public boolean isContactCaptureEnabled() { return contactCaptureEnabled; }
    public void setContactCaptureEnabled(boolean v) { this.contactCaptureEnabled = v; }
    public Instant getBrokenAlertAt() { return brokenAlertAt; }
    public void setBrokenAlertAt(Instant v) { this.brokenAlertAt = v; }
    public List<SocialLink> getSocials() { return socials; }
    public List<BusinessHours> getHours() { return hours; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
