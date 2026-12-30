package bio.ramo.api.common;

import org.springframework.http.HttpStatus;

/**
 * Base for expected, client-facing errors. Carries an HTTP status and a
 * user-safe message in Portuguese. Never wraps internal details.
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String title;
    /** Plano mínimo que libera o recurso; null fora dos erros 402. */
    private String requiredPlan;

    public ApiException(HttpStatus status, String title, String detail) {
        super(detail);
        this.status = status;
        this.title = title;
    }

    public HttpStatus getStatus() { return status; }
    public String getTitle() { return title; }
    public String getRequiredPlan() { return requiredPlan; }

    /** 402: o recurso existe, mas pede um plano acima do atual. O painel usa `plano` para abrir a oferta. */
    public static ApiException planRequired(String plan, String detail) {
        ApiException ex = new ApiException(HttpStatus.PAYMENT_REQUIRED, "Recurso de plano pago", detail);
        ex.requiredPlan = plan;
        return ex;
    }

    public static ApiException badGateway(String detail) {
        return new ApiException(HttpStatus.BAD_GATEWAY, "Serviço externo indisponível", detail);
    }

    public static ApiException notFound(String detail) {
        return new ApiException(HttpStatus.NOT_FOUND, "Não encontrado", detail);
    }

    public static ApiException conflict(String detail) {
        return new ApiException(HttpStatus.CONFLICT, "Conflito", detail);
    }

    public static ApiException badRequest(String detail) {
        return new ApiException(HttpStatus.BAD_REQUEST, "Requisição inválida", detail);
    }

    public static ApiException unauthorized(String detail) {
        return new ApiException(HttpStatus.UNAUTHORIZED, "Não autorizado", detail);
    }

    public static ApiException forbidden(String detail) {
        return new ApiException(HttpStatus.FORBIDDEN, "Acesso negado", detail);
    }

    public static ApiException tooManyRequests(String detail) {
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Muitas requisições", detail);
    }
}
