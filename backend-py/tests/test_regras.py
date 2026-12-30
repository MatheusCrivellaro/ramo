"""Regras puras, sem banco: endereços, horário, Pix, QR, vCard, planilha e e-mail."""

import io
import re
import smtplib
from dataclasses import replace
from datetime import UTC, datetime, time
from decimal import Decimal
from pathlib import Path
from uuid import UUID
from zoneinfo import ZoneInfo

import pytest
import segno
from PIL import Image

from ramo import contacts, db, links, mail, open_now, pix, qr, vcard
from ramo.errors import ApiError
from ramo.scheduler import next_run
from ramo.text import RESERVED_SLUGS, safe_http_url, valid_email, valid_slug

SP = ZoneInfo("America/Sao_Paulo")


# ---- Endereços ----


@pytest.mark.parametrize("slug", "entrar criar painel recursos planos exemplos modelos ajuda admin api ramo".split())
def test_reserva_enderecos_do_site(slug):
    assert slug in RESERVED_SLUGS


def test_endereco_comum_nao_e_reservado():
    assert "padaria-da-ana" not in RESERVED_SLUGS and valid_slug("padaria-da-ana")


def test_lojas_de_exemplo_e_pastas_do_site_sao_reservadas():
    raiz = Path(__file__).parents[2] / "frontend"
    exemplos = re.findall(r"slug: '([a-z0-9-]+)'", (raiz / "src/data/exemplos.ts").read_text(encoding="utf-8"))
    pastas = [p.name for p in (raiz / "public").iterdir() if p.is_dir()]
    assert len(exemplos) == 6 and pastas
    assert {*exemplos, *pastas} <= RESERVED_SLUGS


@pytest.mark.parametrize(
    "url", ["http://example.com", "https://cafejardim.com.br/cardapio", "https://a.com:8443/x?y=1#z"]
)
def test_url_segura(url):
    assert safe_http_url(url)


@pytest.mark.parametrize(
    "url",
    ["javascript:alert(1)", "data:text/html;base64,PHNjcmlwdD4=", "file:///etc/passwd", "mailto:oi@a.com", "/relativo",
     "nao e url", "http://", "", None, "java\nscript:alert(1)", " javascript:alert(1)", "https://a.com:99999/"],
)  # fmt: skip
def test_url_perigosa_ou_quebrada(url):
    assert not safe_http_url(url)


@pytest.mark.parametrize(("email", "vale"), [("a@b.com", True), ("a.b+c@d.com.br", True), ("a@", False), ("a b@c.com", False),
                                             ("a@b..com", False), ("a@b.com\nBcc: x@y.com", False)])  # fmt: skip
def test_email(email, vale):
    assert valid_email(email) is vale


# ---- Aberto agora ----


def _hora(dia, abre, fecha):
    return {"day_of_week": dia, "opens_at": abre, "closes_at": fecha}


QUARTA = datetime(2026, 7, 8, tzinfo=SP)
COMERCIAL = _hora(3, time(8), time(18))


@pytest.mark.parametrize(
    ("hora", "horarios", "aberto", "texto"),
    [
        (10, [COMERCIAL], True, "Aberto · fecha às 18h"),
        (10, [_hora(3, time(8), time(18, 30))], True, "Aberto · fecha às 18h30"),
        (7, [COMERCIAL], False, "Fechado · abre às 8h"),
        (20, [COMERCIAL, _hora(4, time(8), time(18))], False, "Fechado · abre amanhã às 8h"),
        (20, [_hora(6, time(9), time(13))], False, "Fechado · abre sábado às 9h"),
        (12, [], False, "Fechado"),
    ],
)
def test_aberto_agora(hora, horarios, aberto, texto):
    r = open_now.compute(True, "America/Sao_Paulo", horarios, QUARTA.replace(hour=hora))
    assert (r["open"], r["label"]) == (aberto, texto)


def test_aberto_ate_a_meia_noite():
    r = open_now.compute(True, "America/Sao_Paulo", [_hora(3, time(18), time(0))], QUARTA.replace(hour=22))
    assert r["open"] and r["label"].startswith("Aberto")


