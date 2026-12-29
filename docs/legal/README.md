# Termos e privacidade

Os textos no ar são `frontend/src/pages/marketing/TermsPage.tsx` e `PrivacyPage.tsx`. A tabela abaixo diz qual valia em cada data.

| Versão | Em vigor desde | O que mudou |
|---|---|---|
| `2026-12-22` | Substituída pela seguinte | Primeira versão com aceite gravado |
| `2026-12-23` | 23/12/2026 | Bloqueio e exclusão de conta pela equipe, acesso e edição pela equipe, plano cedido, devolução no bloqueio |

## Mudar os textos

- **Correção pequena** (erro de escrita, frase mais clara): só edite.
- **Mudança que afeta direitos ou uso de dados**: troque a versão em `frontend/src/data/legal.ts` e em `backend-py/ramo/legal.py`, e acrescente uma linha na tabela. Todas as contas passam a ver o pedido de novo aceite no painel. Aumento de preço também pede e-mail 30 dias antes.

## Onde cada promessa é cumprida

| Promessa | Onde |
|---|---|
| Aceite com versão, data e IP | tabela `legal_acceptance`, `ramo/legal.py` |
| Registro de acesso por 6 meses | `frontend/Caddyfile`, bloco `registro` |
| Cópias de segurança por 14 dias | `deploy/backup.sh`. Vale também para as cópias feitas fora do servidor |
| Desistência em 7 dias, inclusive ao excluir a conta | `ramo/billing.py` |
| Cobrança a mais devolvida | `ramo/ledger.py` (`_unwanted`) e `billing.settle_pending` |
| Denúncia, suspensão, contestação e bloqueio de reenvio | `ramo/moderation.py`, [`../moderacao.md`](../moderacao.md) |
| Devolução no bloqueio (7 dias e cobrança que passe depois) | `ramo/billing.py` (`stop_for_block`), `ramo/ledger.py` (`_unwanted`) |
| Aviso ao dono quando a equipe mexe, e chave Pix só do dono | `ramo/admin_auth.py` (`tell_owner`), `ramo/pages.py` |
| Bloqueio de conta e plano cedido | `ramo/admin.py`, [`../painel-admin.md`](../painel-admin.md) |
| Acesso da equipe registrado por 12 meses, e incluído em "Baixar meus dados" | `admin_log`, `ramo/admin_auth.py`, `ramo/account.py` |
| Sair de uma lista de contatos a pedido | `python -m ramo.moderacao apagar-contato` |

**Feito à mão, pelo site do Mercado Pago:** devolução proporcional por suspensão indevida, suspensão definitiva ou encerramento do Ramo.
