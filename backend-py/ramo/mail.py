"""E-mails transacionais. O envio é sempre depois da resposta; falha vira log, nunca erro para a pessoa."""

import asyncio
import html
import logging
from dataclasses import dataclass, field
from pathlib import Path

log = logging.getLogger("ramo.mail")
ESPERAS = (3, 12)  # segundos antes de tentar de novo
ARTES = Path(__file__).parent / "artes_email"


@dataclass
class Message:
    """`art` é a ilustração do topo (ramo/artes_email). Cada bloco é (tipo, conteúdo):
    destaque (rótulo, texto), passos [(título, explicação)], valores [(rótulo, valor)],
    numeros [(número, rótulo)] ou itens [texto]."""

    to: str
    subject: str
    title: str
    paragraphs: list[str]
    button_label: str
    button_path: str
    art: str = "boas-vindas"
    blocks: list[tuple[str, object]] = field(default_factory=list)
    note: str = ""
    why: str = "você tem uma conta no Ramo"
    attachment: tuple[str, bytes] | None = None  # (nome do arquivo, JSON)


def send(core, message: Message) -> None:
    core.background(_enviar(core.cfg, message))


def send_many(core, messages: list[Message]) -> None:
    """Um de cada vez: centenas de conexões juntas fariam o provedor de e-mail recusar todas."""

    async def em_fila():
        for m in messages:
            await _enviar(core.cfg, m)

    core.background(em_fila())


async def _enviar(cfg, m: Message) -> None:
    url = cfg.base + m.button_path
    texto = render_text(m, url, cfg.legal)
    if not cfg.mail_enabled:
        # Só acontece fora de produção: o link de redefinição de senha aparece aqui.
        log.info("E-mail (não enviado) para %s: %s\n%s", m.to, m.subject, texto)
        return
    corpo = render_html(m, url, cfg.legal)
    for espera in (*ESPERAS, None):
        try:
            return await asyncio.to_thread(_smtp, cfg, m, texto, corpo)
        except Exception as e:
            if espera is None or not _passa_sozinho(e):
                return log.error('Falha ao enviar o e-mail "%s": %s', m.subject, type(e).__name__)
        await asyncio.sleep(espera)


class SemConfirmacao(Exception):
    """A conexão caiu com a mensagem já a caminho: pode ter chegado, e repetir mandaria duas."""


def _passa_sozinho(e: Exception) -> bool:
    """Falha de momento: conexão que não abriu ou servidor que pediu para voltar depois (códigos 4xx)."""
    import smtplib

    if isinstance(e, smtplib.SMTPRecipientsRefused):
        return all(400 <= codigo < 500 for codigo, _ in e.recipients.values())
    if isinstance(e, smtplib.SMTPResponseException):
        return 400 <= e.smtp_code < 500
    return isinstance(e, smtplib.SMTPServerDisconnected) or (
        isinstance(e, OSError) and not isinstance(e, smtplib.SMTPException)
    )


def _smtp(cfg, m: Message, texto: str, corpo_html: str) -> None:
    import smtplib
    import ssl
    from email.message import EmailMessage
    from email.utils import formatdate, make_msgid

    email = EmailMessage()
    email["From"], email["To"], email["Subject"] = cfg.mail_from, m.to, m.subject
    email["Date"] = formatdate()
    email["Message-ID"] = make_msgid(domain=cfg.site_host or None)
    email.set_content(texto)
    email.add_alternative(corpo_html, subtype="html")
    # A ilustração vai dentro do e-mail: aparece sem pedir "exibir imagens" e não avisa ninguém da leitura.
    email.get_payload()[1].add_related(
        (ARTES / f"{m.art}.jpg").read_bytes(), "image", "jpeg", cid="<arte>", filename="ramo.jpg", disposition="inline"
    )
    if m.attachment:
        nome, conteudo = m.attachment
        email.add_attachment(conteudo, "application", "json", filename=nome)
    with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=8) as servidor:
        servidor.starttls(context=ssl.create_default_context())  # sem TLS não há envio
        servidor.login(cfg.smtp_username, cfg.smtp_password)
        try:
            servidor.send_message(email)
        except (TimeoutError, ConnectionError, smtplib.SMTPServerDisconnected) as e:
            raise SemConfirmacao from e


