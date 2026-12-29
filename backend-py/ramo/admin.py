"""O que o admin faz nas contas dos outros: corrigir, bloquear, excluir, ceder planos e juntar em grupos.

Para editar a página de alguém, o admin usa as próprias rotas do painel do dono (ver `admin_auth.guard`).
"""

from datetime import datetime, timedelta
from datetime import time as hora
from enum import Enum
from types import SimpleNamespace
from uuid import UUID, uuid4

import asyncpg
from starlette.responses import Response

from . import account, admin_stats, auth, billing, mail, plans, uploads
from .admin_auth import LOG_DEDUP, log_action, tell_owner
from .errors import bad_request, conflict, not_found
from .ledger import add_months
from .plans import Plan
from .responses import JsonResponse
from .text import SAO_PAULO, blank, trim
from .validation import Bool, Choice, Day, Int, ListOf, Schema, Text, Uuid, body, parse_uuid

LOG_PAGE = 50
MAX_SELECTED = 500

UPDATE = Schema(
    email=Text(max=254, size="é longo demais", email=True),
    displayName=Text(min=1, max=80, size="deve ter entre 1 e 80 caracteres"),
)
BLOCK = Schema(reason=Text("é obrigatório", max=500, size="é longo demais"))


class DeleteWhy(Enum):
    """Os únicos casos em que os termos deixam a equipe excluir uma conta."""

    PEDIDO = "pedido da própria pessoa"
    JUSTICA = "ordem da Justiça"
    BLOQUEIO = "bloqueio definitivo"


COPY_WAIT = timedelta(days=7)  # e-mail trocado pela equipe: tempo de o dono antigo reclamar antes de os dados irem
NOTICE_DAYS = 30  # do bloqueio à exclusão: o tempo de contestar e pedir uma cópia
DELETE = Schema(
    slug=Text("é obrigatório", max=30, size="é longo demais"),
    why=Choice(DeleteWhy, "é obrigatório"),
)
NAME = Schema(name=Text("é obrigatório", max=60, size="é longo demais"))
# Ou as contas marcadas, ou tudo o que o filtro alcança; `expected` é quantas a tela mostrou.
_ALVO = dict(
    accounts=ListOf(Uuid(), max=MAX_SELECTED, size=f"escolha até {MAX_SELECTED} contas por vez"),
    filter=admin_stats.FILTER,
    expected=Int(min=0),
)
MEMBERS = Schema(**_ALVO)
GRANT = Schema(
    **_ALVO,
    plan=Choice(Plan, "é obrigatório"),
    months=Int(min=1, max=60),
    until=Day(),
    reason=Text(max=200, size="é longo demais"),
    notify=Bool(default=False),
)


# ---- Uma conta ----


async def _account(con, conta: UUID, lock: bool = False):
    user = await con.fetchrow("SELECT * FROM app_user WHERE id = $1" + (" FOR UPDATE" if lock else ""), conta)
    if user is None:
        raise not_found("Conta não encontrada.")
    return user


def _not_admin(user) -> None:
    if user["admin_since"] is not None:
        raise conflict("Esta conta é de um admin. Tire o acesso dela no servidor antes.")


def _target(request) -> UUID:
    return parse_uuid(request.path_params["account"])


async def get_account(request):
    core, conta = request.app.state.core, _target(request)
    async with core.pool.acquire() as con:
        user = await _account(con, conta)
        await log_action(core, con, request.state.admin, "ABRIU A FICHA", conta, dedup=LOG_DEDUP)
        return JsonResponse(await _details(core, con, user))


