package bio.ramo.api.page;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

public interface BusinessHoursRepository extends JpaRepository<BusinessHours, UUID> {

    List<BusinessHours> findByPage_IdOrderByDayOfWeekAscOpensAtAsc(UUID pageId);

    @Transactional
    void deleteByPage_Id(UUID pageId);
}
