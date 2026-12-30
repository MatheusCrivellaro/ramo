"""Quem entra no painel de admin: conta liberada no servidor, senha e um código enviado por e-mail.

A sessão de admin vive num cookie próprio e vale JUNTO do token normal: um sem o outro não abre nada.
"""

import hashlib
import hmac
import secrets
from datetime import timedelta
from uuid import UUID, uuid4

from starlette.responses import Response

from . import mail, tokens
from .core import user_id
from .errors import ApiError, bad_request, not_found
from .responses import JsonResponse
from .text import blank, trim
from .validation import Schema, Text, body, parse_uuid

COOKIE = "ramo_admin"
COOKIE_PATH = "/api/v1/admin"
SESSION_TTL = timedelta(hours=8)
CODE_TTL = timedelta(minutes=10)
RESEND_AFTER = timedelta(minutes=1)
MAX_ATTEMPTS = 5  # por código
MAX_FAILURES = 20  # seguidos, somando os códigos: daí em diante só o servidor destrava
LOG_DEDUP = timedelta(minutes=10)
NOTICE_EVERY = timedelta(hours=12)

CODE = Schema(code=Text("é obrigatório", max=20, size="é longo demais"))
CODIGO_INVALIDO = "Código errado ou vencido. Confira o e-mail ou peça outro."
TRAVADO = "Foram erros demais. Libere de novo no servidor: python -m ramo.administracao liberar SEU_EMAIL"


def _code_hash(core, dono: UUID, code: str) -> str:
    """Seis números se descobrem por tentativa a partir de um hash comum; com a chave do servidor, não."""
    return hmac.new(core.cfg.jwt_secret.encode(), f"admin:{dono}:{code}".encode(), hashlib.sha256).hexdigest()


# ---- A guarda ----


async def _admin(core, dono: UUID):
    """A conta, se for admin. Para as demais, a mesma resposta de um endereço que não existe."""
    admin = await core.pool.fetchrow(
        "SELECT * FROM app_user WHERE id = $1 AND admin_since IS NOT NULL AND blocked_at IS NULL", dono
    )
    if admin is None:
        raise not_found("Endereço não encontrado.")
    return admin


def guard(handler, *, session: bool = True, act_as: bool = False, action: str | None = None):
    """Envolve toda rota de admin (um teste percorre a tabela de rotas e confere).

    `act_as`: a rota é uma das do painel do dono. A conta vem do endereço e passa a ser a dona do pedido, então o
    handler original funciona sem saber que é um admin. `action`: o que gravar no registro quando der certo.
    """

    async def protegida(request):
        core = request.app.state.core
        admin = await _admin(core, user_id(request))
        if session:
            bruto = request.cookies.get(COOKIE)
            valida = not blank(bruto) and await core.pool.fetchval(
                "SELECT EXISTS (SELECT 1 FROM admin_session WHERE token_hash = $1 AND user_id = $2 AND expires_at > $3)",
                tokens.sha256_hex(bruto), admin["id"], core.now(),
            )  # fmt: skip
            if not valida:
                raise ApiError(403, "Falta o código", "Digite o código enviado por e-mail.", codigo=True)
        request.state.admin = admin
        conta = None
        if act_as:
            conta = parse_uuid(request.path_params["account"])
            if not await core.pool.fetchval("SELECT EXISTS (SELECT 1 FROM app_user WHERE id = $1)", conta):
                raise not_found("Conta não encontrada.")
            request.state.sub = str(conta)
        resposta = await handler(request)
        if action and resposta.status_code < 400:
            campos = ", ".join(getattr(request.state, "campos", []))
            await log_action(core, core.pool, admin, action, conta, campos or None, dedup=LOG_DEDUP)
            if request.method != "GET" and action != "CONFERIU O DOMÍNIO":
                await tell_owner(core, admin, conta)
        return resposta

    protegida.admin_guard = True
    return protegida


async def log_action(
    core, con, admin, action: str, account: UUID | None, detail: str | None = None, dedup: timedelta | None = None
) -> bool:
    """Uma linha no registro. Com `dedup`, uma igual feita há menos tempo que isso vale pelas duas (False)."""
    detail = detail and detail[:500]
    if dedup and await con.fetchval(
        """SELECT EXISTS (SELECT 1 FROM admin_log WHERE admin_email = $1 AND action = $2
             AND user_id IS NOT DISTINCT FROM $3 AND detail IS NOT DISTINCT FROM $4 AND created_at > $5)""",
        admin["email"], action, account, detail, core.now() - dedup,
    ):  # fmt: skip
        return False
    await con.execute(
        """INSERT INTO admin_log (id, admin_email, user_id, action, detail, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)""",
        uuid4(), admin["email"], account, action, detail, core.now(),
    )  # fmt: skip
    return True


