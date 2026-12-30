"""Cadastro, entrada, sessão e senha."""

import time
from datetime import timedelta
from email.utils import formatdate
from uuid import UUID, uuid4

import asyncpg
from starlette.responses import Response

from . import legal, mail, tokens
from .errors import bad_request, conflict, forbidden, unauthorized
from .responses import JsonResponse
from .text import RESERVED_SLUGS, SLUG, blank, trim, valid_slug
from .validation import Schema, Text, body

COOKIE = "ramo_refresh"
COOKIE_PATH = "/api/v1/auth"
RACE_WINDOW = timedelta(seconds=20)
RESET_TTL = timedelta(minutes=60)

SESSAO_EXPIRADA = "Sessão expirada. Entre novamente."


class Password(Text):
    """Senha nova. O BCrypt ignora o que passa de 72 bytes: recusamos em vez de cortar em silêncio."""

    def __init__(self):
        super().__init__("é obrigatória", min=8, max=100, size="deve ter entre 8 e 100 caracteres")

    def check(self, value, path, errors):
        super().check(value, path, errors)
        if value and len(value) <= 100 and len(value.encode()) > 72:
            errors.append(f"{path}: é longa demais. Use até 72 letras, números e símbolos sem acento")


REGISTER = Schema(
    email=Text("é obrigatório", max=254, size="é longo demais", email=True),
    password=Password(),
    slug=Text(
        "é obrigatório",
        pattern=SLUG.pattern,
        message="deve ter de 3 a 30 caracteres: letras minúsculas, números e hífen",
    ),
    displayName=Text("é obrigatório", max=80, size="é longo demais"),
    termsVersion=Text(max=10),
)
LOGIN = Schema(email=Text("é obrigatório"), password=Text("é obrigatória"))
FORGOT = Schema(email=Text("é obrigatório", max=254, size="é longo demais"))
RESET = Schema(token=Text("é obrigatório", max=100, size="é longo demais"), password=Password())


# ---- Rotas ----


async def register(request):
    req = await body(request, REGISTER)
    legal.check_version(req.termsVersion)
    user_id = await create_account(
        request.app.state.core, req.email, req.password, req.slug, req.displayName, request.state.ip
    )
    return JsonResponse({"id": user_id, "slug": req.slug}, 201)


async def login(request):
    core = request.app.state.core
    req = await body(request, LOGIN)
    async with core.pool.acquire() as con:
        user = await find_by_email(con, req.email)
    # O BCrypt roda sempre, com ou sem conta: o tempo de resposta não revela quem existe.
    if not await core.check_password(req.password, user["password_hash"] if user else None):
        raise unauthorized("E-mail ou senha inválidos.")
    async with core.tx() as con:
        atual = await lock_user(con, user["id"])
        # O BCrypt demora: se a senha mudou enquanto ele rodava, esta entrada já não vale.
        if atual is None or atual["password_hash"] != user["password_hash"]:
            raise unauthorized("E-mail ou senha inválidos.")
        if atual["blocked_at"] is not None:  # só quem acertou a senha fica sabendo
            raise forbidden(
                f"Sua conta está bloqueada. Para entender ou contestar, escreva para {core.cfg.support_email}."
            )
        sessao = await _issue(core, con, atual)
    return _com_sessao(core.cfg, sessao)


async def refresh(request):
    core = request.app.state.core
    sessao = await rotate(core, request.cookies.get(COOKIE))
    if sessao is None:
        raise unauthorized(SESSAO_EXPIRADA)
    return _com_sessao(core.cfg, sessao)


async def logout(request):
    core = request.app.state.core
    bruto = request.cookies.get(COOKIE)
    if not blank(bruto):
        await end_session(core, bruto)
    resposta = Response(status_code=204)
    _cookie(resposta, core.cfg, "", 0)
    return resposta


async def forgot(request):
    req = await body(request, FORGOT)
    await request_reset(request.app.state.core, req.email)
    return Response(status_code=202)  # sempre igual, exista a conta ou não


async def reset(request):
    req = await body(request, RESET)
    await reset_password(request.app.state.core, req.token, req.password)
    return Response(status_code=204)