def render_text(m: Message, url: str, legal: str = "") -> str:
    partes = [m.title, *m.paragraphs]
    for tipo, c in m.blocks:
        if tipo == "destaque":
            partes.append(f"{c[0]}: {c[1]}")
        elif tipo == "passos":
            partes.append("\n".join(f"{i}. {t}: {d}" for i, (t, d) in enumerate(c, 1)))
        elif tipo == "valores":
            partes.append("\n".join(f"{r}: {v}" for r, v in c))
        elif tipo == "numeros":
            partes.append("\n".join(f"{n} {r}" for n, r in c))
        else:
            partes.append("\n".join(f"- {i}" for i in c))
    partes.append(f"{m.button_label}: {url}")
    if m.note:
        partes.append(m.note)
    return "\n\n".join([*partes, f"Ramo\n{legal}".strip()])


# ---- HTML ----
# Programas de e-mail ignoram boa parte do CSS: tudo em tabelas, com o estilo em cada peça.
# O <style> do topo só melhora onde é aceito (celular e tema escuro).

LETRA = "font-family:Figtree,'Helvetica Neue',Helvetica,Arial,sans-serif;"
TABELA = '<table role="presentation" cellpadding="0" cellspacing="0" border="0"'
ESTILO = """
@media (max-width:520px){.fora{padding:0!important}.cartao{border-radius:0!important}.dentro{padding:28px 22px 32px!important}
.titulo{font-size:25px!important}.botao{width:100%!important}.botao a{display:block!important;text-align:center!important}}
@media (prefers-color-scheme:dark){.fundo{background:#0d1128!important}.cartao{background:#171d42!important}
.titulo,.forte{color:#ffffff!important}.texto{color:#c9cdea!important}.suave{color:#a3a9d0!important}
.caixa{background:#222a58!important}.linha{border-color:#333c70!important}.elo{color:#a9b6ff!important}}
"""


def render_html(m: Message, url: str, legal: str = "") -> str:
    e = html.escape
    corpo = "".join(
        f'<p class="texto" style="margin:0 0 16px;{LETRA}font-size:16px;line-height:1.6;color:#3b4168">'
        + e(p).replace("\n", "<br>")
        + "</p>"
        for p in m.paragraphs
    ) + "".join(_bloco(tipo, c) for tipo, c in m.blocks)
    nota = (
        f'<p class="suave" style="margin:22px 0 0;{LETRA}font-size:14px;line-height:1.55;color:#5a608a">{e(m.note)}</p>'
        if m.note
        else ""
    )
    previa = e(m.paragraphs[0] if m.paragraphs else m.title)
    return f"""<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark">
<title>{e(m.subject)}</title><style>{ESTILO}</style></head>
<body class="fundo" style="margin:0;padding:0;background:#eef0fb">
<div style="display:none;max-height:0;overflow:hidden">{previa}{"&#847;&zwnj;&nbsp;" * 60}</div>
{TABELA} width="100%" class="fundo" style="background:#eef0fb"><tr><td class="fora" align="center" style="padding:32px 12px">
<!--[if mso]><table role="presentation" width="600"><tr><td><![endif]-->
{TABELA} width="100%" class="cartao" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:#141a3a;font-size:0;line-height:0"><img src="cid:arte" width="600" alt="Ramo" \
style="display:block;width:100%;height:auto;border:0;{LETRA}font-size:28px;line-height:80px;font-weight:800;color:#ffffff;text-indent:36px"></td></tr>
<tr><td class="dentro" style="padding:36px 40px 40px">
<h1 class="titulo" style="margin:0 0 14px;{LETRA}font-size:29px;line-height:1.2;letter-spacing:-0.4px;font-weight:700;color:#141a3a">{e(m.title)}</h1>
{corpo}
{TABELA} class="botao" style="margin:26px 0 0"><tr class="botao"><td class="botao" bgcolor="#2340e0" style="border-radius:14px;background:#2340e0">\
<a href="{e(url)}" style="display:inline-block;padding:16px 30px;{LETRA}font-size:17px;line-height:1.2;font-weight:700;color:#ffffff;text-decoration:none">{e(m.button_label)}</a></td></tr></table>
{nota}
<p class="suave linha" style="margin:28px 0 0;padding:20px 0 0;border-top:1px solid #d9dcef;{LETRA}font-size:13px;line-height:1.55;color:#5a608a">\
O botão não abriu? Copie este endereço no navegador:<br><a class="elo" href="{e(url)}" style="color:#2340e0;word-break:break-all">{e(url)}</a></p>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
<p class="suave" style="margin:22px 0 28px;padding:0 20px;{LETRA}font-size:13px;line-height:1.6;color:#5a608a">\
Precisa de ajuda? É só responder este e-mail.<br>Enviado porque {e(m.why)}.{"<br>" + e(legal) if legal else ""}</p>
</td></tr></table></body></html>"""


