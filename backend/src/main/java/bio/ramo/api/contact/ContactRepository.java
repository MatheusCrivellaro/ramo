package bio.ramo.api.contact;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContactRepository extends JpaRepository<Contact, UUID> {
    List<Contact> findByPageIdOrderByCreatedAtDesc(UUID pageId);
    Optional<Contact> findByIdAndPageId(UUID id, UUID pageId);
    boolean existsByPageIdAndEmailIgnoreCase(UUID pageId, String email);
    boolean existsByPageIdAndPhone(UUID pageId, String phone);

    long countByPageIdAndCreatedAtAfter(UUID pageId, java.time.Instant after);
}