async def _details(core, con, user) -> dict:
    conta = user["id"]
    sql, valores = admin_stats.targets(core, admin_stats.FILTER.parse({"account": str(conta)}))
    linha = await con.fetchrow(sql, *valores)
    cedido = await plans.grant_of(core, con, conta)
    page_id = linha["page_id"]
    return {
        **admin_stats.account_row(linha),
        "blockedAt": user["blocked_at"],
        "blockedReason": user["blocked_reason"],
        "suspendedReason": await con.fetchval("SELECT suspended_reason FROM page WHERE id = $1", page_id),
        # Só quantos: quem decide sobre os contatos é o dono da página.
        "contacts": await con.fetchval("SELECT count(*) FROM contact WHERE page_id = $1", page_id),
        "links": await con.fetchval(
            "SELECT count(*) FROM link l JOIN link_group g ON g.id = l.group_id WHERE g.page_id = $1", page_id
        ),
        "domain": await con.fetchval("SELECT host FROM custom_domain WHERE page_id = $1 AND verified", page_id),
        "lastSeen": await con.fetchval("SELECT max(created_at) FROM refresh_token WHERE user_id = $1", conta),
        "grant": cedido
        and {
            "plan": cedido["plan"],
            "until": cedido["ends_at"],
            "reason": cedido["reason"],
            "by": cedido["granted_by"],
            "since": cedido["created_at"],
        },
        "billing": await billing.view(core, con, conta),
        "groups": [
            dict(g)
            for g in await con.fetch(
                """SELECT g.id, g.name FROM account_group g JOIN account_group_member m ON m.group_id = g.id
                   WHERE m.user_id = $1 ORDER BY g.name""",
                conta,
            )
        ],
    }


async def _answer(core, conta: UUID) -> JsonResponse:
    async with core.pool.acquire() as con:
        return JsonResponse(await _details(core, con, await _account(con, conta)))


async def update_account(request):
    core, conta = request.app.state.core, _target(request)
    req = await body(request, UPDATE)
    novo_email = None if blank(req.email) else trim(req.email).lower()
    novo_nome = None if blank(req.displayName) else trim(req.displayName)
    async with core.tx() as con:
        user = await _account(con, conta, lock=True)
        troca_email = novo_email is not None and novo_email != user["email"]
        troca_nome = novo_nome is not None and novo_nome != user["display_name"]
        if troca_email:
            _not_admin(user)  # senão, um admin receberia o código de outro
        try:
            await con.execute(
                """UPDATE app_user SET email = coalesce($2, email), display_name = coalesce($3, display_name),
                     updated_at = $4 WHERE id = $1""",
                conta, novo_email, novo_nome, core.now(),
            )  # fmt: skip
        except asyncpg.UniqueViolationError:
            raise conflict("Já existe uma conta com este e-mail.") from None
        if troca_email:
            await auth.invalidate_resets(con, conta)
            await auth.revoke_sessions(con, conta)
        campos = [nome for nome, mudou in (("e-mail", troca_email), ("nome", troca_nome)) if mudou]
        if campos:
            await log_action(core, con, request.state.admin, "EDITOU A CONTA", conta, ", ".join(campos))
    if troca_email:
        for para in (user["email"], novo_email):
            mail.send(
                core,
                mail.Message(
                    para,
                    "O e-mail da sua conta no Ramo mudou",
                    "Trocamos o e-mail da sua conta",
                    ["A equipe do Ramo fez esta troca. A senha continua a mesma; entre de novo com o e-mail novo."],
                    "Entrar no Ramo",
                    "/entrar",
                    "senha",
                    note=f"Não foi você quem pediu? Escreva para {core.cfg.support_email}.",
                ),
            )
    elif troca_nome:
        await tell_owner(core, request.state.admin, conta)
    return await _answer(core, conta)