def _cookie(resposta, cfg, valor: str, max_age: int) -> None:
    expira = formatdate(time.time() + max_age if max_age else 0, usegmt=True)
    partes = [f"{COOKIE}={valor}", f"Path={COOKIE_PATH}", f"Max-Age={max_age}", f"Expires={expira}"]
    partes += ["Secure"] * cfg.cookie_secure + ["HttpOnly", "SameSite=Strict"]
    resposta.headers.append("set-cookie", "; ".join(partes))


def _com_sessao(cfg, sessao: tuple[str, str]):
    acesso, renovacao = sessao
    resposta = JsonResponse({"accessToken": acesso, "expiresIn": cfg.access_ttl})
    _cookie(resposta, cfg, renovacao, cfg.refresh_ttl)
    return resposta


# ---- Conta ----


async def find_by_email(con, email: str):
    # Gravado sempre em minúsculas (create_account), o que deixa a busca usar o índice.
    return await con.fetchrow("SELECT * FROM app_user WHERE email = $1", email.lower())


async def slug_taken(con, slug: str) -> bool:
    """Em uso por uma página, ou bloqueado: era de uma página suspensa cuja conta foi excluída."""
    return await con.fetchval(
        """SELECT EXISTS (SELECT 1 FROM page WHERE slug = $1)
               OR EXISTS (SELECT 1 FROM blocked_slug WHERE slug = $1)""",
        slug,
    )


async def create_account(core, email: str, password: str, slug: str, display_name: str, ip: str | None = None) -> UUID:
    if not valid_slug(slug) or slug in RESERVED_SLUGS:
        raise bad_request("Este endereço não está disponível.")
    slug_em_uso = conflict("Este endereço (slug) já está em uso.")
    # Genérico de propósito: não confirma que o e-mail tem conta.
    email_em_uso = conflict("Não foi possível concluir o cadastro com estes dados.")
    async with core.pool.acquire() as con:
        if await slug_taken(con, slug):
            raise slug_em_uso
        if await find_by_email(con, email):
            raise email_em_uso
    hashed = await core.hash_password(password)
    try:
        async with core.tx() as con:
            user_id = await insert_user(core, con, email.lower(), hashed, display_name)
            await insert_page(core, con, user_id, slug, display_name)
            await legal.record(core, con, user_id, "CADASTRO", ip)
    except asyncpg.UniqueViolationError as e:  # dois cadastros iguais ao mesmo tempo
        raise (slug_em_uso if e.constraint_name == "uq_page_slug" else email_em_uso) from None
    mail.send(
        core,
        mail.Message(
            email.lower(),
            "Sua página no Ramo está criada",
            f"Boas-vindas ao Ramo, {display_name}",
            ["Sua página está criada. Por enquanto só você vê; ela abre para os clientes quando você puser no ar."],
            "Continuar minha página",
            "/painel",
            "boas-vindas",
            [
                ("destaque", ("O endereço da sua página", f"{core.cfg.base_sem_protocolo}/{slug}")),
                (
                    "passos",
                    [
                        ("Coloque o que o cliente procura", "WhatsApp, produtos, endereço e horário."),
                        ("Deixe com a sua cara", "Foto, cores e letra do seu negócio."),
                        ("Ponha no ar", "Depois é só colar o endereço na bio do Instagram."),
                    ],
                ),
            ],
        ),
    )
    return user_id


async def insert_user(core, con, email: str, hashed: str, display_name: str) -> UUID:
    user_id, agora = uuid4(), core.now()
    await con.execute(
        """INSERT INTO app_user (id, email, password_hash, display_name, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $5)""",
        user_id, email, hashed, display_name, agora,
    )  # fmt: skip
    return user_id


async def insert_page(core, con, user_id: UUID, slug: str, display_name: str, accent: str = "#2340E0") -> UUID:
    page_id = uuid4()
    await con.execute(
        """INSERT INTO page (id, user_id, slug, display_name, theme_preset, theme_accent_color, theme_font_pair,
                             theme_living, created_at, updated_at)
           VALUES ($1, $2, $3, $4, 'vitrine', $5, 'popular', false, $6, $6)""",
        page_id, user_id, slug, display_name, accent, core.now(),
    )  # fmt: skip
    return page_id


