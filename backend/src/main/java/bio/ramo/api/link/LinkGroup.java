package bio.ramo.api.link;

import bio.ramo.api.page.Page;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "link_group")
public class LinkGroup {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "page_id", nullable = false)
    private Page page;

    /** Null title = ungrouped/default section. */
    @Column(name = "title")
    private String title;

    @Column(nullable = false)
    private boolean collapsible = false;

    @Column(nullable = false)
    private int position;

    @Column(name = "layout")
    private String layout;

    @OneToMany(mappedBy = "group", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<Link> links = new ArrayList<>();

    protected LinkGroup() {}

    public LinkGroup(Page page, String title, boolean collapsible, int position) {
        this.id = UUID.randomUUID();
        this.page = page;
        this.title = title;
        this.collapsible = collapsible;
        this.position = position;
    }

    public UUID getId() { return id; }
    public Page getPage() { return page; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public boolean isCollapsible() { return collapsible; }
    public void setCollapsible(boolean collapsible) { this.collapsible = collapsible; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public String getLayout() { return layout; }
    public void setLayout(String layout) { this.layout = layout; }
    public List<Link> getLinks() { return links; }
}
