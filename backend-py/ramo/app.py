"""Rotas, tratamento de erros e o ciclo de vida da aplicação."""

import contextlib
import logging
from pathlib import Path

import asyncpg
from starlette.applications import Starlette
from starlette.exceptions import HTTPException
from starlette.requests import ClientDisconnect
from starlette.responses import Response
from starlette.routing import Route

from . import (
    account,
    admin,
    admin_auth,
    admin_stats,
    analytics,
    auth,
    billing,
    contacts,
    db,
    domains,
    links,
    moderation,
    pages,
    places,
    public,
    scheduler,
    share,
    uploads,
)
from .config import Config
from .core import Core
from .errors import ApiError, internal, malformed, not_found, problem
from .responses import JsonResponse
from .security import Gate

log = logging.getLogger("ramo")


def routes(cfg: Config) -> list[Route]:
    tabela = [
        ("POST", "/api/v1/auth/register", auth.register),
        ("POST", "/api/v1/auth/login", auth.login),
        ("POST", "/api/v1/auth/refresh", auth.refresh),
        ("POST", "/api/v1/auth/logout", auth.logout),
        ("POST", "/api/v1/auth/forgot", auth.forgot),
        ("POST", "/api/v1/auth/reset", auth.reset),
        ("GET", "/api/v1/me", account.me),
        ("PATCH", "/api/v1/me", account.update_me),
        ("POST", "/api/v1/my/account/password", account.change_password),
        ("PUT", "/api/v1/my/account/slug", account.change_slug),
        ("POST", "/api/v1/my/account/terms", account.accept_terms),
        ("GET", "/api/v1/my/account/export", account.export),
        ("POST", "/api/v1/my/account/delete", account.delete),
        ("GET", "/api/v1/my/page", pages.get_page),
        ("PATCH", "/api/v1/my/page", pages.update_page),
        ("POST", "/api/v1/my/page/appeal", moderation.appeal),
        ("PUT", "/api/v1/my/page/hours", pages.update_hours),
        ("GET", "/api/v1/my/groups", links.list_groups),
        ("POST", "/api/v1/my/groups", links.create_group),
        ("PATCH", "/api/v1/my/groups/{id}", links.update_group),
        ("DELETE", "/api/v1/my/groups/{id}", links.delete_group),
        ("GET", "/api/v1/my/links/health", links.health),
        ("POST", "/api/v1/my/links", links.create_link),
        ("PATCH", "/api/v1/my/links/reorder", links.reorder),
        ("PATCH", "/api/v1/my/links/{id}", links.update_link),
        ("DELETE", "/api/v1/my/links/{id}", links.delete_link),
        ("GET", "/api/v1/my/places", places.search),
        ("GET", "/api/v1/my/analytics", analytics.my_analytics),
        ("GET", "/api/v1/my/contacts", contacts.list_contacts),
        ("GET", "/api/v1/my/contacts/export", contacts.export_csv),
        ("DELETE", "/api/v1/my/contacts/{id}", contacts.delete_contact),
        ("GET", "/api/v1/my/billing", billing.get_billing),
        ("POST", "/api/v1/my/billing/checkout", billing.post_checkout),
        ("POST", "/api/v1/my/billing/sync", billing.post_sync),
        ("POST", "/api/v1/my/billing/cancel", billing.post_cancel),
        ("POST", "/api/v1/my/billing/gift", billing.post_gift),
        ("GET", "/api/v1/my/domain", domains.get_domain),
        ("PUT", "/api/v1/my/domain", domains.set_domain),
        ("DELETE", "/api/v1/my/domain", domains.remove_domain),
        ("POST", "/api/v1/my/domain/verify", domains.verify_domain),
        ("POST", "/api/v1/my/uploads", uploads.upload),
        ("GET", "/arquivos/{name}", uploads.serve),
        ("GET", "/api/v1/public/pages/{slug}", public.get_page),
        ("POST", "/api/v1/public/pages/{slug}/views", public.register_view),
        ("POST", "/api/v1/public/pages/{slug}/links/{link_id}/clicks", public.register_click),
        ("POST", "/api/v1/public/pages/{slug}/links/{link_id}/unlock", public.unlock),
        ("GET", "/api/v1/public/pages/{slug}/qr", public.qr_code),
        ("GET", "/api/v1/public/pages/{slug}/vcard", public.get_vcard),
        ("GET", "/api/v1/public/pages/{slug}/pix/brcode", public.pix_code),
        ("POST", "/api/v1/public/pages/{slug}/contacts", contacts.submit),
        ("POST", "/api/v1/public/reports", moderation.submit),
        ("GET", "/api/v1/public/slugs/{slug}", account.slug_available),
        ("GET", "/api/v1/public/domains/{host}", domains.slug_of_domain),
        ("GET", "/api/v1/public/tls-check", domains.tls_check),
        ("GET", "/api/v1/public/share", share.by_host),
        ("GET", "/api/v1/public/share/{slug}", share.by_slug),
        ("GET", "/api/v1/public/share/{slug}/imagem.png", share.image),
        ("POST", "/api/v1/public/webhooks/mercadopago", billing.mercadopago_webhook),
        ("GET", "/actuator/health", health),
        ("GET", "/actuator/health/{probe}", probe),
    ]
    tabela += admin_routes()
    if cfg.billing_provider == "simulado":
        tabela.append(("POST", "/api/v1/public/webhooks/simulado/{id}", billing.simulated_payment))
    return [Route(caminho, funcao, methods=[metodo]) for metodo, caminho, funcao in tabela]