# ---- Sessão ----


async def lock_user(con, user_id: UUID):
    """Trava a conta. Quem emite e quem revoga sessão passa por aqui antes de tocar nos tokens, sempre nesta
    ordem: sem isso, uma sessão emitida durante a troca de senha escaparia da revogação."""
    return await con.fetchrow("SELECT * FROM app_user WHERE id = $1 FOR UPDATE", user_id)


async def _issue(core, con, user, token_id: UUID | None = None) -> tuple[str, str]:
    """(token de acesso, token de renovação). Do segundo, o banco guarda só o hash."""
    renovacao, agora = tokens.opaque(), core.now()
    await con.execute(
        "INSERT INTO refresh_token (id, user_id, token_hash, expires_at, created_at) VALUES ($1, $2, $3, $4, $5)",
        token_id or uuid4(), user["id"], tokens.sha256_hex(renovacao),
        agora + timedelta(seconds=core.cfg.refresh_ttl), agora,
    )  # fmt: skip
    return tokens.issue_access(core.cfg.jwt_secret, user["id"], user["email"], core.cfg.access_ttl), renovacao


async def rotate(core, raw: str | None) -> tuple[str, str] | None:
    """Troca o token de renovação por outro. None quando ele não vale.

    Reuso de um token já trocado é sinal de roubo e derruba todas as sessões da conta. Por isso a recusa é um
    retorno, e não uma exceção: a exceção desfaria a transação e, com ela, a revogação.
    """
    if blank(raw):
        return None
    resumo = tokens.sha256_hex(raw)
    async with core.tx() as con:
        dono = await con.fetchval("SELECT user_id FROM refresh_token WHERE token_hash = $1", resumo)
        user = await lock_user(con, dono) if dono else None
        # Lido só agora, com a conta travada: antes da trava ele poderia estar sendo revogado.
        guardado = await con.fetchrow("SELECT * FROM refresh_token WHERE token_hash = $1 FOR UPDATE", resumo)
        if user is None or guardado is None or user["blocked_at"] is not None:
            return None
        agora = core.now()
        if guardado["revoked"] or agora >= guardado["expires_at"]:
            # Trocado há segundos é corrida entre abas, não roubo: só recusa esta chamada.
            corrida = guardado["rotated_at"] is not None and guardado["rotated_at"] > agora - RACE_WINDOW
            if not corrida:
                await revoke_sessions(con, user["id"])
            return None
        novo_id = uuid4()
        sessao = await _issue(core, con, user, novo_id)
        await con.execute(
            "UPDATE refresh_token SET revoked = true, rotated_at = $2, replaced_by = $3 WHERE id = $1",
            guardado["id"], agora, novo_id,
        )  # fmt: skip
        return sessao


async def end_session(core, raw: str) -> None:
    """Sair. Se uma renovação acabou de trocar este token, o substituto sai junto."""
    resumo = tokens.sha256_hex(raw)
    async with core.tx() as con:
        dono = await con.fetchval("SELECT user_id FROM refresh_token WHERE token_hash = $1", resumo)
        if dono and await lock_user(con, dono):
            await con.execute(
                """UPDATE refresh_token SET revoked = true WHERE token_hash = $1
                   OR id = (SELECT replaced_by FROM refresh_token WHERE token_hash = $1)""",
                resumo,
            )
            await con.execute("DELETE FROM admin_session WHERE user_id = $1", dono)


async def revoke_sessions(con, user_id: UUID) -> None:
    """Exige a conta travada por `lock_user` na mesma transação."""
    await con.execute("UPDATE refresh_token SET revoked = true WHERE user_id = $1 AND NOT revoked", user_id)
    await con.execute("DELETE FROM admin_session WHERE user_id = $1", user_id)


# ---- Senha ----


