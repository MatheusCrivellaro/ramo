"""Cadastro, login, rotação de sessão e senha. As corridas são provocadas com transações abertas de propósito."""

import asyncio
from datetime import timedelta
from uuid import uuid4

import jwt
import pytest
from conftest import SEGREDO, SENHA, Api, agora, entrar

from ramo import auth, tokens

A = "/api/v1/auth"


async def sessao(core, email, senha=SENHA) -> str:
    """Token de renovação de uma entrada nova."""
    r = await Api(core)("POST", f"{A}/login", {"email": email, "password": senha}, espera=200)
    return r.cookies["ramo_refresh"]


async def renovar(core, token, espera=200):
    return await Api(core)("POST", f"{A}/refresh", espera=espera, headers={"Cookie": f"ramo_refresh={token}"})


async def ativos(core, user_id) -> int:
    return await core.pool.fetchval("SELECT count(*) FROM refresh_token WHERE user_id = $1 AND NOT revoked", user_id)


async def test_cadastro_login_e_renovacao(core, criar_conta):
    conta = await criar_conta("mariadoces", "Maria Doces")
    eu = (await conta("GET", "/api/v1/me", espera=200)).json()
    assert eu["slug"] == "mariadoces" and eu["plan"] == "GRATIS"
    entrada = await Api(core)("POST", f"{A}/login", {"email": conta.email, "password": SENHA}, espera=200)
    cookie = entrada.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie and "path=/api/v1/auth" in cookie
    assert "refresh" not in entrada.text
    novo = await renovar(core, entrada.cookies["ramo_refresh"])
    assert novo.json()["accessToken"] and novo.cookies["ramo_refresh"] != entrada.cookies["ramo_refresh"]


async def test_cookie_seguro_em_producao(core, criar_conta):
    conta = await criar_conta()
    core.cfg.cookie_secure = True
    r = await Api(core)("POST", f"{A}/login", {"email": conta.email, "password": SENHA})
    assert "; secure" in r.headers["set-cookie"].lower()


async def test_login_errado_responde_igual_com_ou_sem_conta(core, criar_conta):
    conta = await criar_conta()
    errada = await Api(core)("POST", f"{A}/login", {"email": conta.email, "password": "errada123"}, espera=401)
    sem_conta = await Api(core)("POST", f"{A}/login", {"email": "x@exemplo.com", "password": "errada123"}, espera=401)
    assert errada.json() == sem_conta.json()


async def test_login_sem_conta_tambem_roda_o_bcrypt(core, visitante, monkeypatch):
    conferidos = []
    monkeypatch.setattr(tokens, "check_password", lambda senha, hashed: conferidos.append(hashed) or False)
    await visitante("POST", f"{A}/login", {"email": "ninguem@exemplo.com", "password": "x"}, espera=401)
    assert conferidos == [tokens.DECOY_HASH]


async def test_eu_exige_login(visitante):
    await visitante("GET", "/api/v1/me", espera=401)


async def test_cadastro_recusa_endereco_reservado(visitante):
    dados = {"email": "a@exemplo.com", "password": SENHA, "slug": "painel", "displayName": "A"}
    await visitante("POST", f"{A}/register", dados, espera=400)


async def test_cadastros_iguais_ao_mesmo_tempo_criam_uma_conta(core):
    dados = {"email": "a@exemplo.com", "password": SENHA, "slug": "corrida", "displayName": "A"}
    respostas = await asyncio.gather(*(Api(core)("POST", f"{A}/register", dados) for _ in range(4)))
    codigos = sorted(r.status_code for r in respostas)
    assert codigos[0] == 201 and 201 not in codigos[1:] and 500 not in codigos


async def test_rotacao_liga_o_token_velho_ao_novo(core, criar_conta):
    velho = await sessao(core, (await criar_conta()).email)
    novo = (await renovar(core, velho)).cookies["ramo_refresh"]
    ler = "SELECT * FROM refresh_token WHERE token_hash = $1"
    linha_velha = await core.pool.fetchrow(ler, tokens.sha256_hex(velho))
    linha_nova = await core.pool.fetchrow(ler, tokens.sha256_hex(novo))
    assert linha_velha["revoked"] and linha_velha["replaced_by"] == linha_nova["id"]
    assert not await core.pool.fetchval("SELECT count(*) FROM refresh_token WHERE token_hash IN ($1, $2)", velho, novo)


