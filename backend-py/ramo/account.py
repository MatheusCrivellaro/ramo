"""A conta: perfil, endereço, senha, exportação e exclusão."""

import asyncpg
from starlette.responses import Response

from . import auth, billing, contacts, legal, links, mail, pages, plans, uploads
from .core import user_id
from .errors import bad_request, conflict, unauthorized
from .responses import JsonResponse
from .text import RESERVED_SLUGS, blank, trim, valid_slug
from .validation import Bool, Schema, Text, body

UPDATE_ME = Schema(displayName=Text(min=1, max=80, size="deve ter entre 1 e 80 caracteres"), weeklyReport=Bool())
CHANGE_PASSWORD = Schema(
    currentPassword=Text("é obrigatória", max=100, size="é longa demais"), newPassword=auth.Password()
)
EXPORT_FILE = "meus-dados-ramo.json"
DELETE = Schema(password=Text("é obrigatória", max=100, size="é longa demais"))
TERMS = Schema(version=Text("é obrigatória", max=10))
SLUG = Schema(slug=Text("é obrigatório", max=30, size="é longo demais"))


async def _user(con, dono):
    user = await con.fetchrow("SELECT * FROM app_user WHERE id = $1", dono)
    if user is None:
        raise unauthorized("Sessão inválida.")
    return user


async def _me(core, con, user) -> JsonResponse:
    return JsonResponse(
        {
            "id": user["id"],
            "email": user["email"],
            "displayName": user["display_name"],
            "slug": await con.fetchval("SELECT slug FROM page WHERE user_id = $1", user["id"]),
            "plan": await plans.plan_of(core, con, user["id"]),
            "weeklyReport": user["weekly_report"],
            "termsPending": await legal.pending(con, user["id"]),
            "admin": user["admin_since"] is not None,
        }
    )


async def me(request):
    core = request.app.state.core
    async with core.pool.acquire() as con:
        return await _me(core, con, await _user(con, user_id(request)))


async def update_me(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, UPDATE_ME)
    async with core.tx() as con:
        await _user(con, dono)
        user = await con.fetchrow(
            """UPDATE app_user SET display_name = coalesce($2, display_name),
                 weekly_report = coalesce($3, weekly_report), updated_at = $4 WHERE id = $1 RETURNING *""",
            dono, None if blank(req.displayName) else trim(req.displayName), req.weeklyReport, core.now(),
        )  # fmt: skip
        return await _me(core, con, user)


async def change_password(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, CHANGE_PASSWORD)
    await auth.change_password(core, dono, req.currentPassword, req.newPassword)
    return Response(status_code=204)


async def accept_terms(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, TERMS)
    legal.check_version(req.version)
    async with core.tx() as con:
        user = await _user(con, dono)
        if await legal.pending(con, dono):
            await legal.record(core, con, dono, "NOVO ACEITE", request.state.ip)
        return await _me(core, con, user)


async def change_slug(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, SLUG)
    slug = trim(req.slug).lower()
    if not valid_slug(slug) or slug in RESERVED_SLUGS:
        raise bad_request("Este endereço não está disponível.")
    async with core.tx() as con:
        page = await pages.own_page(con, dono, lock=True)
        if slug != page["slug"]:
            if page["suspended_at"] is not None:
                raise conflict("Com a página suspensa, o endereço não pode mudar.")
            if await auth.slug_taken(con, slug):
                raise conflict("Este endereço já está em uso.")
            try:
                await con.execute(
                    "UPDATE page SET slug = $2, updated_at = $3 WHERE id = $1", page["id"], slug, core.now()
                )
            except asyncpg.UniqueViolationError:
                raise conflict("Este endereço já está em uso.") from None
    return JsonResponse({"slug": slug})


async def export(request):
    resposta = JsonResponse(await collect(request.app.state.core, user_id(request)))
    resposta.headers["content-disposition"] = f'attachment; filename="{EXPORT_FILE}"'
    return resposta