async def request_reset(core, email: str) -> None:
    async with core.tx() as con:
        achado = await find_by_email(con, trim(email))
        # Com a conta travada, um link novo não escapa da troca de senha que está acontecendo.
        user = await lock_user(con, achado["id"]) if achado else None
        if user is None:
            return
        agora = core.now()
        if await con.fetchval(
            "SELECT EXISTS (SELECT 1 FROM password_reset WHERE user_id = $1 AND created_at > $2)",
            user["id"], agora - timedelta(minutes=2),
        ):  # fmt: skip
            return
        await invalidate_resets(con, user["id"])
        bruto = tokens.opaque()
        await con.execute(
            "INSERT INTO password_reset (id, user_id, token_hash, expires_at, created_at) VALUES ($1, $2, $3, $4, $5)",
            uuid4(), user["id"], tokens.sha256_hex(bruto), agora + RESET_TTL, agora,
        )  # fmt: skip
    mail.send(
        core,
        mail.Message(
            user["email"],
            "Crie uma nova senha para o Ramo",
            "Vamos criar uma senha nova",
            ["Recebemos um pedido para trocar a senha da sua conta. Toque no botão e escolha a nova."],
            "Criar nova senha",
            # O token vai no fragmento (#): não chega a servidor, log nem cabeçalho Referer.
            "/redefinir#" + bruto,
            "senha",
            [("valores", [("O link vale por", "1 hora"), ("Pode ser usado", "uma vez")])],
            "Não foi você? Ignore este e-mail: a senha atual continua valendo.",
        ),
    )


async def invalidate_resets(con, user_id: UUID) -> None:
    await con.execute("UPDATE password_reset SET used = true WHERE user_id = $1 AND NOT used", user_id)


async def _set_password(core, con, user_id: UUID, hashed: str) -> None:
    """Grava a senha e encerra tudo que dependia da antiga. Exige a conta travada."""
    await con.execute(
        "UPDATE app_user SET password_hash = $2, updated_at = $3 WHERE id = $1", user_id, hashed, core.now()
    )
    await invalidate_resets(con, user_id)
    await revoke_sessions(con, user_id)


async def reset_password(core, raw_token: str, new_password: str) -> None:
    resumo = tokens.sha256_hex(raw_token)
    link_invalido = bad_request("Este link expirou ou já foi usado. Peça um novo.")
    valido = "token_hash = $1 AND NOT used AND expires_at > $2"
    # Confere antes de gastar CPU com o BCrypt; quem decide é o UPDATE abaixo, que só um pedido vence.
    dono = await core.pool.fetchval(f"SELECT user_id FROM password_reset WHERE {valido}", resumo, core.now())
    if dono is None:
        raise link_invalido
    hashed = await core.hash_password(new_password)
    async with core.tx() as con:
        await lock_user(con, dono)
        user_id = await con.fetchval(
            f"UPDATE password_reset SET used = true WHERE {valido} RETURNING user_id", resumo, core.now()
        )
        if user_id is None:
            raise link_invalido
        await _set_password(core, con, user_id, hashed)


async def require_password(core, user_id: UUID, password: str):
    user = await core.pool.fetchrow("SELECT * FROM app_user WHERE id = $1", user_id)
    if user is None:
        raise unauthorized("Sessão inválida.")
    if not await core.check_password(password, user["password_hash"]):
        raise bad_request("A senha atual não confere.")
    return user


async def change_password(core, user_id: UUID, current: str, new: str) -> None:
    conferido = await require_password(core, user_id, current)
    hashed = await core.hash_password(new)
    async with core.tx() as con:
        user = await lock_user(con, user_id)
        if user is None or user["password_hash"] != conferido["password_hash"]:  # trocada enquanto isso
            raise bad_request("A senha atual não confere.")
        await _set_password(core, con, user_id, hashed)


async def purge_expired(core) -> int:
    """Limpeza diária: tokens vencidos há mais de 30 dias não servem nem para investigar reuso."""
    corte = core.now() - timedelta(days=30)
    await core.pool.execute("DELETE FROM password_reset WHERE expires_at < $1", corte)
    await core.pool.execute("DELETE FROM admin_session WHERE expires_at < $1", core.now())
    # Um ano, como diz a política de privacidade.
    await core.pool.execute("DELETE FROM admin_log WHERE created_at < $1", core.now() - timedelta(days=365))
    feito = await core.pool.execute("DELETE FROM refresh_token WHERE expires_at < $1", corte)
    return int(feito.split()[-1])