async def test_reuso_derruba_todas_as_sessoes(core, criar_conta):
    conta = await criar_conta()
    velho, outra = await sessao(core, conta.email), await sessao(core, conta.email)
    novo = (await renovar(core, velho)).cookies["ramo_refresh"]
    await core.pool.execute("UPDATE refresh_token SET rotated_at = rotated_at - interval '1 minute'")
    await renovar(core, velho, espera=401)
    assert await ativos(core, conta.id) == 0
    await renovar(core, novo, espera=401)
    await renovar(core, outra, espera=401)


async def test_corrida_entre_abas_nao_derruba_a_sessao(core, criar_conta):
    conta = await criar_conta()
    token = await sessao(core, conta.email)
    cabecalho = {"Cookie": f"ramo_refresh={token}"}
    respostas = await asyncio.gather(*(Api(core)("POST", f"{A}/refresh", headers=cabecalho) for _ in range(5)))
    assert sorted(r.status_code for r in respostas) == [200, 401, 401, 401, 401]
    vencedor = next(r for r in respostas if r.status_code == 200)
    await renovar(core, vencedor.cookies["ramo_refresh"])


async def test_token_vencido_nao_renova(core, criar_conta):
    conta = await criar_conta()
    token = await sessao(core, conta.email)
    await core.pool.execute("UPDATE refresh_token SET expires_at = $1", agora() - timedelta(seconds=1))
    await renovar(core, token, espera=401)


async def test_sair_encerra_a_sessao_e_o_substituto_dela(core, criar_conta):
    conta = await criar_conta()
    velho = await sessao(core, conta.email)
    novo = (await renovar(core, velho)).cookies["ramo_refresh"]
    r = await Api(core)("POST", f"{A}/logout", espera=204, headers={"Cookie": f"ramo_refresh={velho}"})
    assert "max-age=0" in r.headers["set-cookie"].lower()
    await renovar(core, novo, espera=401)


# ---- Emissão e revogação ao mesmo tempo ----


async def espera_travada(core, tarefa) -> None:
    """Volta quando `tarefa` está parada numa trava do banco."""
    for _ in range(200):
        assert not tarefa.done(), "deveria esperar a trava da conta"
        if await core.pool.fetchval(
            "SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND datname = current_database()"
        ):
            return
        await asyncio.sleep(0.02)
    raise AssertionError("ninguém esperou a trava")


async def test_login_durante_a_troca_de_senha_nao_deixa_sessao(core, criar_conta):
    """O login confere a senha antiga, e a troca termina antes de ele emitir a sessão."""
    conta = await criar_conta()
    nova = await core.hash_password("novasenha456")
    async with core.tx() as con:
        await auth.lock_user(con, conta.id)
        pedido = {"email": conta.email, "password": SENHA}
        entrada = asyncio.create_task(Api(core)("POST", f"{A}/login", pedido))
        await espera_travada(core, entrada)
        await auth._set_password(core, con, conta.id, nova)
    assert (await entrada).status_code == 401
    assert await ativos(core, conta.id) == 0


async def test_renovacao_durante_a_troca_de_senha_nao_deixa_sessao(core, criar_conta):
    conta = await criar_conta()
    token = await sessao(core, conta.email)
    async with core.tx() as con:
        await auth.lock_user(con, conta.id)
        renovacao = asyncio.create_task(auth.rotate(core, token))
        await espera_travada(core, renovacao)
        await auth._set_password(core, con, conta.id, "outro-hash")
    assert await renovacao is None
    assert await ativos(core, conta.id) == 0


async def test_troca_de_senha_espera_a_renovacao_e_revoga_o_que_ela_emitiu(core, criar_conta):
    conta = await criar_conta()
    async with core.tx() as con:
        user = await auth.lock_user(con, conta.id)
        troca = asyncio.create_task(auth.change_password(core, conta.id, SENHA, "novasenha456"))
        await espera_travada(core, troca)
        await auth._issue(core, con, user)
    await troca
    assert await ativos(core, conta.id) == 0


async def test_pedido_de_link_durante_a_troca_de_senha_espera(core, criar_conta):
    conta = await criar_conta()
    async with core.tx() as con:
        await auth.lock_user(con, conta.id)
        pedido = asyncio.create_task(auth.request_reset(core, conta.email))
        await espera_travada(core, pedido)
    await pedido


