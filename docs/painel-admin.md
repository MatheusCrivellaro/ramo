# Painel de admin

Fica em `/admin`. A equipe do Ramo vê os números de todos, edita qualquer página, cede planos e bloqueia contas. Denúncias e suspensão de página continuam no comando de [`moderacao.md`](moderacao.md).

## Liberar o primeiro admin

A conta precisa existir (crie em `/criar`). No servidor, dentro da pasta `ramo`:

```bash
docker compose exec api python -m ramo.administracao liberar pessoa@exemplo.com
docker compose exec api python -m ramo.administracao listar
docker compose exec api python -m ramo.administracao remover pessoa@exemplo.com
```

Só este comando cria ou tira um admin: não há botão para isso no painel. Em casa, com o banco local, rode `python -m ramo.administracao` com o mesmo `DB_URL` da API.

## Entrar

1. Entre com e-mail e senha, como qualquer conta. O menu do painel ganha "Admin do Ramo"; `/admin` também abre direto.
2. Peça o código. Ele chega por e-mail, tem 6 números, vale 10 minutos e serve uma vez.
3. A entrada dura 8 horas. Sair da conta, trocar a senha ou perder o acesso encerra antes.

Cinco erros invalidam o código. Vinte erros seguidos travam a entrada, até alguém rodar `liberar` de novo.

Quem não é admin vê em `/admin` a mesma tela de um endereço que não existe.

## O que dá para fazer

| Tela | Para quê |
|---|---|
| Visão geral | Contas, planos, páginas no ar, visitas, cliques, cadastros e valor recebido, de todos ou do filtro escolhido |
| Contas | Busca, filtros, e ações para várias de uma vez: pôr em grupo ou ceder plano |
| Ficha da conta | Dados, plano, pagamentos, números, grupos, bloqueio, exclusão e histórico |
| Editar a página | O mesmo editor do dono, com uma faixa amarela dizendo de quem é a página. Salva sozinho, na página da pessoa |
| Grupos | Conjuntos de contas com nome. Só a equipe vê |
| Registro | Quem abriu ou mudou o quê, por 12 meses |

**Ceder plano.** Sem cobrança, por 1, 3 ou 12 meses, até uma data ou sem prazo. Cada conta tem um plano cedido por vez: o novo troca o anterior. Vale sempre o maior entre o pago e o cedido, e quem já paga continua pagando. Quando acaba, nada é cobrado nem apagado.

**Bloquear.** A pessoa sai na hora de todos os aparelhos, a página e as fotos saem do ar, a cobrança mensal para e o motivo vai por e-mail. A compra feita há menos de 7 dias é devolvida sozinha, e o que ainda for cobrado depois do bloqueio também. Se o Mercado Pago não responder, a conta fica bloqueada mesmo assim e a rotina de cobrança insiste.

O bloqueio vira definitivo quando a contestação é negada ou depois de 30 dias. Aí a pessoa pode pedir o valor do período que não usou: devolva pelo Mercado Pago, à mão, menos com prova de golpe ou crime. Responda contestações em até 5 dias, ou em 24 horas em caso de violência contra a mulher. Desbloquear devolve o acesso e a página, mas não religa a cobrança. Quem já tinha aberto uma foto pode vê-la por até uma hora, guardada no navegador.

**Excluir.** Só por pedido da pessoa, ordem da Justiça ou bloqueio definitivo (30 dias depois do bloqueio). O motivo vai no e-mail. Devolve a compra se estiver nos 7 dias. Não tem volta.

**Enviar cópia dos dados.** Para quem está bloqueado e não consegue baixar. O arquivo vai só para o e-mail da conta. O prazo é de 15 dias depois do pedido. Se a equipe trocou o e-mail da conta há menos de 7 dias, o envio é recusado: é o tempo de o dono antigo reclamar.

**Trocar o e-mail.** Confirme antes que quem pede é a dona da conta: quem controla o e-mail novo consegue trocar a senha.

**Aviso ao dono.** Mudar a conta ou a página manda um e-mail à pessoa, um por meio dia.

## O que o admin não faz, de propósito

- Ver senhas. Ele só manda o link para a pessoa escolher outra.
- Ver os contatos que clientes deixaram nas páginas: quem decide sobre eles é o dono. Aparece só a quantidade.
- Trocar a chave Pix ou o nome de quem recebe: um erro manda o dinheiro para outra pessoa. Dá para ligar e desligar.
- Comprar plano, aceitar termos ou o mês grátis em nome da pessoa.
- Bloquear, excluir ou trocar o e-mail de outro admin ou o próprio. Retire o acesso no servidor antes.
- Passar dos limites do plano da pessoa. Para usar um recurso pago, ceda o plano.

## API

Tudo em `/api/v1/admin`. Conta comum recebe **404**; admin sem a sessão do código, **403** com `codigo: true`. A sessão é o token normal mais o cookie `ramo_admin` (`HttpOnly`, `SameSite=Strict`, `Path=/api/v1/admin`).

- `GET /session`, `POST /session/code` → `{ sent }`, `POST /session` `{ code }`, `DELETE /session`
- `GET /overview?from&to` e `GET /accounts?page`, com os mesmos filtros: `q`, `plan`, `origin` (`PAGO|CEDIDO`), `status` (`NO_AR|FORA_DO_AR|SUSPENSA|BLOQUEADA`), `activity` (`COM_VISITAS|SEM_VISITAS`, em 30 dias), `createdFrom`, `createdTo`, `group`, `account`
- `GET|PATCH /accounts/{id}`; `POST /accounts/{id}/` + `password-reset`, `block` `{ reason }`, `unblock`, `cancel-renewal`, `data-copy`, `delete` `{ slug, why }` (`PEDIDO|JUSTICA|BLOQUEIO`); `DELETE /accounts/{id}/grant`
- `POST /grants` `{ accounts | filter + expected, plan, months | until, reason, notify }` → `{ granted, until }`. Com `filter`, **409** se a quantidade de contas não for a `expected`: a tela estava velha.
- `GET|POST /groups`, `PATCH|DELETE /groups/{id}`, `POST /groups/{id}/members` e `/members/remove`, com o mesmo `accounts | filter + expected`
- `GET /log?account&before` → `{ entries, more }`
- `/accounts/{id}/my/...`: as rotas do dono em [`api-painel.md`](api-painel.md), com o mesmo corpo e a mesma resposta. É uma lista fechada em `app.admin_routes`: página, horários, seções, itens, números, saúde dos links, endereço, domínio, fotos e consulta da cobrança.

Rota nova de admin entra em `app.admin_routes`, sempre com `admin_auth.guard`; um teste percorre a tabela. O registro guarda os nomes dos campos mudados, nunca os valores.
