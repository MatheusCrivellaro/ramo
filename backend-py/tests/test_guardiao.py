"""Guardião de links e a proteção contra SSRF."""

import asyncio
from datetime import datetime, timedelta
from uuid import UUID

import pytest
from conftest import dar_plano

from ramo import alerts, guardian, http_client
from ramo.domains import DnsUnavailable
from ramo.plans import Plan
from ramo.text import SAO_PAULO

PUBLICO = "93.184.216.34"


@pytest.fixture
def dns(monkeypatch):
    """Nomes resolvidos por uma tabela; IP escrito na URL vale por ele mesmo."""
    tabela = {}

    async def resolver(host):
        return tabela.get(host, {host} if ":" in host or host.replace(".", "").isdigit() else set())

    monkeypatch.setattr(guardian, "resolve", resolver)
    return tabela


@pytest.mark.parametrize(
    "ip",
    """127.0.0.1 127.9.9.9 0.0.0.0 10.0.0.1 172.16.0.1 192.168.1.1 169.254.169.254 100.64.0.1 192.0.2.1 224.0.0.1
       240.0.0.1 255.255.255.255 ::1 :: fe80::1 fc00::1 fd00:ec2::254 ff02::1 ::ffff:127.0.0.1 ::ffff:10.0.0.1
       2002:7f00:1::1 64:ff9b::7f00:1 2001:0:1::1 ::7f00:1 nao-e-ip""".split(),
)
def test_ip_interno_e_bloqueado(ip):
    assert guardian.blocked_ip(ip)


@pytest.mark.parametrize("ip", [PUBLICO, "8.8.8.8", "2606:4700:4700::1111"])
def test_ip_publico_passa(ip):
    assert not guardian.blocked_ip(ip)


@pytest.mark.parametrize(
    "url",
    ["http://127.0.0.1/", "http://169.254.169.254/latest/meta-data", "http://192.168.0.1", "http://10.0.0.5:8080",
     "http://[::1]/", "http://[::ffff:127.0.0.1]/", "ftp://exemplo.com", "file:///etc/passwd", "gopher://x", "", None,
     "http://interno.exemplo.com", "http://misturado.exemplo.com", "http://nao-resolve.exemplo.com"],
)  # fmt: skip
async def test_endereco_proibido(dns, url):
    dns |= {"interno.exemplo.com": {"10.1.2.3"}, "misturado.exemplo.com": {PUBLICO, "127.0.0.1"}}
    assert await guardian.safe_address(url) is None


async def test_numero_decimal_disfarcado_de_host(dns):
    """2130706433 é 127.0.0.1: o sistema resolve, e o IP resolvido é o que vale."""
    dns["2130706433"] = {"127.0.0.1"}
    assert await guardian.safe_address("http://2130706433/") is None


async def test_conecta_no_ip_que_foi_conferido(core, dns, monkeypatch):
    """DNS rebinding: mesmo que o nome mude depois, a conexão vai para o IP já aprovado."""
    dns["site.exemplo.com"] = {PUBLICO}
    vistos = []

    async def falso(metodo, url, **kw):
        vistos.append((metodo, kw["ip"]))
        dns["site.exemplo.com"] = {"127.0.0.1"}
        return http_client.HttpResponse(405 if metodo == "HEAD" else 200)

    monkeypatch.setattr(http_client, "request", falso)
    assert await guardian.check(core, "http://site.exemplo.com/") == "OK"
    assert vistos == [("HEAD", PUBLICO), ("GET", PUBLICO)]


@pytest.mark.parametrize("codigo", [200, 204, 301, 302, 399, 401, 403, 429, 999])
def test_codigos_vivos(codigo):
    assert guardian.classify(codigo) == "OK"


@pytest.mark.parametrize("codigo", [400, 404, 410, 500, 502, 503])
def test_codigos_quebrados(codigo):
    assert guardian.classify(codigo) == "BROKEN"


async def test_nao_segue_redirecionamento_nem_baixa_o_corpo():
    pedidos = []

    async def atender(leitor, escritor):
        pedidos.append((await leitor.readuntil(b"\r\n\r\n")).split()[1])
        escritor.write(b"HTTP/1.1 302 X\r\nLocation: /segredo\r\nContent-Length: 99999999\r\n\r\ncomeco")
        await escritor.drain()

    servidor = await asyncio.start_server(atender, "127.0.0.1", 0)
    porta = servidor.sockets[0].getsockname()[1]
    r = await http_client.request("GET", f"http://site.exemplo:{porta}/a?b=c", ip="127.0.0.1", read_body=False)
    servidor.close()
    assert r.status == 302 and r.body == b"" and pedidos == [b"/a?b=c"]


