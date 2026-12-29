package bio.ramo.api.guardian.dto;

import java.time.Instant;

public record LinkHealthResponse(
        String linkId,
        String title,
        String url,
        String status,
        Instant lastCheckedAt
) {}
