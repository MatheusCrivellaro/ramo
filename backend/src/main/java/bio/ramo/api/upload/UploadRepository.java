package bio.ramo.api.upload;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UploadRepository extends JpaRepository<Upload, UUID> {
    List<Upload> findByUserId(UUID userId);
    long countByUserId(UUID userId);
}
