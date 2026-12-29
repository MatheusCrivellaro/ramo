package bio.ramo.api.page;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface PageRepository extends JpaRepository<Page, UUID> {

    Optional<Page> findBySlug(String slug);

    boolean existsBySlug(String slug);

    // Collections (socials, hours) are loaded lazily within the calling
    // transaction. Fetching both bags at once triggers MultipleBagFetchException.
    Optional<Page> findByUserId(UUID userId);

    @Modifying
    @Transactional
    @Query("update Page p set p.brokenAlertAt = :now where p.id = :id")
    void markBrokenAlert(@Param("id") UUID id, @Param("now") Instant now);
}
