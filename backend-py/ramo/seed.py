"""Conta de demonstração, só em desenvolvimento: página `cafejardim` (login no README)."""

import logging
from datetime import time
from uuid import uuid4

from . import auth, contacts

log = logging.getLogger("ramo.seed")
DEMO_EMAIL = "demo@cafejardim.com.br"
DEMO_PASSWORD = "cafejardim123"


async def run(core) -> None:
    if await core.pool.fetchval("SELECT EXISTS (SELECT 1 FROM page WHERE slug = 'cafejardim')"):
        return
    senha = await core.hash_password(DEMO_PASSWORD)
    async with core.tx() as con:
        dono = await auth.insert_user(core, con, DEMO_EMAIL, senha, "Café Jardim")
        page_id = await auth.insert_page(core, con, dono, "cafejardim", "Café Jardim", "#1F6B4A")
        page = await con.fetchrow(
            """UPDATE page SET published = true, opennow_enabled = true, contact_capture_enabled = true,
                 bio = 'Café de bairro, pães de fermentação natural e plantas demais.',
                 pix_enabled = true, pix_key_type = 'CNPJ', pix_key = '12.345.678/0001-90',
                 pix_merchant_name = 'Café Jardim LTDA',
                 vcard_enabled = true, vcard_phone = '+5511999990000', vcard_email = 'oi@cafejardim.com.br'
               WHERE id = $1 RETURNING *""",
            page_id,
        )
        await con.executemany(
            "INSERT INTO social_link (id, page_id, platform, url, position) VALUES ($1, $2, $3, $4, $5)",
            [
                (uuid4(), page_id, "instagram", "https://instagram.com/cafejardim", 0),
                (uuid4(), page_id, "whatsapp", "https://wa.me/5511999990000", 1),
            ],
        )
        await con.executemany(
            "INSERT INTO business_hours (id, page_id, day_of_week, opens_at, closes_at) VALUES ($1, $2, $3, $4, $5)",
            [(uuid4(), page_id, dia, time(8), time(18)) for dia in range(1, 8)],
        )
        await contacts.insert_contact(core, con, page, "Ana Cliente", "ana@exemplo.com", None)
        await contacts.insert_contact(core, con, page, "Bruno Vizinho", None, "11988887777")

        principal = await _group(con, page_id, None, False, 0)
        await _link(core, con, principal, 0, "Cardápio da semana", "https://cafejardim.com.br/cardapio",
                    emoji="☕", highlighted=True, badge="novo")  # fmt: skip
        entrega = await _group(con, page_id, "Delivery", True, 1)
        await _link(core, con, entrega, 0, "iFood", "https://www.ifood.com.br/delivery/cafejardim",
                    highlight_only_when_open=True)  # fmt: skip
        levar = await _group(con, page_id, "Para levar", False, 2, "grade-2")
        await _link(core, con, levar, 0, "Bolo de fubá", None, kind="produto", price_cents=1800)
        await _link(core, con, levar, 1, "Café em grãos 250g", None, kind="produto", price_cents=3200)
    log.info("Conta de demonstração criada: %s", DEMO_EMAIL)


async def _group(con, page_id, title, collapsible, position, layout=None):
    return await con.fetchval(
        """INSERT INTO link_group (id, page_id, title, collapsible, position, layout)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id""",
        uuid4(), page_id, title, collapsible, position, layout,
    )  # fmt: skip


async def _link(core, con, group_id, position, title, url, **extras) -> None:
    campos = {"id": uuid4(), "group_id": group_id, "position": position, "title": title, "url": url,
              "created_at": core.now(), "updated_at": core.now(), **extras}  # fmt: skip
    vagas = ", ".join(f"${i}" for i in range(1, len(campos) + 1))
    await con.execute(f"INSERT INTO link ({', '.join(campos)}) VALUES ({vagas})", *campos.values())
