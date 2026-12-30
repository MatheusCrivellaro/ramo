"""Erros da API no formato Problem Details (RFC 9457), sempre em português e sem detalhes internos."""

from .responses import JsonResponse

MALFORMED = "O corpo ou os parâmetros da requisição estão malformados."


class ApiError(Exception):
    def __init__(self, status: int, title: str, detail: str, **extra):
        super().__init__(detail)
        self.status, self.title, self.detail, self.extra = status, title, detail, extra


def bad_request(detail: str, **extra) -> ApiError:
    return ApiError(400, "Requisição inválida", detail, **extra)


def malformed() -> ApiError:
    return bad_request(MALFORMED)


def unauthorized(detail: str = "Credenciais ausentes ou inválidas.") -> ApiError:
    return ApiError(401, "Não autorizado", detail)


def plan_required(plan: str, detail: str) -> ApiError:
    return ApiError(402, "Recurso de plano pago", detail, plano=plan)


def forbidden(detail: str) -> ApiError:
    return ApiError(403, "Acesso negado", detail)


def not_found(detail: str) -> ApiError:
    return ApiError(404, "Não encontrado", detail)


def conflict(detail: str) -> ApiError:
    return ApiError(409, "Conflito", detail)


def too_large() -> ApiError:
    return ApiError(413, "Arquivo grande demais", "Envie uma imagem de até 6 MB.")


def too_many_requests() -> ApiError:
    return ApiError(429, "Muitas requisições", "Você fez muitas requisições. Aguarde um instante e tente novamente.")


def bad_gateway(detail: str) -> ApiError:
    return ApiError(502, "Serviço externo indisponível", detail)


def internal() -> ApiError:
    return ApiError(500, "Erro interno", "Algo deu errado. Tente novamente em instantes.")


def problem(error: ApiError, path: str) -> JsonResponse:
    body = {
        "type": "about:blank",
        "title": error.title,
        "status": error.status,
        "detail": error.detail,
        "instance": path,
        **error.extra,
    }
    return JsonResponse(body, error.status, media_type="application/problem+json")
