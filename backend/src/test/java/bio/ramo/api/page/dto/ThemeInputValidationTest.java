package bio.ramo.api.page.dto;

import static org.assertj.core.api.Assertions.assertThat;

import bio.ramo.api.page.dto.UpdatePageRequest.ThemeInput;
import bio.ramo.api.page.dto.UpdatePageRequest.ThemeInput.BackgroundInput;
import bio.ramo.api.page.dto.UpdatePageRequest.ThemeInput.CoverInput;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import java.util.Set;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.openapitools.jackson.nullable.JsonNullable;

/**
 * Proves the {@code JsonNullableValueExtractor} makes {@code @Valid} cascade into
 * the nested {@link BackgroundInput}/{@link CoverInput}, so their Bean Validation
 * constraints (the DTO-side of the double URL sanitization) actually run. This is
 * isolated from the service layer: a plain {@link Validator}, no Spring, no HTTP.
 * If the extractor were not registered, {@code @Valid} on a {@code JsonNullable}
 * would be a no-op and these assertions would find no nested violation.
 */
class ThemeInputValidationTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void init() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void close() {
        factory.close();
    }

    private static UpdatePageRequest reqWithTheme(ThemeInput theme) {
        return new UpdatePageRequest(null, null, null, null, theme, null, null, null, null, null, null, null, null, null);
    }

    private static ThemeInput themeWith(JsonNullable<BackgroundInput> background,
                                        JsonNullable<CoverInput> cover) {
        return new ThemeInput(
                null, null, null, null, null, null, null, null, null, null,
                null, null, null, null, null, null, null, background, cover, JsonNullable.undefined());
    }

    @Test
    void nestedBackgroundImageUrlIsValidatedAtDtoBoundary() {
        var bg = new BackgroundInput("imagem", null, null, null, null, "javascript:alert(1)", null);
        Set<ConstraintViolation<UpdatePageRequest>> violations =
                validator.validate(reqWithTheme(themeWith(JsonNullable.of(bg), JsonNullable.undefined())));
        assertThat(violations).anyMatch(v -> {
            String path = v.getPropertyPath().toString();
            return path.contains("background") && path.contains("imagemUrl");
        });
    }

    @Test
    void nestedCoverImageUrlIsValidatedAtDtoBoundary() {
        var cover = new CoverInput("imagem", null, null, "javascript:alert(1)", null, null, null, null, null, null, null);
        Set<ConstraintViolation<UpdatePageRequest>> violations =
                validator.validate(reqWithTheme(themeWith(JsonNullable.undefined(), JsonNullable.of(cover))));
        assertThat(violations).anyMatch(v -> {
            String path = v.getPropertyPath().toString();
            return path.contains("cover") && path.contains("imagemUrl");
        });
    }

    @Test
    void validNestedBackgroundProducesNoViolation() {
        var bg = new BackgroundInput("imagem", null, null, null, null, "https://exemplo.com/f.png", 50);
        Set<ConstraintViolation<UpdatePageRequest>> violations =
                validator.validate(reqWithTheme(themeWith(JsonNullable.of(bg), JsonNullable.undefined())));
        assertThat(violations).isEmpty();
    }

    @Test
    void absentBackgroundAndCoverProduceNoViolation() {
        Set<ConstraintViolation<UpdatePageRequest>> violations =
                validator.validate(reqWithTheme(themeWith(JsonNullable.undefined(), JsonNullable.undefined())));
        assertThat(violations).isEmpty();
    }

    @Test
    void explicitNullBackgroundIsTreatedAsClearNotInvalid() {
        // JsonNullable.of(null) is the PATCH "clear" signal — must not trip validation.
        JsonNullable<BackgroundInput> cleared = JsonNullable.of(null);
        Set<ConstraintViolation<UpdatePageRequest>> violations =
                validator.validate(reqWithTheme(themeWith(cleared, JsonNullable.undefined())));
        assertThat(violations).isEmpty();
    }
}