@pytest.fixture
def quebrados(monkeypatch):
    async def conferir(core, url):
        return "BROKEN" if "quebrado" in url else "OK"

    monkeypatch.setattr(guardian, "check", conferir)
    monkeypatch.setattr(guardian, "RETRY_AFTER", 0)


async def test_ronda_grava_a_situacao_e_avisa_uma_vez(core, dono, quebrados):
    core.cfg.guardian_enabled = True
    await dar_plano(core, dono.id, Plan.PRO)
    await core.drain()
    core.mails.clear()
    grupo = await dono.grupo()
    await dono.link(grupo, title="Bom", url="https://exemplo.com/bom")
    await dono.link(grupo, title="Cardápio", url="https://exemplo.com/quebrado")
    await dono.link(grupo, title="Aviso", kind="texto", body="sem endereço")
    await guardian.check_all(core)
    saude = (await dono("GET", "/api/v1/my/links/health", espera=200)).json()
    assert [(s["title"], s["status"]) for s in saude] == [("Bom", "OK"), ("Cardápio", "BROKEN")]
    assert all(s["lastCheckedAt"] for s in saude)
    await guardian.check_all(core)
    await core.drain()
    assert [m.subject for m in core.mails] == ["Um link da sua página parou de abrir"]
    assert '"Cardápio"' in core.mails[0].title


async def test_segundo_link_a_quebrar_no_mesmo_dia_e_avisado_no_seguinte(core, dono, quebrados, monkeypatch):
    core.cfg.guardian_enabled = True
    await dar_plano(core, dono.id, Plan.PRO)
    grupo = await dono.grupo()
    await dono.link(grupo, title="Primeiro", url="https://exemplo.com/quebrado")
    await guardian.check_all(core)
    await core.drain()
    core.mails.clear()
    await dono.link(grupo, title="Segundo", url="https://exemplo.com/quebrado2")
    await guardian.check_all(core)
    await core.drain()
    assert core.mails == []
    amanha = core.now() + timedelta(hours=25)
    monkeypatch.setattr(core, "now", lambda: amanha)
    for _ in range(2):
        await guardian.check_all(core)
    await core.drain()
    assert [m.title for m in core.mails] == ['"Segundo" não está abrindo']


async def test_link_que_volta_e_quebra_de_novo_e_avisado_de_novo(core, dono, monkeypatch):
    core.cfg.guardian_enabled = True
    situacao, dia = ["BROKEN"], [core.now()]

    async def conferir(core, url):
        return situacao[0]

    monkeypatch.setattr(guardian, "_check_twice", conferir)
    monkeypatch.setattr(core, "now", lambda: dia[0])
    await dar_plano(core, dono.id, Plan.PRO)
    await dono.link(await dono.grupo())
    await core.drain()
    core.mails.clear()
    for atual in ("BROKEN", "OK", "BROKEN"):
        situacao[0] = atual
        await guardian.check_all(core)
        dia[0] += timedelta(hours=25)
    await core.drain()
    assert len(core.mails) == 2


async def test_link_fora_do_periodo_nao_e_testado(core, dono, quebrados):
    core.cfg.guardian_enabled = True
    await dar_plano(core, dono.id, Plan.PRO)
    link = await dono.link(await dono.grupo(), url="https://exemplo.com/quebrado")
    for coluna, dias in (("publish_at", 1), ("expire_at", -1)):
        await core.pool.execute("UPDATE link SET publish_at = NULL, expire_at = NULL")
        await core.pool.execute(
            f"UPDATE link SET {coluna} = $2 WHERE id = $1", UUID(link["id"]), core.now() + timedelta(days=dias)
        )
        await guardian.check_all(core)
        assert (await dono("GET", "/api/v1/my/links/health")).json()[0]["status"] == "UNCHECKED"


async def test_dns_sem_resposta_ganha_segunda_chance_e_nao_acusa(core, dono, monkeypatch):
    core.cfg.guardian_enabled = True
    monkeypatch.setattr(guardian, "RETRY_AFTER", 0)
    tentativas = []

    async def fora(host):
        tentativas.append(host)
        raise DnsUnavailable(host)

    monkeypatch.setattr(guardian, "resolve", fora)
    await dono.link(await dono.grupo())
    await guardian.check_all(core)
    assert len(tentativas) == 2
    assert (await dono("GET", "/api/v1/my/links/health")).json()[0]["status"] == "UNCHECKED"