async def tell_owner(core, admin, conta: UUID) -> None:
    """Avisa o dono de que a equipe mexeu na conta. Um aviso por meio dia: o editor salva a cada toque."""
    if conta == admin["id"] or not await log_action(core, core.pool, admin, "AVISOU O DONO", conta, dedup=NOTICE_EVERY):
        return
    mail.send(
        core,
        mail.Message(
            await core.pool.fetchval("SELECT email FROM app_user WHERE id = $1", conta),
            "A equipe do Ramo mudou algo na sua conta",
            "Mexemos na sua conta",
            [
                "Nossa equipe fez uma mudança na sua página ou nos dados dela, e pode fazer outras hoje.",
                'Para ver o que mudou, abra Conta no painel e toque em "Baixar meus dados".',
            ],
            "Conferir minha página",
            "/painel",
            note=f"Não pediu, ou algo ficou errado? Escreva para {core.cfg.support_email}.",
        ),
    )


# ---- Entrar e sair ----


async def whoami(request):
    admin = request.state.admin
    return JsonResponse({"email": admin["email"], "displayName": admin["display_name"]})


async def send_code(request):
    """Envia um código. Pedir de novo em menos de um minuto não gera outro."""
    core, admin = request.app.state.core, request.state.admin
    codigo, agora = f"{secrets.randbelow(10**6):06d}", core.now()
    async with core.tx() as con:
        await con.execute("SELECT 1 FROM app_user WHERE id = $1 FOR UPDATE", admin["id"])
        atual = await con.fetchrow("SELECT * FROM admin_code WHERE user_id = $1", admin["id"])
        if atual and atual["failures"] >= MAX_FAILURES:
            raise bad_request(TRAVADO)
        if atual and atual["created_at"] > agora - RESEND_AFTER and atual["expires_at"] > agora:
            return JsonResponse({"sent": False})
        await con.execute(
            """INSERT INTO admin_code (user_id, code_hash, expires_at, created_at) VALUES ($1, $2, $3, $4)
               ON CONFLICT (user_id) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at,
                 created_at = excluded.created_at, attempts = 0""",
            admin["id"], _code_hash(core, admin["id"], codigo), agora + CODE_TTL, agora,
        )  # fmt: skip
    mail.send(
        core,
        mail.Message(
            admin["email"],
            "Seu código para o admin do Ramo",
            "Código de entrada no admin",
            ["Digite este código na tela do admin. Não passe para ninguém."],
            "Abrir o admin",
            "/admin/entrar",
            "senha",
            [
                ("destaque", ("Código", codigo)),
                ("valores", [("Vale por", "10 minutos"), ("Pode ser usado", "uma vez")]),
            ],
            "Não foi você? Alguém tem a sua senha: troque agora, em Conta, no painel.",
            why="sua conta administra o Ramo",
        ),
    )
    return JsonResponse({"sent": True})


async def open_session(request):
    core, admin = request.app.state.core, request.state.admin
    codigo = "".join(trim((await body(request, CODE)).code).split())
    agora, bruto = core.now(), tokens.opaque()
    async with core.tx() as con:
        # A conta travada: a troca de senha que estiver acontecendo derruba também esta sessão.
        dono = await con.fetchrow("SELECT * FROM app_user WHERE id = $1 FOR UPDATE", admin["id"])
        guardado = await con.fetchrow("SELECT * FROM admin_code WHERE user_id = $1", admin["id"])
        serve = (
            dono is not None
            and dono["admin_since"] is not None
            and dono["password_hash"] == admin["password_hash"]
            and guardado is not None
            and guardado["expires_at"] > agora
            and guardado["attempts"] < MAX_ATTEMPTS
            and guardado["failures"] < MAX_FAILURES
        )
        certo = serve and hmac.compare_digest(guardado["code_hash"], _code_hash(core, admin["id"], codigo))
        if certo:
            await con.execute(
                "UPDATE admin_code SET expires_at = $2, failures = 0 WHERE user_id = $1", admin["id"], agora
            )
            await con.execute(
                "INSERT INTO admin_session (id, user_id, token_hash, expires_at, created_at) VALUES ($1, $2, $3, $4, $5)",
                uuid4(), admin["id"], tokens.sha256_hex(bruto), agora + SESSION_TTL, agora,
            )  # fmt: skip
            await log_action(core, con, admin, "ENTROU", None)
        elif serve:
            await con.execute(
                "UPDATE admin_code SET attempts = attempts + 1, failures = failures + 1 WHERE user_id = $1", admin["id"]
            )
    # Fora da transação: a exceção lá dentro desfaria a contagem do erro.
    if not certo:
        raise bad_request(TRAVADO if guardado and guardado["failures"] >= MAX_FAILURES else CODIGO_INVALIDO)
    resposta = Response(status_code=204)
    _cookie(resposta, core.cfg, bruto, int(SESSION_TTL.total_seconds()))
    return resposta


async def close_session(request):
    core = request.app.state.core
    await core.pool.execute("DELETE FROM admin_session WHERE user_id = $1", request.state.admin["id"])
    resposta = Response(status_code=204)
    _cookie(resposta, core.cfg, "", 0)
    return resposta


def _cookie(resposta, cfg, valor: str, max_age: int) -> None:
    partes = [f"{COOKIE}={valor}", f"Path={COOKIE_PATH}", f"Max-Age={max_age}"]
    partes += ["Secure"] * cfg.cookie_secure + ["HttpOnly", "SameSite=Strict"]
    resposta.headers.append("set-cookie", "; ".join(partes))
