package bio.ramo.api.link.dto;

import java.util.List;

public record GroupResponse(
        String id,
        String title,
        boolean collapsible,
        String layout,
        int position,
        List<LinkResponse> links
) {}