async def send_data_copy(request):
    """A cópia da LGPD para quem não consegue entrar. Vai só para o e-mail da conta: a equipe não vê o conteúdo."""
    core, conta = request.app.state.core, _target(request)
    async with core.pool.acquire() as con:
        user = await _account(con, conta)
        if await con.fetchval(
            """SELECT EXISTS (SELECT 1 FROM admin_log WHERE user_id = $1 AND action = 'EDITOU A CONTA'
                 AND detail LIKE '%e-mail%' AND created_at > $2)""",
            conta, core.now() - COPY_WAIT,
        ):  # fmt: skip
            raise conflict("A equipe trocou o e-mail desta conta há menos de 7 dias. Espere esse prazo para enviar.")
        await log_action(core, con, request.state.admin, "ENVIOU CÓPIA DOS DADOS", conta)
    mail.send(
        core,
        mail.Message(
            user["email"],
            "A cópia dos seus dados no Ramo",
            "Aqui estão os seus dados",
            ["O arquivo anexo tem a sua conta, sua página, seus links, contatos e pagamentos. Guarde em lugar seguro."],
            "Como cuidamos dos seus dados",
            "/privacidade",
            note=f"Dúvidas? Escreva para {core.cfg.support_email}.",
            attachment=(account.EXPORT_FILE, JsonResponse(await account.collect(core, conta)).body),
        ),
    )
    return Response(status_code=204)


async def send_password_reset(request):
    """O admin nunca vê nem escolhe a senha: a pessoa recebe o link de sempre."""
    core, conta = request.app.state.core, _target(request)
    async with core.pool.acquire() as con:
        user = await _account(con, conta)
        if user["blocked_at"] is not None:
            raise conflict("A conta está bloqueada. Desbloqueie antes.")
        await log_action(core, con, request.state.admin, "ENVIOU LINK DE SENHA", conta)
    await auth.request_reset(core, user["email"])
    return Response(status_code=204)


async def block(request):
    core, conta = request.app.state.core, _target(request)
    motivo = trim((await body(request, BLOCK)).reason)
    async with core.tx() as con:
        user = await _account(con, conta, lock=True)
        _not_admin(user)
        if user["blocked_at"] is not None:
            raise conflict("Esta conta já está bloqueada.")
        # Com a página travada, um envio de foto em andamento termina antes e também é escondido.
        await con.execute("SELECT 1 FROM page WHERE user_id = $1 FOR UPDATE", conta)
        await con.execute(
            "UPDATE app_user SET blocked_at = $2, blocked_reason = $3 WHERE id = $1", conta, core.now(), motivo
        )
        await auth.invalidate_resets(con, conta)
        await auth.revoke_sessions(con, conta)
        await log_action(core, con, request.state.admin, "BLOQUEOU", conta, motivo)
    core.blocked.add(str(conta))
    await uploads.set_hidden(core, core.pool, conta, True)
    devolvido, tudo_parado = await billing.stop_for_block(core, conta)
    mail.send(
        core,
        mail.Message(
            user["email"],
            "Sua conta no Ramo foi bloqueada",
            "Bloqueamos sua conta",
            [
                f"Motivo: {motivo}",
                "Sua página saiu do ar e paramos a cobrança. Se alguma ainda passar, devolvemos o valor inteiro.",
                f"Não concorda? Escreva para {core.cfg.support_email} em até {NOTICE_DAYS} dias, e uma pessoa revê a "
                "decisão. Depois disso, ou se a decisão for mantida, o bloqueio é definitivo e a conta pode ser excluída.",
            ],
            "Ver as regras do Ramo",
            "/termos",
            "recusado",
            [("valores", [("Valor devolvido", billing.reais(devolvido))])] if devolvido else [],
            "Pelo mesmo e-mail você pede uma cópia dos seus dados ou o valor do período pago que não usou.",
        ),
    )
    async with core.pool.acquire() as con:
        dados = await _details(core, con, await _account(con, conta))
    return JsonResponse({**dados, "renewalPending": not tudo_parado})