@pytest.mark.parametrize(("no_get", "esperado"), [(200, "OK"), (404, "BROKEN")])
async def test_head_recusado_e_conferido_com_get(core, dns, monkeypatch, no_get, esperado):
    dns["site.exemplo.com"] = {PUBLICO}

    async def falso(metodo, url, **kw):
        return http_client.HttpResponse(404 if metodo == "HEAD" else no_get)

    monkeypatch.setattr(http_client, "request", falso)
    assert await guardian.check(core, "https://site.exemplo.com/") == esperado


async def test_plano_gratis_ve_a_saude_mas_nao_recebe_aviso(core, dono, quebrados):
    core.cfg.guardian_enabled = True
    await dono.link(await dono.grupo(), url="https://exemplo.com/quebrado")
    await core.drain()
    core.mails.clear()
    await guardian.check_all(core)
    await core.drain()
    assert core.mails == []


async def test_guardiao_desligado_nao_visita_ninguem(core, dono, quebrados):
    await dono.link(await dono.grupo())
    await guardian.check_all(core)
    assert (await dono("GET", "/api/v1/my/links/health")).json()[0]["status"] == "UNCHECKED"


async def test_resumo_da_semana_so_no_negocios_e_para_quem_quer(core, dono, criar_conta):
    pro = await criar_conta("contapro", plano=Plan.PRO)
    calado = await criar_conta("calado", plano=Plan.NEGOCIOS)
    await calado("PATCH", "/api/v1/me", {"weeklyReport": False}, espera=200)
    await dar_plano(core, dono.id, Plan.NEGOCIOS)
    await core.drain()
    core.mails.clear()
    await alerts.weekly_reports(core)
    await core.drain()
    assert [m.to for m in core.mails] == [dono.email]
    assert core.mails[0].subject == "Sua semana no Ramo: 0 visitas"
    assert pro.email != dono.email


@pytest.mark.parametrize(
    ("dia", "hora", "envia"), [(21, 7, False), (21, 9, True), (22, 20, True), (23, 9, False), (27, 9, False)]
)
async def test_resumo_perdido_num_reinicio_sai_uma_vez(core, dono, monkeypatch, dia, hora, envia):
    await dar_plano(core, dono.id, Plan.NEGOCIOS)
    await core.drain()
    core.mails.clear()
    monkeypatch.setattr(core, "now", lambda: datetime(2026, 12, dia, hora, tzinfo=SAO_PAULO))
    for _ in range(2):
        await alerts.catch_up_weekly(core)
    await core.drain()
    assert [m.paragraphs[0].split(".")[0] for m in core.mails] == ["De 14/12 a 20/12"] * envia


async def test_contato_de_segunda_cedo_fica_para_a_outra_semana(core, dono, monkeypatch):
    await dar_plano(core, dono.id, Plan.NEGOCIOS)
    await core.drain()
    core.mails.clear()
    page = await core.pool.fetchval("SELECT id FROM page WHERE user_id = $1", dono.id)
    for dia, hora in ((14, 0), (20, 23), (21, 7)):
        await core.pool.execute(
            "INSERT INTO contact (id, page_id, name, consent_text, created_at) VALUES (gen_random_uuid(), $1, 'Ana', 'sim', $2)",
            page, datetime(2026, 12, dia, hora, tzinfo=SAO_PAULO),
        )  # fmt: skip
    monkeypatch.setattr(core, "now", lambda: datetime(2026, 12, 21, 8, tzinfo=SAO_PAULO))
    await alerts.weekly_reports(core)
    await core.drain()
    assert (2, "contatos") in core.mails[0].blocks[0][1]


async def test_endereco_trocado_durante_a_ronda_nao_herda_a_situacao_do_antigo(core, dono, monkeypatch):
    core.cfg.guardian_enabled = True
    link = await dono.link(await dono.grupo(), url="https://exemplo.com/quebrado")

    async def troca_no_meio(core, url):
        await core.pool.execute("UPDATE link SET url = 'https://exemplo.com/novo' WHERE id = $1", UUID(link["id"]))
        return "BROKEN"

    monkeypatch.setattr(guardian, "_check_twice", troca_no_meio)
    await guardian.check_all(core)
    saude = (await dono("GET", "/api/v1/my/links/health", espera=200)).json()
    assert saude[0]["status"] == "UNCHECKED"
