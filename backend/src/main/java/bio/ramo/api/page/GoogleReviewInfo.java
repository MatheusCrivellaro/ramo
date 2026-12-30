package bio.ramo.api.page;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

/** Bloco de avaliações do Google (versão manual — sem Places API). */
@Embeddable
public class GoogleReviewInfo {

    @Column(name = "google_enabled", nullable = false)
    private boolean enabled = false;

    /** Nota 0.0–5.0, uma casa decimal. */
    @Column(name = "google_rating", precision = 2, scale = 1)
    private BigDecimal rating;

    @Column(name = "google_review_url", length = 2048)
    private String reviewUrl;

    public boolean isEnabled() { return enabled; }

    public void setEnabled(boolean enabled) { this.enabled = enabled; }

    public BigDecimal getRating() { return rating; }

    public void setRating(BigDecimal rating) { this.rating = rating; }

    public String getReviewUrl() { return reviewUrl; }

    public void setReviewUrl(String reviewUrl) { this.reviewUrl = reviewUrl; }
}