def admin_routes() -> list[tuple]:
    """Tudo aqui passa por `admin_auth.guard`: um teste percorre a lista."""
    guard, base, conta = admin_auth.guard, "/api/v1/admin", "/api/v1/admin/accounts/{account}"
    proprias = [
        ("GET", "/session", admin_auth.whoami, True),
        ("POST", "/session/code", admin_auth.send_code, False),
        ("POST", "/session", admin_auth.open_session, False),
        ("DELETE", "/session", admin_auth.close_session, True),
        ("GET", "/overview", admin_stats.overview, True),
        ("GET", "/accounts", admin_stats.list_accounts, True),
        ("GET", "/accounts/{account}", admin.get_account, True),
        ("PATCH", "/accounts/{account}", admin.update_account, True),
        ("POST", "/accounts/{account}/password-reset", admin.send_password_reset, True),
        ("POST", "/accounts/{account}/data-copy", admin.send_data_copy, True),
        ("POST", "/accounts/{account}/block", admin.block, True),
        ("POST", "/accounts/{account}/unblock", admin.unblock, True),
        ("POST", "/accounts/{account}/cancel-renewal", admin.cancel_renewal, True),
        ("POST", "/accounts/{account}/delete", admin.delete_account, True),
        ("DELETE", "/accounts/{account}/grant", admin.revoke_grant, True),
        ("POST", "/grants", admin.grant_plan, True),
        ("GET", "/groups", admin.list_groups, True),
        ("POST", "/groups", admin.create_group, True),
        ("PATCH", "/groups/{group}", admin.rename_group, True),
        ("DELETE", "/groups/{group}", admin.delete_group, True),
        ("POST", "/groups/{group}/members", admin.add_members, True),
        ("POST", "/groups/{group}/members/remove", admin.remove_members, True),
        ("GET", "/log", admin.get_log, True),
    ]
    # O painel do dono, em nome de outra conta. Lista fechada: contatos, senha, termos, exportação, compra e o mês
    # grátis ficam de fora.
    do_dono = [
        ("GET", "/my/page", pages.get_page, "ABRIU A PÁGINA"),
        ("PATCH", "/my/page", pages.update_page, "EDITOU A PÁGINA"),
        ("PUT", "/my/page/hours", pages.update_hours, "EDITOU OS HORÁRIOS"),
        ("PUT", "/my/account/slug", account.change_slug, "TROCOU O ENDEREÇO"),
        ("GET", "/my/groups", links.list_groups, None),
        ("POST", "/my/groups", links.create_group, "CRIOU SEÇÃO"),
        ("PATCH", "/my/groups/{id}", links.update_group, "EDITOU SEÇÃO"),
        ("DELETE", "/my/groups/{id}", links.delete_group, "EXCLUIU SEÇÃO"),
        ("GET", "/my/links/health", links.health, None),
        ("POST", "/my/links", links.create_link, "CRIOU ITEM"),
        ("PATCH", "/my/links/reorder", links.reorder, "MUDOU A ORDEM"),
        ("PATCH", "/my/links/{id}", links.update_link, "EDITOU ITEM"),
        ("DELETE", "/my/links/{id}", links.delete_link, "EXCLUIU ITEM"),
        ("GET", "/my/analytics", analytics.my_analytics, None),
        ("GET", "/my/billing", billing.get_billing, None),
        ("GET", "/my/domain", domains.get_domain, None),
        ("PUT", "/my/domain", domains.set_domain, "TROCOU O DOMÍNIO"),
        ("DELETE", "/my/domain", domains.remove_domain, "TIROU O DOMÍNIO"),
        ("POST", "/my/domain/verify", domains.verify_domain, "CONFERIU O DOMÍNIO"),
        ("POST", "/my/uploads", uploads.upload, "ENVIOU FOTO"),
    ]
    return [(m, base + c, guard(f, session=s)) for m, c, f, s in proprias] + [
        (m, conta + c, guard(f, act_as=True, action=acao)) for m, c, f, acao in do_dono
    ]