async def unblock(request):
    core, conta = request.app.state.core, _target(request)
    async with core.tx() as con:
        user = await _account(con, conta, lock=True)
        if user["blocked_at"] is None:
            raise conflict("Esta conta não está bloqueada.")
        page = await con.fetchrow("SELECT suspended_at FROM page WHERE user_id = $1 FOR UPDATE", conta)
        await con.execute("UPDATE app_user SET blocked_at = NULL, blocked_reason = NULL WHERE id = $1", conta)
        if page and page["suspended_at"] is None:
            await uploads.set_hidden(core, con, conta, False)
        await log_action(core, con, request.state.admin, "DESBLOQUEOU", conta)
    core.blocked.discard(str(conta))
    mail.send(
        core,
        mail.Message(
            user["email"],
            "Sua conta no Ramo foi desbloqueada",
            "Sua conta voltou",
            ["Você já pode entrar. A assinatura mensal, se havia uma, não volta sozinha: assine de novo se quiser."],
            "Entrar no Ramo",
            "/entrar",
        ),
    )
    return await _answer(core, conta)


async def cancel_renewal(request):
    core, conta = request.app.state.core, _target(request)
    async with core.pool.acquire() as con:
        await _account(con, conta)
    await billing.cancel(core, conta, refund=False)
    await log_action(core, core.pool, request.state.admin, "PAROU A COBRANÇA", conta)
    return await _answer(core, conta)


async def delete_account(request):
    core, conta = request.app.state.core, _target(request)
    req = await body(request, DELETE)
    async with core.pool.acquire() as con:
        user = await _account(con, conta)
        _not_admin(user)
        slug = await con.fetchval("SELECT slug FROM page WHERE user_id = $1", conta)
    if trim(req.slug).lower() != slug:
        raise bad_request("O endereço digitado não é o desta conta.")
    if req.why is DeleteWhy.BLOQUEIO:
        prazo = core.now() - timedelta(days=NOTICE_DAYS)
        if user["blocked_at"] is None or user["blocked_at"] > prazo:
            raise conflict(f"Este motivo vale {NOTICE_DAYS} dias depois do bloqueio.")
    await account.remove(core, user, req.why.value)
    # Sem dono e sem nome: o registro diz que houve uma exclusão e por quê, não de quem.
    await log_action(core, core.pool, request.state.admin, "EXCLUIU UMA CONTA", None, req.why.value)
    return Response(status_code=204)


# ---- Em massa ----


async def _chosen(core, con, req: SimpleNamespace) -> list[UUID]:
    """As contas da ação. Se o filtro hoje alcança outro número de pessoas, a tela estava velha: não faz nada."""
    if (req.accounts is None) == (req.filter is None):
        raise bad_request("Escolha as contas ou um filtro.")
    if req.accounts is not None:
        return sorted(
            r["id"] for r in await con.fetch("SELECT id FROM app_user WHERE id = ANY($1::uuid[])", req.accounts)
        )
    contas = await admin_stats.ids(core, con, req.filter)
    if req.expected != len(contas):
        raise conflict(f"A lista mudou: agora são {len(contas)} contas. Confira e confirme de novo.")
    return contas


async def grant_plan(request):
    core, admin = request.app.state.core, request.state.admin
    req = await body(request, GRANT)
    if req.plan is None or not req.plan.paid:
        raise bad_request("Escolha o plano Pro ou o Negócios.")
    fim = _end_of(core, req)
    motivo = None if blank(req.reason) else trim(req.reason)
    async with core.tx() as con:
        contas = await _chosen(core, con, req)
        # Travadas em ordem: duas cessões ao mesmo tempo entram em fila e só a última fica valendo.
        pessoas = await con.fetch(
            "SELECT id, email FROM app_user WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE", contas
        )
        if not pessoas:
            raise bad_request("Nenhuma conta escolhida.")
        agora = core.now()
        await _revoke(con, contas, agora)
        await con.executemany(
            """INSERT INTO plan_grant (id, user_id, plan, ends_at, reason, granted_by, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7)""",
            [(uuid4(), u["id"], req.plan.name, fim, motivo, admin["email"], agora) for u in pessoas],
        )
        prazo = f"até {_dia(fim)}" if fim else "sem prazo"
        for u in pessoas:
            await log_action(core, con, admin, "CEDEU PLANO", u["id"], f"{req.plan.label}, {prazo}")
    if req.notify:
        mail.send_many(core, [_granted(u["email"], req.plan, fim) for u in pessoas])
    return JsonResponse({"granted": len(pessoas), "until": fim})


