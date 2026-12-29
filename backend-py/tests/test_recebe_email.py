"""Encaminhamento de ajuda@ramo.bio (deploy/email/encaminha.py), que roda fora da API."""

import importlib.util
from email import message_from_bytes, policy
from pathlib import Path

ARQUIVO = Path(__file__).parents[2] / "deploy/email/encaminha.py"
spec = importlib.util.spec_from_file_location("encaminha", ARQUIVO)
encaminha = importlib.util.module_from_spec(spec)
spec.loader.exec_module(encaminha)
CAIXA = "ajuda@ramo.bio"


def prepara(texto: str):
    saida = encaminha.prepara(texto.replace("\n", "\r\n").encode(), CAIXA)
    return saida and message_from_bytes(saida, policy=policy.default)


def test_sai_da_nossa_caixa_e_responde_ao_cliente():
    m = prepara(
        "Return-Path: <x@y.com>\nDKIM-Signature: v=1; a=b\nMessage-ID: <1@loja.com>\nFrom: =?utf-8?q?Jo=C3=A3o?= <joao@loja.com>\n"
        "To: ajuda@ramo.bio\nSubject: =?utf-8?q?D=C3=BAvida?=\nContent-Type: text/plain; charset=utf-8\n\nOlá, tudo bem?\n"
    )
    assert (
        m["From"].addresses[0].addr_spec == CAIXA
        and m["From"].addresses[0].display_name == "João - joao@loja.com (via Ramo)"
    )
    assert m["Reply-To"].addresses[0].addr_spec == "joao@loja.com"
    assert m["Subject"] == "Dúvida" and m["References"] == "<1@loja.com>" and "Olá, tudo bem?" in m.get_content()
    assert m["DKIM-Signature"] is None and m["Return-Path"] is None and m["Message-ID"] is None


def test_respeita_o_reply_to_e_nao_entra_em_laco():
    m = prepara("From: a@b.com\nReply-To: Loja <loja@b.com>\nSubject: oi\n\noi\n")
    assert m["Reply-To"].addresses[0].addr_spec == "loja@b.com" and "a@b.com (via Ramo)" in str(m["From"])
    assert prepara(m.as_string()) is None


def test_remetente_estranho_nao_derruba_nem_injeta_cabecalho():
    assert prepara("Subject: sem remetente\n\noi\n")["From"].addresses[0].addr_spec == CAIXA
    m = prepara("From: =?utf-8?q?a=0D=0ABcc=3A_x=40y=2Ecom?= <a@b.com>\nSubject: oi\n\noi\n")
    assert m["Bcc"] is None and len(m["From"].addresses) == 1
    assert prepara("From: =?nao-existe?q?a?= <a@b.com>\n\noi\n")["Reply-To"] is not None


def test_anexo_passa_inteiro():
    m = prepara(
        'From: a@b.com\nMIME-Version: 1.0\nContent-Type: multipart/mixed; boundary="x"\n\n--x\nContent-Type: text/plain\n\noi\n'
        '--x\nContent-Type: image/png\nContent-Transfer-Encoding: base64\nContent-Disposition: attachment; filename="a.png"\n\niVBORw0KGgo=\n--x--\n'
    )
    assert [a.get_content() for a in m.iter_attachments()] == [b"\x89PNG\r\n\x1a\n"]


def recibo(**v):
    base = {"virusVerdict": "PASS", "spamVerdict": "PASS", "dmarcVerdict": "PASS"} | v
    politica = base.pop("dmarcPolicy", "none")
    return {k: {"status": s} for k, s in base.items()} | {"dmarcPolicy": politica}


def test_so_encaminha_o_que_a_verificacao_aprovou():
    acao = lambda **v: encaminha.decide(recibo(**v))[0]  # noqa: E731
    assert encaminha.decide(recibo()) == ("encaminha", "")
    assert acao(virusVerdict="FAIL") == acao(spamVerdict="FAIL") == "guarda"
    assert (
        acao(dmarcVerdict="FAIL", dmarcPolicy="reject")
        == acao(dmarcVerdict="FAIL", dmarcPolicy="QUARANTINE")
        == "guarda"
    )
    assert acao(virusVerdict="GRAY") == acao(virusVerdict="PROCESSING_FAILED") == "avisa"
    assert encaminha.decide({})[0] == "avisa"
    for sem_prova in ("GRAY", "FAIL", "PROCESSING_FAILED"):
        assert encaminha.decide(recibo(dmarcVerdict=sem_prova)) == ("encaminha", "remetente não confirmado")


def test_remetente_sem_prova_sai_marcado_e_aviso_nao_leva_o_original():
    saida = encaminha.prepara(b"From: Banco <a@banco.com>\r\nSubject: oi\r\n\r\noi", CAIXA, "remetente não confirmado")
    assert "[remetente não confirmado] Banco - a@banco.com (via Ramo)" in str(
        message_from_bytes(saida, policy=policy.default)["From"]
    )
    m = message_from_bytes(encaminha.aviso("abc123", "motivo", CAIXA), policy=policy.default)
    assert "abc123" in m.get_content() and m[encaminha.MARCA] == "1"


def test_spam_sem_resultado_chega_marcado():
    for v in ("GRAY", "PROCESSING_FAILED", None):
        assert encaminha.decide(recibo(spamVerdict=v)) == ("encaminha", "spam não verificado")


def test_nome_do_remetente_nao_esconde_o_aviso_nem_o_endereco():
    def de(nome, extra=""):
        return prepara(f'From: "{nome}" <golpe@x.com>\n{extra}Subject: oi\n\noi\n')["From"].addresses[0].display_name

    assert de("A" * 300) == "A" * 40 + " - golpe@x.com (via Ramo)"
    assert de("suporte@banco.com") == de("Banco (via Ramo)") == "golpe@x.com (via Ramo)"
    assert de("Banco", "Reply-To: outro@y.com\n").startswith("[resposta vai para outro endereço] Banco - golpe@x.com")
    assert encaminha._nome("Ba\u200bn\u202eco") == "Ba n co"


def test_endereco_e_avisos_nao_podem_ser_disfarcados():
    longo = "a" * 60 + "@" + "banco.com." * 12 + "golpe.net"
    assert encaminha._endereco(longo) == "a" * 37 + "...@" + "banco.com." * 12 + "golpe.net"
    for estranho in (
        '"x@banco.com"@y.com',
        "a b@y.com",
        "=?utf-8?q?a?=@y.com",
        "a@b@y.com",
        "a@bánco.com",
        "a" * 255 + "@y.com",
    ):
        assert encaminha._endereco(estranho) == ""
    assert encaminha._nome("=?utf-8?q?=3D=3Futf-8=3Fq=3Fa=3D40b=2Ecom=3F=3D?=") == ""
    saida = encaminha.prepara(b"From: a@b.com\r\nReply-To: c@d.com\r\n\r\noi", CAIXA, "remetente não confirmado")
    nome = message_from_bytes(saida, policy=policy.default)["From"].addresses[0].display_name
    assert nome == "[remetente não confirmado; resposta vai para outro endereço] a@b.com (via Ramo)"
    assert "[endereço estranho]" in str(prepara("From: a@bánco.com\n\noi\n")["From"])
