package bio.ramo.api.auth.dto;

public record TokenResponse(String accessToken, long expiresIn) {}
