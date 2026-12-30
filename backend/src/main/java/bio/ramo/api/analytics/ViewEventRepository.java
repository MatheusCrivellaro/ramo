package bio.ramo.api.analytics;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ViewEventRepository extends JpaRepository<ViewEvent, UUID> {

    boolean existsByPageIdAndDayAndVisitorHash(UUID pageId, LocalDate day, String visitorHash);

    @Query("""
            select v.day as day, count(v) as count
            from ViewEvent v
            where v.pageId = :pageId and v.day between :from and :to
            group by v.day order by v.day""")
    List<DailyCount> countByDay(@Param("pageId") UUID pageId,
                                @Param("from") LocalDate from,
                                @Param("to") LocalDate to);

    @Query("""
            select v.source as source, count(v) as count
            from ViewEvent v
            where v.pageId = :pageId and v.day between :from and :to
            group by v.source order by count(v) desc""")
    List<SourceCount> countBySource(@Param("pageId") UUID pageId,
                                    @Param("from") LocalDate from,
                                    @Param("to") LocalDate to);

    long countByPageIdAndDayBetween(UUID pageId, LocalDate from, LocalDate to);

    interface SourceCount {
        String getSource();
        long getCount();
    }

    interface DailyCount {
        LocalDate getDay();
        long getCount();
    }
}
