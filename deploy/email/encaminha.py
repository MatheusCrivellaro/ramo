"""Recebe o e-mail de ajuda@ramo.bio (SES -> S3 -> esta função na AWS Lambda) e encaminha para a caixa de quem atende.

A cópia original fica 30 dias no S3. Quem responde, responde direto ao cliente (Reply-To).
"""

import os
import re
from email import message_from_bytes, policy
from email.header import decode_header, make_header
from email.message import EmailMessage
from email.utils import formataddr, getaddresses, parseaddr

MARCA = "X-Ramo-Encaminhado"
# Assinaturas e rotas do e-mail original: não valem mais depois da mudança do remetente.
TIRAR = ("Return-Path", "Sender", "DKIM-Signature", "Message-ID", "From", "Reply-To", "Bcc",
         "Return-Receipt-To", "Disposition-Notification-To")  # fmt: skip


def decide(recibo: dict) -> tuple[str, str]:
    """O que fazer com a mensagem, pelo que a Amazon verificou: ("encaminha" | "avisa" | "guarda", motivo).

    Encaminhar vírus, spam ou remetente falsificado enganaria quem atende e sujaria a reputação de envio.
    """
    virus, spam, dmarc = (recibo.get(v, {}).get("status") for v in ("virusVerdict", "spamVerdict", "dmarcVerdict"))
    if virus == "FAIL":
        return "guarda", "vírus"
    if spam == "FAIL":
        return "guarda", "spam"
    if dmarc == "FAIL" and recibo.get("dmarcPolicy", "").lower() in ("reject", "quarantine"):
        return "guarda", "remetente falsificado"
    if virus != "PASS":
        return "avisa", "o antivírus não conseguiu verificar"
    # Sem DMARC aprovado, ninguém garante que o endereço do remetente é verdadeiro.
    if dmarc != "PASS":
        return "encaminha", "remetente não confirmado"
    return "encaminha", "" if spam == "PASS" else "spam não verificado"


def _dominio(endereco: str) -> str:
    return endereco.rpartition("@")[2].lower()


def _endereco(cru: str) -> str:
    """O endereço como será mostrado, ou "" se tiver formato incomum. Se for longo, o domínio nunca é cortado."""
    if len(cru) > 254 or not re.fullmatch(r"[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+", cru) or "=?" in cru:
        return ""
    usuario, _, dominio = cru.rpartition("@")
    return f"{usuario if len(usuario) <= 40 else usuario[:37] + '...'}@{dominio}"


def _nome(cru: str) -> str:
    """Nome de quem escreveu, curto e sem truques: nada invisível, nem outro endereço no lugar do verdadeiro."""
    try:
        nome = str(make_header(decode_header(cru)))
    except (LookupError, UnicodeError, ValueError):
        return ""
    nome = " ".join("".join(c if c.isprintable() else " " for c in nome).split())
    return "" if "@" in nome or "=?" in nome or "via ramo" in nome.lower() else nome.strip("[]() ")[:40]


def prepara(bruto: bytes, caixa: str, alerta: str = "") -> bytes | None:
    """O mesmo e-mail, saindo da nossa caixa e com resposta para quem escreveu. None se já passou por aqui."""
    m = message_from_bytes(bruto, policy=policy.compat32)
    if m[MARCA]:
        return None
    nome, endereco = parseaddr(str(m["From"] or ""))
    resposta = " ".join(str(m["Reply-To"] or m["From"] or "").split())
    alertas = [alerta] if alerta else []
    mostrado = _endereco(endereco)
    if endereco and not mostrado:
        alertas.append("endereço estranho")
    if any(_dominio(e) != _dominio(endereco) for _, e in getaddresses([resposta])):
        alertas.append("resposta vai para outro endereço")
    # O aviso vem antes do nome, que é escolhido por quem escreveu e poderia empurrá-lo para fora da tela.
    exibido = f"[{'; '.join(alertas)}] " if alertas else ""
    exibido += " - ".join(p for p in (_nome(nome), mostrado) if p) or "Sem remetente"
    original = m["Message-ID"]
    for campo in TIRAR:
        del m[campo]
    m["From"] = formataddr((f"{exibido} (via Ramo)", caixa), "utf-8")
    if resposta:
        m["Reply-To"] = resposta
    if original and not m["References"]:
        m["References"] = " ".join(str(original).split())
    m[MARCA] = "1"
    return m.as_bytes()


def aviso(chave: str, motivo: str, caixa: str) -> bytes:
    """Mensagem que não dá para encaminhar com segurança, mas que pode ser de um cliente. Nada do original vai junto."""
    m = EmailMessage()
    m["From"], m["To"], m["Subject"] = formataddr(("Ramo", caixa)), caixa, "Um e-mail ficou retido"
    m[MARCA] = "1"
    m.set_content(
        f"Chegou uma mensagem em {caixa} que não foi encaminhada: {motivo}.\nEla fica guardada por 30 dias no S3: {chave}\n"
    )
    return m.as_bytes()


def handler(evento, _contexto):
    import boto3

    ses = evento["Records"][0]["ses"]
    chave = ses["mail"]["messageId"]
    acao, motivo = decide(ses["receipt"])
    if acao == "guarda":
        print(f"{chave}: guardado no S3 ({motivo})")
        return
    caixa = os.environ["CAIXA"]
    if acao == "avisa":
        pronto = aviso(chave, motivo, caixa)
    else:
        bruto = boto3.client("s3").get_object(Bucket=os.environ["BALDE"], Key=chave)["Body"].read()
        pronto = prepara(bruto, caixa, motivo)
    if pronto is None:
        print(f"{chave}: já encaminhado antes")
        return
    boto3.client("sesv2").send_email(
        FromEmailAddress=caixa,
        Destination={"ToAddresses": [os.environ["DESTINO"]]},
        Content={"Raw": {"Data": pronto}},
    )
    print(f"{chave}: {'aviso enviado' if acao == 'avisa' else 'encaminhado'}")
