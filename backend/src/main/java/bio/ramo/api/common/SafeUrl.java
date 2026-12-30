package bio.ramo.api.common;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;
import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

/** Bean Validation constraint: value must be a safe http/https URL. */
@Documented
@Constraint(validatedBy = SafeUrl.Validator.class)
@Target({ FIELD, PARAMETER })
@Retention(RUNTIME)
public @interface SafeUrl {
    String message() default "deve ser uma URL http ou https válida";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<SafeUrl, String> {
        @Override
        public boolean isValid(String value, ConstraintValidatorContext context) {
            // null is handled by @NotNull where required; blank/absent is allowed here.
            if (value == null || value.isBlank()) {
                return true;
            }
            return Urls.isSafeHttpUrl(value);
        }
    }
}