async def _revoke(con, contas: list[UUID], agora: datetime) -> str:
    return await con.execute(
        """UPDATE plan_grant SET revoked_at = $2 WHERE user_id = ANY($1::uuid[]) AND revoked_at IS NULL
           AND (ends_at IS NULL OR ends_at > $2)""",
        contas, agora,
    )  # fmt: skip


def _end_of(core, req: SimpleNamespace) -> datetime | None:
    """Meses, uma data (o dia vale inteiro) ou nenhum dos dois: sem prazo."""
    if req.months is not None and req.until is not None:
        raise bad_request("Escolha a duração ou a data, não as duas.")
    if req.months is not None:
        return add_months(core.now(), req.months)
    if req.until is None:
        return None
    if not core.now().astimezone(SAO_PAULO).date() <= req.until <= core.now().date() + timedelta(days=3660):
        raise bad_request("Escolha uma data a partir de hoje, em até 10 anos.")
    fim = datetime.combine(req.until + timedelta(days=1), hora(0), tzinfo=SAO_PAULO)
    return fim.astimezone(core.now().tzinfo)


def _dia(fim: datetime) -> str:
    """O último dia que vale: quem termina à meia-noite vale até a véspera."""
    return f"{(fim - timedelta(seconds=1)).astimezone(SAO_PAULO):%d/%m/%Y}"


def _granted(email: str, plano: Plan, fim: datetime | None) -> mail.Message:
    return mail.Message(
        email,
        f"Você ganhou o Ramo {plano.label}",
        f"O plano {plano.label} é seu",
        ["Este é um presente do Ramo, já está valendo e não tem custo. Comece por aqui:"],
        "Abrir minha página",
        "/painel",
        "presente",
        [
            ("passos", billing.PRIMEIROS_PASSOS[plano]),
            ("valores", [("Plano", plano.label), ("Vale até", _dia(fim) if fim else "sem prazo para acabar")]),
        ],
        "Quando acabar, nada é cobrado e nada da sua página é apagado. Se você já paga uma assinatura, ela não muda.",
    )


async def revoke_grant(request):
    core, conta = request.app.state.core, _target(request)
    async with core.tx() as con:
        user = await _account(con, conta, lock=True)
        if (await _revoke(con, [conta], core.now())).endswith(" 0"):
            raise not_found("Esta conta não tem plano cedido.")
        await log_action(core, con, request.state.admin, "RETIROU PLANO CEDIDO", conta)
    mail.send(
        core,
        mail.Message(
            user["email"],
            "O plano que demos a você acabou",
            "Seu plano cedido acabou",
            ["Sua página volta para o plano que você tem. Nada foi cobrado, e nada do que você criou foi apagado."],
            "Ver meu plano",
            "/painel/plano",
            note=f"Dúvidas? Escreva para {core.cfg.support_email}.",
        ),
    )
    return await _answer(core, conta)


# ---- Grupos ----


async def list_groups(request):
    linhas = await request.app.state.core.pool.fetch(
        """SELECT g.id, g.name, g.created_at AS "createdAt", count(m.user_id) AS members
           FROM account_group g LEFT JOIN account_group_member m ON m.group_id = g.id GROUP BY g.id ORDER BY lower(g.name)"""
    )
    return JsonResponse([dict(r) for r in linhas])


async def _group(con, request):
    grupo = await con.fetchrow(
        "SELECT * FROM account_group WHERE id = $1 FOR UPDATE", parse_uuid(request.path_params["group"])
    )
    if grupo is None:
        raise not_found("Grupo não encontrado.")
    return grupo


_NOME_EM_USO = "Já existe um grupo com este nome."


