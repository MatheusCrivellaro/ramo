package bio.ramo.api.config;

import org.openapitools.jackson.nullable.JsonNullableModule;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Registra o suporte a JsonNullable (tri-estado omitido/null/valor) nos PATCH parciais. */
@Configuration
public class JacksonConfig {

    @Bean
    JsonNullableModule jsonNullableModule() {
        return new JsonNullableModule();
    }
}