# ---- Saúde ----

_SAUDE = "application/vnd.spring-boot.actuator.v3+json"


async def health(request):
    try:
        await request.app.state.core.pool.fetchval("SELECT 1", timeout=3)
    except (OSError, TimeoutError, asyncpg.PostgresError, asyncpg.InterfaceError):
        return JsonResponse({"status": "DOWN"}, 503, media_type=_SAUDE)
    return JsonResponse({"status": "UP", "groups": ["liveness", "readiness"]}, media_type=_SAUDE)


async def probe(request):
    if request.path_params["probe"] not in ("readiness", "liveness"):
        return Response(status_code=404)
    return JsonResponse({"status": "UP"}, media_type=_SAUDE)


# ---- Erros ----


async def on_api_error(request, e: ApiError):
    return problem(e, request.url.path)


async def on_http_error(request, e: HTTPException):
    if e.status_code == 404:
        return problem(not_found("Endereço não encontrado."), request.url.path)
    if request.method == "OPTIONS":
        permitidos = (e.headers or {}).get("Allow", "").replace(" ", "")
        return Response(status_code=200, headers={"allow": f"{permitidos},OPTIONS"})
    return problem(malformed(), request.url.path)  # método errado também é requisição malformada


async def on_bad_data(request, e):
    """O banco recusou o valor (texto com NUL, número fora da faixa): culpa do pedido, não nossa."""
    log.warning("Valor recusado pelo banco em %s: %s", request.url.path, type(e).__name__)
    return problem(malformed(), request.url.path)


async def on_crash(request, e):
    return problem(internal(), request.url.path)  # o servidor registra a pilha; a pessoa não vê detalhe nenhum


ERRORS = {
    ApiError: on_api_error,
    HTTPException: on_http_error,
    ClientDisconnect: on_bad_data,
    asyncpg.DataError: on_bad_data,
    Exception: on_crash,
}


# ---- Montagem ----


def build(core: Core):
    app = Starlette(routes=routes(core.cfg), exception_handlers=ERRORS)
    app.router.redirect_slashes = False
    app.state.core = core
    # Por fora de tudo: até uma falha inesperada sai com os cabeçalhos de segurança.
    return Gate(app, core)


async def start(cfg: Config) -> Core:
    pool = await db.connect(cfg.db_url, cfg.db_username, cfg.db_password)
    try:
        await db.migrate(pool)
        Path(cfg.uploads_dir).mkdir(parents=True, exist_ok=True)
        core = Core(cfg, pool)
        bloqueadas = await pool.fetch("SELECT id FROM app_user WHERE blocked_at IS NOT NULL")
        core.blocked.update(str(r["id"]) for r in bloqueadas)
        if cfg.seed:
            from . import seed

            await seed.run(core)
        return core
    except BaseException:
        await pool.close()
        raise


@contextlib.asynccontextmanager
async def running(core: Core):
    """Do primeiro ao último pedido: agenda as tarefas e, na saída, espera o que ficou pendente."""
    tarefas = scheduler.start(core)
    try:
        yield
    finally:
        for tarefa in tarefas:
            tarefa.cancel()
        await core.close()
        with contextlib.suppress(TimeoutError):
            await core.pool.close()
