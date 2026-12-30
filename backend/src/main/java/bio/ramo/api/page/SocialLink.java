package bio.ramo.api.page;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "social_link")
public class SocialLink {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "page_id", nullable = false)
    private Page page;

    @Column(nullable = false)
    private String platform;

    @Column(nullable = false)
    private String url;

    @Column(nullable = false)
    private int position;

    protected SocialLink() {}

    public SocialLink(Page page, String platform, String url, int position) {
        this.id = UUID.randomUUID();
        this.page = page;
        this.platform = platform;
        this.url = url;
        this.position = position;
    }

    public UUID getId() { return id; }
    public Page getPage() { return page; }
    public String getPlatform() { return platform; }
    public void setPlatform(String platform) { this.platform = platform; }
    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
}
