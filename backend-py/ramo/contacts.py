"""Contatos deixados na página pública e a lista do dono."""

from uuid import uuid4

from starlette.responses import Response

from . import plans
from .core import user_id
from .errors import bad_request, not_found
from .pages import own_page
from .public import published_page
from .responses import JsonResponse
from .text import blank, digits, trim, zone_or_default
from .validation import Bool, Schema, Text, body, parse_uuid

CONTACT = Schema(
    name=Text("é obrigatório", max=80, size="é longo demais"),
    email=Text(max=254, size="é longo demais", email=True),
    phone=Text(max=20, size="é longo demais"),
    consent=Bool(),
    website=Text(max=200),
)


def consent_text(display_name: str) -> str:
    return (
        f"Autorizo {display_name} a guardar meu nome e contato para me enviar novidades."
        " Posso pedir a exclusão quando quiser."
    )


async def submit(request):
    core = request.app.state.core
    req = await body(request, CONTACT)
    page = await published_page(core.pool, request.path_params["slug"])
    if not page["contact_capture_enabled"]:
        # Igual a página inexistente: não revela se a página capta contatos.
        raise not_found("Página não encontrada.")
    if req.consent is not True:
        raise bad_request("É preciso autorizar o uso do contato para receber novidades.")
    email = None if blank(req.email) else trim(req.email).lower()
    phone = _phone(req.phone)
    if email is None and phone is None:
        raise bad_request("Informe um WhatsApp ou um e-mail para receber as novidades.")
    # A armadilha para robôs (`website`) vem DEPOIS de toda a validação: a resposta depende só de o pedido ser
    # válido. Sair antes entregaria ao robô qual campo é a armadilha.
    if not blank(req.website):
        return Response(status_code=202)
    async with core.tx() as con:
        # Dois envios iguais ao mesmo tempo: a trava faz o segundo enxergar o primeiro.
        await con.execute("SELECT 1 FROM page WHERE id = $1 FOR UPDATE", page["id"])
        ja_existe = await con.fetchval(
            """SELECT EXISTS (SELECT 1 FROM contact
               WHERE page_id = $1 AND (lower(email) = $2 OR phone = $3))""",
            page["id"], email, phone,
        )  # fmt: skip
        if not ja_existe:  # inscrito repetido recebe o mesmo 202: a lista não se descobre de fora
            await insert_contact(core, con, page, trim(req.name), email, phone)
    return Response(status_code=202)


async def insert_contact(core, con, page, name: str, email: str | None, phone: str | None) -> None:
    await con.execute(
        """INSERT INTO contact (id, page_id, name, email, phone, consent_text, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)""",
        uuid4(), page["id"], name, email, phone, consent_text(page["display_name"]), core.now(),
    )  # fmt: skip


def _phone(raw: str | None) -> str | None:
    if blank(raw):
        return None
    numero = digits(raw)
    if not 10 <= len(numero) <= 13:
        raise bad_request("Telefone inválido. Use DDD + número, como (11) 99999-0000.")
    return numero


async def all_contacts(con, page_id):
    return await con.fetch("SELECT * FROM contact WHERE page_id = $1 ORDER BY created_at DESC", page_id)


async def erase(core, value: str, really: bool) -> list[tuple]:
    """Pedido de titular: (página, data) de cada lista em que a pessoa está. Só apaga com `really`."""
    numero = digits(value)
    variantes = {numero, numero.removeprefix("55"), "55" + numero} if len(numero) >= 10 and "@" not in value else set()
    linhas = await core.pool.fetch(
        """SELECT c.id, p.slug, c.created_at FROM contact c JOIN page p ON p.id = c.page_id
           WHERE lower(c.email) = $1 OR c.phone = ANY($2::varchar[]) ORDER BY c.created_at""",
        trim(value).lower(), list(variantes),
    )  # fmt: skip
    if really:
        await core.pool.execute("DELETE FROM contact WHERE id = ANY($1::uuid[])", [r["id"] for r in linhas])
    return [(r["slug"], r["created_at"]) for r in linhas]


async def list_contacts(request):
    core, dono = request.app.state.core, user_id(request)
    async with core.pool.acquire() as con:
        page = await own_page(con, dono)
        todos = await all_contacts(con, page["id"])
        # Nenhum contato se perde: os que passam do limite do plano aparecem mascarados (os mais novos) e
        # podem ser excluídos a pedido do titular mesmo sem o plano.
        ocultos = len(todos) - (await plans.plan_of(core, con, dono)).max_contacts
    return JsonResponse([_view(c, masked=i < ocultos) for i, c in enumerate(todos)])


def _view(c, masked: bool) -> dict:
    return {
        "id": c["id"],
        "name": c["name"][:1] + "•••••" if masked else c["name"],
        "email": None if masked else c["email"],
        "phone": None if masked else c["phone"],
        "consentText": None if masked else c["consent_text"],
        "createdAt": c["created_at"],
        "locked": masked,
    }


async def delete_contact(request):
    core, dono, contato_id = request.app.state.core, user_id(request), parse_uuid(request.path_params["id"])
    async with core.tx() as con:
        page = await own_page(con, dono)
        apagado = await con.fetchval(
            "DELETE FROM contact WHERE id = $1 AND page_id = $2 RETURNING id", contato_id, page["id"]
        )
    if apagado is None:
        raise not_found("Contato não encontrado.")
    return Response(status_code=204)


async def export_csv(request):
    core, dono = request.app.state.core, user_id(request)
    async with core.pool.acquire() as con:
        await plans.require_paid(core, con, dono, "Baixar a lista de contatos em planilha faz parte do plano Pro.")
        page = await own_page(con, dono)
        limite = (await plans.plan_of(core, con, dono)).max_contacts
        todos = await all_contacts(con, page["id"])
    fuso = zone_or_default(page["opennow_timezone"])
    linhas = ["nome;email;telefone;consentimento;data"]
    for c in todos[max(0, len(todos) - limite) :]:
        campos = [csv_field(c[k]) for k in ("name", "email", "phone", "consent_text")]
        linhas.append(";".join([*campos, f"{c['created_at'].astimezone(fuso):%d/%m/%Y %H:%M}"]))
    # BOM: sem ele o Excel brasileiro erra os acentos.
    return Response(
        "\ufeff" + "\n".join(linhas) + "\n",
        media_type="text/csv",
        headers={"content-disposition": 'attachment; filename="contatos.csv"'},
    )


def csv_field(v: str | None) -> str:
    if not v:
        return ""
    # O nome vem de um formulário público e a planilha é aberta no Excel. Sem o apóstrofo, um
    # "=HYPERLINK(...)" enviado por um robô viraria fórmula ativa; as aspas não protegem disso.
    if v[0] in "=+-@\t\r":
        v = "'" + v
    if any(c in v for c in ';"\n\r'):
        return '"' + v.replace('"', '""') + '"'
    return v
