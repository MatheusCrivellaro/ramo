package bio.ramo.api.link.dto;

import java.time.Instant;

public record LinkResponse(
        String id,
        String groupId,
        String title,
        String url,
        String emoji,
        boolean highlighted,
        boolean highlightOnlyWhenOpen,
        String badge,
        Instant publishAt,
        Instant expireAt,
        int position,
        String healthStatus,
        Instant lastCheckedAt,
        String imageUrl,
        String appearance,
        boolean enabled,
        String kind,
        String body,
        Integer priceCents,
        boolean embedEnabled,
        boolean locked,
        String lockHint
) {}