async def test_renovar_trocar_senha_e_reusar_ao_mesmo_tempo_nao_trava_o_banco(core, criar_conta):
    """Todos travam a conta primeiro, então não há impasse; no fim nenhuma sessão antiga sobrevive."""
    conta = await criar_conta()
    abertas = [await sessao(core, conta.email) for _ in range(6)]
    await asyncio.gather(
        *(auth.rotate(core, t) for t in abertas * 2),
        auth.change_password(core, conta.id, SENHA, "novasenha456"),
        auth.end_session(core, abertas[0]),
    )
    assert await ativos(core, conta.id) == 0


# ---- Senha ----


async def test_esqueci_a_senha(core, criar_conta, visitante):
    conta = await criar_conta()
    await core.drain()
    core.mails.clear()
    await visitante("POST", f"{A}/forgot", {"email": "ninguem@exemplo.com"}, espera=202)
    await core.drain()
    assert core.mails == []
    await visitante("POST", f"{A}/forgot", {"email": conta.email}, espera=202)
    await core.drain()
    pedido = {"token": core.mails[-1].button_path.removeprefix("/redefinir#"), "password": "novasenha456"}
    await visitante("POST", f"{A}/reset", pedido, espera=204)
    await visitante("POST", f"{A}/reset", pedido, espera=400)
    assert await entrar(conta, conta.email) is None
    assert await entrar(conta, conta.email, "novasenha456")


async def test_o_mesmo_link_usado_ao_mesmo_tempo_vale_uma_vez(core, criar_conta, visitante):
    conta = await criar_conta()
    await auth.request_reset(core, conta.email)
    await core.drain()
    token = core.mails[-1].button_path.removeprefix("/redefinir#")
    pedidos = [{"token": token, "password": f"novasenha{i}"} for i in range(3)]
    respostas = await asyncio.gather(*(Api(core)("POST", f"{A}/reset", p) for p in pedidos))
    assert sorted(r.status_code for r in respostas) == [204, 400, 400]


async def test_trocar_a_senha_derruba_links_de_recuperacao_e_sessoes(core, criar_conta, visitante):
    conta = await criar_conta()
    await auth.request_reset(core, conta.email)
    await core.drain()
    token = core.mails[-1].button_path.removeprefix("/redefinir#")
    troca = {"currentPassword": SENHA, "newPassword": "novasenha456"}
    await conta("POST", "/api/v1/my/account/password", troca | {"currentPassword": "errada"}, espera=400)
    await conta("POST", "/api/v1/my/account/password", troca, espera=204)
    await visitante("POST", f"{A}/reset", {"token": token, "password": "invasor789"}, espera=400)
    assert await ativos(core, conta.id) == 0


async def test_limpeza_apaga_so_o_que_venceu_ha_mais_de_trinta_dias(core, criar_conta):
    conta = await criar_conta()
    await core.pool.execute("DELETE FROM refresh_token")
    for dias in (31, 29, -1):
        await core.pool.execute(
            "INSERT INTO refresh_token (id, user_id, token_hash, expires_at, created_at) VALUES ($1, $2, $3, $4, $4)",
            uuid4(), conta.id, str(dias), agora() - timedelta(days=dias),
        )  # fmt: skip
    assert await auth.purge_expired(core) == 1
    restam = await core.pool.fetch("SELECT token_hash FROM refresh_token")
    assert {r["token_hash"] for r in restam} == {"29", "-1"}


# ---- Token de acesso ----


def _jwt(user_id, segredo=SEGREDO, algoritmo="HS256", **muda) -> str:
    instante = int(agora().timestamp())
    corpo = {"iss": "ramo", "sub": str(user_id), "iat": instante, "exp": instante + 900} | muda
    return jwt.encode({k: v for k, v in corpo.items() if v is not None}, segredo, algoritmo)


async def test_token_de_acesso_certo_e_aceito(core, criar_conta):
    conta = await criar_conta()
    await Api(core, _jwt(conta.id))("GET", "/api/v1/me", espera=200)


@pytest.mark.parametrize(
    "muda",
    [{"iss": "outro"}, {"iss": None}, {"exp": 1}, {"exp": None}, {"segredo": "x" * 40}, {"algoritmo": "HS512"}],
    ids=str,
)
async def test_token_de_acesso_errado_e_recusado(core, criar_conta, muda):
    conta = await criar_conta()
    await Api(core, _jwt(conta.id, **muda))("GET", "/api/v1/me", espera=401)


async def test_token_sem_assinatura_e_recusado(core, criar_conta):
    conta = await criar_conta()
    await Api(core, _jwt(conta.id, segredo="", algoritmo="none"))("GET", "/api/v1/me", espera=401)
