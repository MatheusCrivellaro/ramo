package bio.ramo.api.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomDomainRepository extends JpaRepository<CustomDomain, UUID> {
    Optional<CustomDomain> findByPageId(UUID pageId);
    List<CustomDomain> findByHostAndVerifiedTrue(String host);
}