def _bloco(tipo: str, c) -> str:
    e = html.escape
    caixa = f'{TABELA} width="100%" class="caixa" style="margin:6px 0 18px;background:#eef0fb;border-radius:16px">'
    if tipo == "destaque":
        return (
            f'{caixa}<tr><td style="padding:18px 22px;{LETRA}"><span class="suave" style="font-size:14px;color:#5a608a">{e(c[0])}</span><br>'
            f'<strong class="forte" style="font-size:19px;line-height:1.4;color:#141a3a;word-break:break-word">{e(c[1])}</strong></td></tr></table>'
        )
    if tipo == "passos":
        linhas = "".join(
            f'<tr><td width="36" valign="top" style="padding:10px 16px 10px 0">{TABELA}><tr><td width="36" height="36" align="center" '
            f'style="width:36px;height:36px;background:#ffc933;border-radius:12px 0 12px 0;{LETRA}font-size:16px;font-weight:800;color:#141a3a">{i}</td>'
            f'</tr></table></td><td valign="top" style="padding:10px 0;{LETRA}font-size:15px;line-height:1.5">'
            f'<strong class="forte" style="font-size:16px;color:#141a3a">{e(t)}</strong><br><span class="texto" style="color:#3b4168">{e(d)}</span></td></tr>'
            for i, (t, d) in enumerate(c, 1)
        )
        return f'{TABELA} width="100%" style="margin:0 0 4px">{linhas}</table>'
    if tipo == "numeros":
        largura = 100 // len(c)
        colunas = "".join(
            f'<td width="{largura}%" align="center" valign="top" style="padding:20px 6px;{LETRA}"><strong class="forte" '
            f'style="display:block;font-size:34px;line-height:1.1;letter-spacing:-0.8px;color:#141a3a">{e(str(n))}</strong>'
            f'<span class="suave" style="font-size:14px;line-height:1.4;color:#5a608a">{e(r)}</span></td>'
            for n, r in c
        )
        return f"{caixa}<tr>{colunas}</tr></table>"
    if tipo == "valores":
        linhas = "".join(
            f'<tr><td class="suave linha" style="padding:13px 0 13px 22px;{borda}{LETRA}font-size:15px;color:#5a608a">{e(r)}</td>'
            f'<td class="forte linha" align="right" style="padding:13px 22px 13px 12px;{borda}{LETRA}font-size:16px;font-weight:700;color:#141a3a">{e(v)}</td></tr>'
            for i, (r, v) in enumerate(c)
            for borda in ["border-top:1px solid #d9dcef;" if i else ""]
        )
        return f"{caixa}{linhas}</table>"
    linhas = "".join(
        f'<tr><td class="forte linha" style="padding:13px 22px;{"border-top:1px solid #d9dcef;" if i else ""}{LETRA}font-size:16px;'
        f'font-weight:700;color:#141a3a;word-break:break-word">{e(t)}</td></tr>'
        for i, t in enumerate(c)
    )
    return f"{caixa}{linhas}</table>"