async def create_group(request):
    core = request.app.state.core
    nome = trim((await body(request, NAME)).name)
    try:
        async with core.tx() as con:
            grupo = await con.fetchrow(
                "INSERT INTO account_group (id, name, created_at) VALUES ($1, $2, $3) RETURNING *",
                uuid4(), nome, core.now(),
            )  # fmt: skip
            await log_action(core, con, request.state.admin, "CRIOU GRUPO", None, nome)
    except asyncpg.UniqueViolationError:
        raise conflict(_NOME_EM_USO) from None
    return JsonResponse({"id": grupo["id"], "name": nome, "createdAt": grupo["created_at"], "members": 0}, 201)


async def rename_group(request):
    core = request.app.state.core
    nome = trim((await body(request, NAME)).name)
    try:
        async with core.tx() as con:
            grupo = await _group(con, request)
            await con.execute("UPDATE account_group SET name = $2 WHERE id = $1", grupo["id"], nome)
            await log_action(core, con, request.state.admin, "RENOMEOU GRUPO", None, f"{grupo['name']} → {nome}")
    except asyncpg.UniqueViolationError:
        raise conflict(_NOME_EM_USO) from None
    return Response(status_code=204)


async def delete_group(request):
    """Só o grupo: as contas dele continuam como estão."""
    core = request.app.state.core
    async with core.tx() as con:
        grupo = await _group(con, request)
        await con.execute("DELETE FROM account_group WHERE id = $1", grupo["id"])
        await log_action(core, con, request.state.admin, "EXCLUIU GRUPO", None, grupo["name"])
    return Response(status_code=204)


async def add_members(request):
    core = request.app.state.core
    req = await body(request, MEMBERS)
    async with core.tx() as con:
        grupo = await _group(con, request)
        contas = await _chosen(core, con, req)
        await con.executemany(
            "INSERT INTO account_group_member (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            [(grupo["id"], c) for c in contas],
        )
        await log_action(core, con, request.state.admin, "PÔS NO GRUPO", None, f"{grupo['name']}: {len(contas)} contas")
    return JsonResponse({"added": len(contas)})


async def remove_members(request):
    core = request.app.state.core
    req = await body(request, MEMBERS)
    async with core.tx() as con:
        grupo = await _group(con, request)
        contas = await _chosen(core, con, req)
        await con.execute(
            "DELETE FROM account_group_member WHERE group_id = $1 AND user_id = ANY($2::uuid[])", grupo["id"], contas
        )
        await log_action(
            core, con, request.state.admin, "TIROU DO GRUPO", None, f"{grupo['name']}: {len(contas)} contas"
        )
    return JsonResponse({"removed": len(contas)})


# ---- Registro ----


async def get_log(request):
    core, q = request.app.state.core, request.query_params
    conta = None if blank(q.get("account")) else parse_uuid(q["account"])
    antes = None if blank(q.get("before")) else parse_uuid(q["before"])
    linhas = await core.pool.fetch(
        f"""SELECT l.*, u.email, p.slug FROM admin_log l LEFT JOIN app_user u ON u.id = l.user_id
            LEFT JOIN page p ON p.user_id = l.user_id
            WHERE ($1::uuid IS NULL OR l.user_id = $1)
              AND ($2::uuid IS NULL OR (l.created_at, l.id) < (SELECT created_at, id FROM admin_log WHERE id = $2))
            ORDER BY l.created_at DESC, l.id DESC LIMIT {LOG_PAGE + 1}""",
        conta, antes,
    )  # fmt: skip
    return JsonResponse(
        {
            "entries": [
                {
                    "id": r["id"],
                    "admin": r["admin_email"],
                    "action": r["action"],
                    "detail": r["detail"],
                    "date": r["created_at"],
                    "account": r["user_id"] and {"id": r["user_id"], "email": r["email"], "slug": r["slug"]},
                }
                for r in linhas[:LOG_PAGE]
            ],
            "more": len(linhas) > LOG_PAGE,
        }
    )
