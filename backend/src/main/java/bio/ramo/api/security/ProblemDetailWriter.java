package bio.ramo.api.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

/**
 * Writes RFC 9457 Problem Details JSON for responses produced inside the
 * security filter chain, i.e. before Spring MVC's HttpMessageConverter
 * pipeline (which serializes UTF-8 correctly) is reachable. Writes to the
 * response's OutputStream rather than its Writer: Jackson defaults an
 * OutputStream target to UTF-8, whereas a servlet's default Writer encoding
 * is ISO-8859-1 unless set explicitly (the bug this class exists to avoid).
 */
@Component
public class ProblemDetailWriter {

    private final ObjectMapper objectMapper;

    public ProblemDetailWriter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public void write(HttpServletRequest request, HttpServletResponse response,
                      HttpStatus status, String title, String detail) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        var body = Map.of(
                "type", URI.create("about:blank").toString(),
                "title", title,
                "status", status.value(),
                "detail", detail,
                "instance", request.getRequestURI());
        objectMapper.writeValue(response.getOutputStream(), body);
    }
}
