# Ramo API em Python

A mesma API de `../backend` (Java), feita para gastar pouca memória: um processo só, assíncrono, com SQL direto no PostgreSQL. Caminhos, JSON, códigos, textos, cookies e variáveis de ambiente são os mesmos, então o site não muda.

Python 3.13 · Starlette e uvicorn · asyncpg · PyJWT · bcrypt · Pillow, segno e dnspython (carregados só quando alguém usa).

## Rodar

```bash
python -m venv .venv
.venv/Scripts/pip install -r requirements-dev.txt        # no Linux: .venv/bin/pip
.venv/Scripts/python ferramentas/banco_local.py 5432     # PostgreSQL embarcado, sem Docker; deixe aberto
.venv/Scripts/python -m ramo                             # em outro terminal: API em :8080, com dados de exemplo
```

Para o banco embarcado, defina antes `DB_URL=postgresql://127.0.0.1:5432/postgres`. `PORT` (ou `SERVER_PORT`) muda a porta da API.

```bash
.venv/Scripts/python -m pytest -q      # sobe um PostgreSQL descartável; ou use RAMO_TESTE_DB_URL
.venv/Scripts/ruff check . && .venv/Scripts/ruff format .
```

## Variáveis de ambiente

Os nomes são os da versão em Java. `SPRING_PROFILES_ACTIVE=prod` liga o modo de produção: as variáveis obrigatórias que faltarem impedem a subida, o cookie é sempre `Secure`, os e-mails saem de verdade, e o simulador de pagamento e os dados de exemplo não existem.

| Variável | Para quê |
|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | PostgreSQL. Aceita `postgresql://` e também `jdbc:postgresql://` |
| `APP_JWT_SECRET` | Assina o token de acesso; no mínimo 32 bytes |
| `APP_ANALYTICS_SALT` | Sal do hash de visitantes |
| `APP_MP_ACCESS_TOKEN`, `APP_MP_WEBHOOK_SECRET` | Mercado Pago |
| `APP_MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` | E-mail, sempre com STARTTLS |
| `APP_LEGAL_NAME`, `APP_LEGAL_ID`, `APP_LEGAL_ADDRESS` | Quem vende: sai nos recibos e no fim dos e-mails |
| `APP_SUPPORT_EMAIL` | Atendimento; recebe aviso de cobrança que não se resolveu sozinha |
| `APP_ONCALL_EMAILS`, `APP_ONCALL_WEBHOOK` | Plantão das denúncias (opcionais; sem eles, vai para o atendimento) |
| `APP_PUBLIC_BASE_URL`, `APP_CORS_ALLOWED_ORIGINS` | Endereço do site e origens aceitas |
| `APP_UPLOADS_DIR`, `APP_UPLOADS_BASE_URL` | Pasta e endereço das fotos |
| `APP_TRUST_FORWARDED_HEADERS`, `APP_TRUSTED_PROXIES` | Só fora do compose, atrás de outro proxy confiável |
| `APP_GUARDIAN_ENABLED` | `false` desliga a ronda de links |

## Onde fica cada coisa

| Arquivo em `ramo/` | O quê |
|---|---|
| `app.py`, `__main__.py` | Rotas, erros e subida |
| `security.py`, `ratelimit.py`, `validation.py` | Portaria (IP, limites, CORS, cabeçalhos, login) e leitura dos corpos |
| `auth.py`, `tokens.py`, `account.py` | Sessão, senha e conta |
| `pages.py`, `theme.py`, `links.py`, `contacts.py`, `domains.py`, `uploads.py` | Painel |
| `public.py`, `share.py`, `qr.py`, `pix.py`, `vcard.py`, `open_now.py`, `analytics.py` | Página pública |
| `retention.py` | O mês grátis de quem ia desistir e a trava de uma vez por pessoa |
| `billing.py`, `ledger.py`, `mercadopago.py`, `simulated.py`, `plans.py` | Cobrança. Toda mudança de assinatura passa por `ledger.py` |
| `moderation.py`, `moderacao.py`, `legal.py` | Denúncias e suspensão, o comando `python -m ramo.moderacao` e o aceite dos termos |
| `admin_auth.py`, `administracao.py`, `admin.py`, `admin_stats.py` | [Painel de admin](../docs/painel-admin.md): entrada com código e o comando `python -m ramo.administracao`, ações, números e filtros |
| `guardian.py`, `alerts.py`, `mail.py`, `scheduler.py` | Links quebrados, avisos e tarefas agendadas |
| `db.py` e `../migracoes/` | Banco. As migrations são cópias das do Java, e um teste confere |

## Regras que o código segue

- **Quem mexe em sessão trava a conta primeiro** (`auth.lock_user`) e os tokens depois. Sem isso, um login ou uma renovação simultânea sobrevive à troca de senha.
- **Quem muda uma página trava a página** (`own_page(lock=True)`): posição e limite de plano saem certos com pedidos simultâneos.
- **O Guardião conecta no IP que ele conferiu**, não no nome: trocar o DNS no meio não adianta.
- **Imagens passam por uma fila de uma por vez** (`core.in_images`): é o que segura o pico de memória.
- **Migration aplicada não se edita**: a API confere e se recusa a subir. Crie a próxima, com o número seguinte.
- **Página suspensa não existe para o público**: toda leitura pública de `page` usa `pages.ON_AIR`, que confere `published`, `suspended_at` e se a conta está bloqueada.
- **O admin usa os handlers do dono**: `admin_auth.guard(act_as=True)` troca só de quem é a conta (`core.user_id`). Um handler novo que leia o dono de outro jeito quebra isso.
- **O plano vigente está em dois lugares de `plans.py`**, em Python e em SQL; um teste compara os dois.
- **Dinheiro que o provedor não confirmou fica marcado no banco** (`cancel_pending`, `refund_pending`) e a conferência insiste até dar certo.
- **Um processo só.** Limites de requisição e tarefas agendadas ficam na memória dele; não suba duas cópias.

## Onde ela difere do Java, de propósito

- Entradas que estouravam em 500 (senha acima de 72 bytes, item nulo em lista, endereço longo demais) respondem 400 com explicação. Caminhos ambíguos (`//`, `;`, `%2F`) também.
- Sair encerra também a sessão recém-renovada, e renovações simultâneas entram em fila.
- Números no JSON têm no máximo 40 algarismos; o corpo, 1 MB; PNG, 20 megapixels (JPEG segue em 40).
- Link ou grupo novo entra sempre por último, mesmo depois de uma exclusão.
- A limpeza das 3h segue o horário de São Paulo, não o da máquina.

## Ferramentas

- `ferramentas/paridade.py CAMINHO_DO_JAR`: sobe o Java e o Python, faz os mesmos pedidos aos dois e mostra as diferenças.
- `ferramentas/memoria.py -- python -m ramo`: mede a memória em repouso e sob carga.
