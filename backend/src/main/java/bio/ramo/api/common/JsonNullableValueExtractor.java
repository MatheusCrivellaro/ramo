package bio.ramo.api.common;

import jakarta.validation.valueextraction.ExtractedValue;
import jakarta.validation.valueextraction.ValueExtractor;
import org.openapitools.jackson.nullable.JsonNullable;

/**
 * Bean Validation value extractor for {@link JsonNullable}. Without it, a
 * {@code @Valid JsonNullable<T>} field is a no-op and the constraints on
 * {@code T} never run — this is what makes the nested validation of
 * {@code background}/{@code cover} in {@code UpdatePageRequest} the DTO-side of
 * the double URL sanitization. Registered via
 * {@code META-INF/services/jakarta.validation.valueextraction.ValueExtractor}.
 *
 * <p>Only a <em>present</em> value is unwrapped. An absent {@code JsonNullable}
 * (field omitted) contributes nothing; an explicit {@code null} (the "clear"
 * signal) unwraps to {@code null}, which {@code @Valid} skips — so neither trips
 * validation, matching the PATCH tri-state semantics.
 */
public class JsonNullableValueExtractor
        implements ValueExtractor<JsonNullable<@ExtractedValue ?>> {

    @Override
    public void extractValues(JsonNullable<?> originalValue, ValueReceiver receiver) {
        if (originalValue != null && originalValue.isPresent()) {
            receiver.value(null, originalValue.get());
        }
    }
}
