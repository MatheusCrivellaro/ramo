package bio.ramo.api.link;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LinkGroupRepository extends JpaRepository<LinkGroup, UUID> {

    @EntityGraph(attributePaths = {"links"})
    List<LinkGroup> findByPage_IdOrderByPositionAsc(UUID pageId);

    Optional<LinkGroup> findByIdAndPage_Id(UUID id, UUID pageId);

    long countByPage_Id(UUID pageId);
}