@pytest.mark.parametrize(
    ("dia", "hora", "aberto", "texto"),
    [
        (0, 23, True, "Aberto · fecha às 2h"),
        (1, 1, True, "Aberto · fecha às 2h"),  # madrugada de quinta ainda é o expediente de quarta
        (1, 2, False, "Fechado · abre quarta às 18h"),
        (0, 1, False, "Fechado · abre às 18h"),
    ],
)
def test_fecha_na_madrugada(dia, hora, aberto, texto):
    r = open_now.compute(
        True, "America/Sao_Paulo", [_hora(3, time(18), time(2))], QUARTA.replace(day=8 + dia, hour=hora)
    )
    assert (r["open"], r["label"]) == (aberto, texto)


def test_madrugada_de_domingo_para_segunda():
    r = open_now.compute(True, "America/Sao_Paulo", [_hora(7, time(18), time(2))], QUARTA.replace(day=6, hour=1))
    assert r["open"]


def test_aberto_o_dia_todo():
    r = open_now.compute(True, "America/Sao_Paulo", [_hora(3, time(0), time(0))], QUARTA.replace(hour=5))
    assert (r["open"], r["label"]) == (True, "Aberto o dia todo")


def test_horario_desligado_nao_tem_texto():
    r = open_now.compute(False, "America/Sao_Paulo", [], QUARTA)
    assert r["enabled"] is False and r["label"] is None


# ---- Pix ----


def test_crc16_do_manual_do_banco_central():
    corpo = (
        "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-426655440000"
        "5204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304"
    )
    assert pix.crc16(corpo) == "1D3D"
    assert re.fullmatch("[0-9A-F]{4}", pix.crc16("ramo"))


def test_pix_sem_valor():
    p = pix.payload("EMAIL", "oi@cafejardim.com.br", "Café Jardim LTDA", None)
    assert p.startswith("000201")
    for trecho in (
        "0014br.gov.bcb.pix",
        "0120oi@cafejardim.com.br",
        "52040000",
        "53039865802BR",
        "6006BRASIL",
        "62070503***",
    ):
        assert trecho in p
    assert p[:-4].endswith("6304") and p.endswith(pix.crc16(p[:-4]))


@pytest.mark.parametrize(
    ("tipo", "chave", "nome", "valor", "trecho"),
    [
        ("EMAIL", "oi@x.com", "Loja", Decimal("12.5"), "540512.50"),
        ("EMAIL", "oi@x.com", "Açougue São João da Esquina do Bairro", None, "5925Acougue Sao Joao da Esqui"),
        ("EMAIL", "oi@x.com", "  ", None, "5904RAMO"),
        ("CNPJ", "12.345.678/0001-90", "Loja", None, "011412345678000190"),
        ("TELEFONE", "(11) 99999-0000", "Loja", None, "0114+5511999990000"),
        ("TELEFONE", "+5511999990000", "Loja", None, "0114+5511999990000"),
        ("TELEFONE", "011 99999-0000", "Loja", None, "0114+5511999990000"),
        ("TELEFONE", "0055 11 99999-0000", "Loja", None, "0114+5511999990000"),
        ("TELEFONE", "(55) 99999-0000", "Loja", None, "0114+5555999990000"),
    ],
)
def test_pix_monta_os_campos(tipo, chave, nome, valor, trecho):
    assert trecho in pix.payload(tipo, chave, nome, valor)


@pytest.mark.parametrize("chave", ["119", "+351 912 345 678", "0000000000000", "9999-0000"])
def test_pix_recusa_telefone_de_fora_ou_incompleto(chave):
    with pytest.raises(ApiError, match="não confere"):
        pix.validate_key("TELEFONE", chave)


# ---- QR ----


