# Denúncias: o que fazer

As denúncias chegam por `/denunciar`, linkada no rodapé de toda página. Quem está de plantão recebe um e-mail e, nas urgentes, um aviso no celular, repetido a cada 30 minutos até a decisão.

## Prazos

| Motivo | Prazo a partir do recebimento |
|---|---|
| Imagem íntima sem autorização | **2 horas** |
| Risco a criança ou adolescente | **2 horas** (regra nossa) |
| Violência contra a mulher | **6 horas** |
| Os demais | Sem prazo em horas. Meta: 2 dias úteis |

Base: Decreto 12.976/2026 e Decreto 8.771/2016. O plantão cobre noite, fim de semana e feriado, e precisa de um substituto.

## Passo a passo

No servidor, dentro da pasta `ramo`:

```bash
docker compose exec api python -m ramo.moderacao listar
docker compose exec api python -m ramo.moderacao ver R4PZD4UAK
```

Depois, uma destas decisões. O `--motivo` vai por e-mail para a pessoa afetada: escreva em uma frase simples, sem citar quem denunciou.

```bash
# tirar uma foto (apaga o arquivo e impede que ela volte) e encerrar a denúncia
docker compose exec api python -m ramo.moderacao remover-foto ENDERECO_DA_FOTO --motivo "..." --por SeuNome --denuncia R4PZD4UAK
# tirar a página inteira do ar
docker compose exec api python -m ramo.moderacao suspender nome-da-pagina --motivo "..." --por SeuNome --denuncia R4PZD4UAK
# deixar como está
docker compose exec api python -m ramo.moderacao manter R4PZD4UAK --motivo "..." --por SeuNome
# voltar atrás em uma suspensão
docker compose exec api python -m ramo.moderacao reativar nome-da-pagina --motivo "..." --por SeuNome
```

Suspender esconde também as fotos da página, e reativar as devolve. Quem já tinha aberto uma foto pode vê-la por até uma hora, guardada no navegador. Se o dono excluir a conta durante a suspensão, o endereço fica bloqueado; `reativar` o libera.

As linhas que começam com `|` foram escritas por outra pessoa. Um trecho como `\u001b` é um caractere escondido que ela enviou: desconfie.

Tudo fica registrado com data, motivo e quem decidiu. `ver nome-da-pagina` mostra o histórico, inclusive a contestação do dono.

## Como decidir

- **Imagem íntima:** na dúvida, tire do ar e analise depois. Nunca peça a imagem, não baixe e não repasse.
- **Criança ou adolescente:** tire do ar já, guarde o protocolo e fale com o advogado no mesmo dia. Não copie a imagem.
- **Golpe ou página falsa:** suspenda se a página imita outra empresa, pede senha ou cartão, ou se há prova de que recebeu e não entregou.
- **Marca, foto ou texto:** peça a prova de que é da pessoa. Clara, tire. Duvidosa, mantenha e explique.
- **Ofensa à honra** (xingamento, crítica, reclamação de cliente): em geral depende de ordem judicial. Mantenha, explique e consulte o advogado.
- **Ordem judicial ou pedido de autoridade:** não responda sozinho. Encaminhe ao advogado no mesmo dia e não apague nada.
- **Contestação do dono:** responda por e-mail em até 24 horas, de preferência outra pessoa, e reative se for o caso.

Foto hospedada em outro site não está conosco: só dá para suspender a página.

## Aviso no celular

`PLANTAO_WEBHOOK` recebe um POST com o texto do aviso. Com o aplicativo [ntfy](https://ntfy.sh), crie um tópico com nome difícil de adivinhar e use `https://ntfy.sh/NOME-DO-TOPICO`. Só vão o protocolo e o prazo, nunca o endereço nem quem denunciou.

## Quem pede para sair de uma lista de contatos

Confirme que o pedido veio do próprio e-mail ou telefone e rode:

```bash
docker compose exec api python -m ramo.moderacao apagar-contato pessoa@exemplo.com              # mostra onde está
docker compose exec api python -m ramo.moderacao apagar-contato pessoa@exemplo.com --confirmar  # apaga
```

Responda à pessoa dizendo que foi feito e que as cópias de segurança expiram em até 14 dias.
