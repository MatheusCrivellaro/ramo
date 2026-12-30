package bio.ramo.api.user.dto;

public record MeResponse(String id, String email, String displayName, String slug,
                         bio.ramo.api.billing.Plan plan, boolean weeklyReport) {}