def _modulos(img: Image.Image) -> list[list[bool]]:
    escuros = img.convert("L").point(lambda v: 255 if v < 128 else 0)
    x0, y0, x1, _ = escuros.getbbox()
    n = next(n for n in range(21, 178, 4) if (x1 - x0) % n == 0 and (x1 - x0) // n == 512 // (n + 4))
    k = (x1 - x0) // n
    return [
        [bool(escuros.getpixel((x0 + c * k + k // 2, y0 + linha * k + k // 2))) for c in range(n)] for linha in range(n)
    ]


def test_qr_em_png_tem_o_conteudo_certo():
    url = "http://localhost:5173/cafejardim?o=qr"
    img = Image.open(io.BytesIO(qr.png(url)))
    assert img.size == (512, 512)
    esperado = segno.make(url, error="m", micro=False, boost_error=False, encoding="utf-8", eci=True).matrix
    assert _modulos(img) == [[bool(m) for m in linha] for linha in esperado]


def test_qr_em_svg_desenha_o_mesmo_que_o_png():
    texto = "https://ramo.bio/pão?o=qr"
    img = Image.new("L", (512, 512), 255)
    svg = qr.svg(texto)
    for x, y, w, h in re.findall(r"M(\d+) (\d+)h(\d+)v(\d+)", svg):
        img.paste(0, (int(x), int(y), int(x) + int(w), int(y) + int(h)))
    assert _modulos(img) == _modulos(Image.open(io.BytesIO(qr.png(texto))))
    assert len(svg) < 60_000 and "pão" not in svg


# ---- vCard, planilha, trava e e-mail ----


def test_vcard_nao_deixa_criar_campos_novos():
    v = vcard.build("Café; Jardim, SA\nX-EVIL:1", "999\rX-EVIL:1", "a@b.com", "https://ramo.bio/cafe")
    assert all("\r" not in linha and "\n" not in linha for linha in v.split("\r\n"))
    assert "FN:Café\\; Jardim\\, SA\\nX-EVIL:1" in v and "\r\nX-EVIL" not in v


@pytest.mark.parametrize(
    ("valor", "campo"),
    [("João; o Fiel", '"João; o Fiel"'), ('a"b', '"a""b"'), ("=1+1", "'=1+1"), ("+55", "'+55"), ("-1", "'-1"),
     ("@x", "'@x"), ("\tx", "'\tx"), ('=H("a;b")', '"\'=H(""a;b"")"'), (None, ""), ("Ana", "Ana")],
)  # fmt: skip
def test_campo_da_planilha(valor, campo):
    assert contacts.csv_field(valor) == campo


def test_codigo_da_trava_tem_sal_da_pagina():
    a, b = UUID(int=1), UUID(int=2)
    guardado = links.lock_hash(a, "cupom10")
    assert re.fullmatch("[0-9a-f]{64}", guardado) and guardado != links.lock_hash(b, "cupom10")
    assert links.lock_matches(a, "cupom10", guardado) and links.lock_matches(a, "  cupom10  ", guardado)
    assert not links.lock_matches(a, "errado", guardado)
    assert not links.lock_matches(a, None, guardado) and not links.lock_matches(a, "cupom10", None)


def test_email_escapa_o_que_a_pessoa_escreveu():
    m = mail.Message("a@b.com", "s", "<b>oi</b>", ["<script>x</script>\nlinha"], "Abrir", "/painel")
    corpo = mail.render_html(m, 'https://ramo.bio/painel?"x')
    assert "<script>" not in corpo and "<b>oi" not in corpo and "&lt;script&gt;x&lt;/script&gt;<br>linha" in corpo
    assert 'href="https://ramo.bio/painel?&quot;x"' in corpo


def test_blocos_do_email_escapam_e_saem_tambem_em_texto():
    x = "<i>x</i>"
    blocos = [("destaque", (x, x)), ("passos", [(x, x)]), ("valores", [(x, x)]), ("numeros", [(3, x)]), ("itens", [x])]
    m = mail.Message("a@b.com", x, x, [x], x, "/", "senha", blocos, x)
    corpo = mail.render_html(m, "https://ramo.bio/")
    assert "<i>" not in corpo and corpo.count("&lt;i&gt;x&lt;/i&gt;") == 14
    texto = mail.render_text(m, "https://ramo.bio/")
    assert f"1. {x}: {x}" in texto and f"3 {x}" in texto and f"- {x}" in texto and "https://ramo.bio/" in texto


def test_email_leva_a_ilustracao_dentro(cfg, monkeypatch):

    from unittest.mock import MagicMock

    servidor = MagicMock()
    monkeypatch.setattr(smtplib, "SMTP", servidor)
    for arte in sorted(p.stem for p in mail.ARTES.glob("*.jpg")):
        m = mail.Message("a@b.com", "s", "t", [], "b", "/", arte)
        mail._smtp(cfg, m, "texto", mail.render_html(m, "https://ramo.bio/"))
        enviado = servidor.return_value.__enter__.return_value.send_message.call_args[0][0]
        assert [p.get_content_type() for p in enviado.walk()] == [
            "multipart/alternative", "text/plain", "multipart/related", "text/html", "image/jpeg",
        ]  # fmt: skip
        imagem = list(enviado.walk())[-1]
        assert imagem["Content-ID"] == "<arte>" and imagem.get_content_disposition() == "inline"
        assert len(enviado.as_bytes()) < 200_000


def test_envio_de_email_exige_tls(cfg, monkeypatch):
    """O servidor falso não oferece STARTTLS: nada pode sair, nem a senha."""

    passos = []

    class Falso:
        def __init__(self, *_, **__): ...
        def __enter__(self):
            return self

        def __exit__(self, *_): ...
        def starttls(self, context):
            assert context.check_hostname
            raise smtplib.SMTPNotSupportedError("sem TLS")

        def login(self, *_):
            passos.append("login")

        def send_message(self, *_):
            passos.append("envio")

    monkeypatch.setattr(smtplib, "SMTP", Falso)
    with pytest.raises(smtplib.SMTPNotSupportedError):
        mail._smtp(cfg, mail.Message("a@b.com", "s", "t", [], "b", "/"), "texto", "<p>")
    assert passos == []


@pytest.mark.parametrize(
    ("falhas", "tentativas"),
    [
        ([ConnectionRefusedError()], 2),
        ([smtplib.SMTPResponseException(451, b"volte depois")] * 5, 3),
        ([smtplib.SMTPAuthenticationError(535, b"senha")], 1),
        ([smtplib.SMTPNotSupportedError("sem TLS")], 1),
        ([mail.SemConfirmacao()], 1),
    ],
)
async def test_email_insiste_so_no_que_passa_sozinho(cfg, monkeypatch, falhas, tentativas):
    feitas = []

    def falso(*_):
        feitas.append(1)
        if len(feitas) <= len(falhas):
            raise falhas[len(feitas) - 1]

    monkeypatch.setattr(mail, "_smtp", falso)
    monkeypatch.setattr(mail, "ESPERAS", (0, 0))
    cfg = replace(cfg, mail_enabled=True)
    await mail._enviar(cfg, mail.Message("a@b.com", "s", "t", [], "b", "/"))
    assert len(feitas) == tentativas


# ---- Agenda e migrations ----


def test_proxima_vez_no_horario_de_sao_paulo():
    segunda_cedo = datetime(2026, 12, 21, 10, 59, tzinfo=UTC)  # 7h59 em São Paulo
    assert next_run(segunda_cedo, 8, weekday=0) == datetime(2026, 12, 21, 11, tzinfo=UTC)
    assert next_run(segunda_cedo.replace(hour=11), 8, weekday=0) == datetime(2026, 12, 28, 11, tzinfo=UTC)
    assert next_run(segunda_cedo, 3) == datetime(2026, 12, 22, 6, tzinfo=UTC)


def test_migrations_sao_as_mesmas_do_java():
    """Enquanto as duas versões existirem, o schema tem de ser um só."""
    java = db.MIGRACOES.parent.parent / "backend/src/main/resources/db/migration"
    if not java.exists():
        pytest.skip("a versão em Java já saiu do repositório")
    ler = lambda pasta: {a.name: a.read_text("utf-8").split() for a in pasta.glob("*.sql")}  # noqa: E731
    assert ler(db.MIGRACOES) == ler(java)


async def test_migrar_de_novo_nao_faz_nada(pool):
    assert await db.migrate(pool) == 0


async def test_migration_alterada_depois_de_aplicada_impede_a_subida(pool, monkeypatch):
    mexida = [(v, nome, sql + "\n-- mexi") for v, nome, sql in db.migrations()]
    monkeypatch.setattr(db, "migrations", lambda: mexida)
    with pytest.raises(RuntimeError, match="mudou depois de aplicada"):
        await db.migrate(pool)


async def test_banco_criado_pelo_flyway_e_adotado(pool):
    async with pool.acquire() as con:
        async with con.transaction():
            await con.execute("CREATE TEMP TABLE flyway_schema_history (version varchar(50), success boolean)")
            await con.executemany(
                "INSERT INTO flyway_schema_history VALUES ($1, true)", [(str(v),) for v in range(1, 17)]
            )
            await con.execute("DELETE FROM schema_migracao")
            assert set(await db._herdar_do_flyway(con)) == set(range(1, 17))
            await con.execute("DROP TABLE flyway_schema_history")


def test_config_dsn():
    assert db.dsn("jdbc:postgresql://db:5432/ramo") == "postgresql://db:5432/ramo"
