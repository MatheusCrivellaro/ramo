package bio.ramo.api.analytics;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClickEventRepository extends JpaRepository<ClickEvent, UUID> {

    boolean existsByLinkIdAndDayAndVisitorHash(UUID linkId, LocalDate day, String visitorHash);

    @Query("""
            select c.day as day, c.linkId as linkId, count(c) as count
            from ClickEvent c
            where c.pageId = :pageId and c.day between :from and :to
            group by c.day, c.linkId order by c.day""")
    List<DailyLinkCount> countByDayAndLink(@Param("pageId") UUID pageId,
                                           @Param("from") LocalDate from,
                                           @Param("to") LocalDate to);

    long countByPageIdAndDayBetween(UUID pageId, LocalDate from, LocalDate to);

    interface DailyLinkCount {
        LocalDate getDay();
        UUID getLinkId();
        long getCount();
    }
}