async def collect(core, dono) -> dict:
    """O que guardamos sobre a pessoa (LGPD, portabilidade)."""
    async with core.pool.acquire() as con:
        user = await _user(con, dono)
        page = await pages.own_page(con, dono)
        return {
            "geradoEm": core.now(),
            "conta": {"email": user["email"], "nome": user["display_name"], "criadaEm": user["created_at"]},
            "pagina": await pages.view(con, page),
            "links": await links.groups_view(con, page["id"]),
            "contatos": [
                {
                    "nome": c["name"],
                    "email": c["email"],
                    "telefone": c["phone"],
                    "consentimento": c["consent_text"],
                    "data": c["created_at"],
                }
                for c in await contacts.all_contacts(con, page["id"])
            ],
            "cobranca": await billing.view(core, con, dono),
            "aceites": [
                {"versao": a["version"], "ocasiao": a["occasion"], "data": a["accepted_at"], "ip": a["ip"]}
                for a in await con.fetch("SELECT * FROM legal_acceptance WHERE user_id = $1 ORDER BY accepted_at", dono)
            ],
            "planosCedidos": [
                {
                    "plano": g["plan"],
                    "de": g["created_at"],
                    "ate": g["revoked_at"] or g["ends_at"],
                    "motivo": g["reason"],
                }
                for g in await con.fetch("SELECT * FROM plan_grant WHERE user_id = $1 ORDER BY created_at", dono)
            ],
            "gruposDaEquipe": [
                g["name"]
                for g in await con.fetch(
                    """SELECT g.name FROM account_group g JOIN account_group_member m ON m.group_id = g.id
                       WHERE m.user_id = $1 ORDER BY g.name""",
                    dono,
                )
            ],
            "acessosDaEquipe": [
                {"acao": a["action"], "detalhe": a["detail"], "data": a["created_at"]}
                for a in await con.fetch("SELECT * FROM admin_log WHERE user_id = $1 ORDER BY created_at", dono)
            ],
        }


async def delete(request):
    core, dono = request.app.state.core, user_id(request)
    req = await body(request, DELETE)
    await remove(core, await auth.require_password(core, dono, req.password))
    return Response(status_code=204)


async def remove(core, user, why: str | None = None) -> None:
    """Exclui a conta e tudo dela. Serve ao dono e ao admin (`why`); quem chama já confirmou."""
    dono = user["id"]
    # Primeiro para de cobrar: se o provedor falhar, a conta continua existindo para tentar de novo.
    devolvido = await billing.stop_all_charges(core, dono)
    await uploads.delete_all(core, dono)
    async with core.tx() as con:
        page = await con.fetchrow("SELECT slug, suspended_at FROM page WHERE user_id = $1 FOR UPDATE", dono)
        # Suspensa ou bloqueada: senão, bastaria excluir a conta e cadastrar de novo.
        if page and (page["suspended_at"] is not None or user["blocked_at"] is not None):
            await con.execute(
                "INSERT INTO blocked_slug (slug, created_at) VALUES ($1, $2) ON CONFLICT DO NOTHING",
                page["slug"], core.now(),
            )  # fmt: skip
        await legal.forget(con, dono)
        await con.execute(
            "UPDATE payment SET payer_hash = NULL WHERE subscription_id IN (SELECT id FROM subscription WHERE user_id = $1)",
            dono,
        )
        # O registro do admin fica, sem dono e sem o que possa dizer de quem era.
        await con.execute("UPDATE admin_log SET detail = NULL WHERE user_id = $1", dono)
        await con.execute("DELETE FROM app_user WHERE id = $1", dono)
    core.blocked.discard(str(dono))
    mail.send(
        core,
        mail.Message(
            user["email"],
            "Sua conta no Ramo foi excluída",
            "Sua conta foi excluída",
            [
                *([f"A equipe do Ramo fez esta exclusão. Motivo: {why}."] if why else []),
                "Apagamos sua página, fotos, links e contatos. As cópias de segurança expiram em até 14 dias.",
            ],
            "Conhecer o Ramo",
            "/",
            "recibo",
            [("valores", [("Valor devolvido", billing.reais(devolvido))])] if devolvido else [],
            "A devolução é feita pelo Mercado Pago, no meio de pagamento usado na compra." if devolvido else "",
            why="você tinha uma conta no Ramo",
        ),
    )


async def slug_available(request):
    slug = request.path_params["slug"].lower()
    if not valid_slug(slug):
        raise bad_request("Use de 3 a 30 letras minúsculas, números ou hífen.")
    em_uso = await auth.slug_taken(request.app.state.core.pool, slug)
    return JsonResponse({"available": slug not in RESERVED_SLUGS and not em_uso})
