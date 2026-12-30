package bio.ramo.api.link;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface LinkRepository extends JpaRepository<Link, UUID> {

    Optional<Link> findByIdAndGroup_Page_Id(UUID id, UUID pageId);

    List<Link> findByGroup_IdOrderByPositionAsc(UUID groupId);

    List<Link> findByGroup_Page_IdOrderByPositionAsc(UUID pageId);

    long countByGroup_Id(UUID groupId);

    @Query("select count(l) from Link l where l.group.page.id = :pageId and l.kind = :kind")
    long countByPageAndKind(@Param("pageId") UUID pageId, @Param("kind") String kind);

    /** All links belonging to published pages — used by the Guardian job. */
    @Query("""
            select l.id as id, l.title as title, l.url as url, l.healthStatus as status, l.group.page.id as pageId
            from Link l
            where l.group.page.published = true and l.enabled = true and l.url is not null""")
    List<CheckTarget> findAllToCheck();

    interface CheckTarget {
        UUID getId();
        String getTitle();
        String getUrl();
        HealthStatus getStatus();
        UUID getPageId();
    }

    /**
     * Grava o resultado do Guardião via update de query, não via
     * dirty-checking. O laço do Guardião ({@code LinkGuardianService.checkAll})
     * chama este método um link por vez, fora de qualquer transação sua — se o
     * update dependesse de carregar a entidade e deixar o Hibernate detectar a
     * mudança, uma auto-invocação (this.metodo(...) dentro da própria classe,
     * que não passa pelo proxy do Spring) faria o {@code @Transactional}
     * daquele método ser ignorado silenciosamente, e o status nunca seria
     * persistido. Um update de repositório sempre passa pelo proxy do Spring
     * Data (é o próprio bean sendo chamado de fora), então independe de
     * auto-invocação ou de dirty-checking. Não "simplifique" isto de volta
     * para carregar-e-salvar a entidade.
     */
    @Modifying
    @Transactional
    @Query("update Link l set l.healthStatus = :status, l.lastCheckedAt = :now where l.id = :id")
    void updateHealth(@Param("id") UUID id, @Param("status") HealthStatus status, @Param("now") Instant now);
}
