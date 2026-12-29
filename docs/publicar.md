# Pôr o Ramo no ar

Você vai precisar de quatro coisas: um domínio, uma VPS, uma conta no Mercado Pago e um serviço de envio de e-mail.

## 1. Domínio

Confira se o nome que você quer está livre e registre-o. O do Ramo é `ramo.bio`. Qualquer outro serve, porque o endereço vem do `.env`.

No DNS do domínio, crie:

| Tipo | Nome | Valor |
|---|---|---|
| A | `@` | IP da VPS |
| A | `www` | IP da VPS |

Se usar Cloudflare, deixe os registros como "Somente DNS" (nuvem cinza). Os certificados são emitidos pela própria VPS.

## 2. VPS

Ubuntu com pelo menos 1 GB de memória e as portas 80 e 443 abertas. O que pesa é montar as imagens (o site usa Node); com 1 GB, crie antes 2 GB de *swap*:

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab
```

Para conferir o consumo de cada parte depois de ligar: `docker stats --no-stream`.

Instale o Docker conforme <https://docs.docker.com/engine/install/ubuntu/> e baixe o projeto:

```bash
git clone https://github.com/MatheusCrivellaro/ramo.git
cd ramo
sh deploy/preparar.sh   # cria o .env com senhas fortes
nano .env               # preencha o que está em branco
```

Guarde uma cópia do `.env` em lugar seguro, fora da VPS.

## 3. Quem vende

`EMPRESA_NOME`, `EMPRESA_DOCUMENTO` (CPF ou CNPJ) e `EMPRESA_ENDERECO` aparecem no rodapé, nos termos, na política de privacidade e nos e-mails. O endereço é o da sede, como está no Cartão CNPJ. O Decreto 7.962/2013 exige esses dados em sites que vendem. `EMAIL_SUPORTE` precisa existir e ser lido todo dia: recebe pedidos de clientes, de quem quer sair de uma lista de contatos e avisos de cobrança com problema.

Os textos de `/termos` e `/privacidade` são os do Ramo. Para outro negócio, escreva os seus, com um advogado. Como mudar os textos depois: [`legal/README.md`](legal/README.md).

Defina também quem fica de plantão para as denúncias. A lei dá 2 horas para imagem íntima. Preencha `PLANTAO_EMAILS` e `PLANTAO_WEBHOOK` e siga [`moderacao.md`](moderacao.md).

Com o sistema no ar, crie a sua conta e libere o [painel de admin](painel-admin.md) para ela: `docker compose exec api python -m ramo.administracao liberar SEU_EMAIL`.

## 4. Mercado Pago

1. Em <https://www.mercadopago.com.br/developers/panel/app>, crie uma aplicação.
2. Em **Credenciais de produção**, copie o *Access Token* para `APP_MP_ACCESS_TOKEN`.
3. Em **Webhooks**, modo de produção, cadastre `https://SEU-DOMINIO/api/v1/public/webhooks/mercadopago` e marque **Pagamentos** e **Planos e assinaturas**.
4. Copie a **assinatura secreta** do webhook para `APP_MP_WEBHOOK_SECRET`.
5. Cadastre uma chave Pix na sua conta do Mercado Pago, para o Pix aparecer no plano anual.

Como a cobrança funciona:

- **Mensal** é uma assinatura no cartão, renovada pelo Mercado Pago. O e-mail informado no painel precisa ser o da conta Mercado Pago de quem paga.
- **Anual** é um pagamento único, que não renova sozinho.
- Desistir em até 7 dias a partir do primeiro pagamento devolve o valor inteiro, pelo próprio painel.

## 5. E-mail

Qualquer provedor com SMTP na porta 587 serve. Crie a conta, valide o domínio (o provedor mostra os registros SPF e DKIM para pôr no DNS) e preencha `APP_MAIL_FROM` e os campos `SMTP_*`. Sem e-mail não há recuperação de senha, recibo nem aviso de link quebrado.

### Receber em ajuda@

Uma opção é a Amazon receber os e-mails de `ajuda@SEU-DOMINIO` e encaminhar para a caixa de quem atende, com resposta direta ao cliente:

```bash
sh deploy/email/instala.sh SEU-DOMINIO        # cria ou atualiza na AWS
python deploy/email/destino.py voce@email.com  # para onde encaminhar
```

No DNS, a raiz do domínio leva o MX `10 inbound-smtp.REGIAO.amazonaws.com`. Vírus, spam e remetente falsificado não são encaminhados, e remetente sem comprovação chega marcado como "não confirmado"; tudo o que chega fica 30 dias no S3.

Alguns provedores de DNS apagam sozinhos o `v=spf1 -all` e o `_dmarc` quando um MX é criado: confira a lista antes e depois, e recrie os dois.

## 6. Ligar

```bash
docker compose up -d --build
docker compose ps                        # todos "healthy" ou "running"
sh deploy/fumaca.sh https://SEU-DOMINIO  # teste rápido
```

### Servidor pequeno (512 MB)

Com o `.env` já preenchido em `~/ramo` no servidor, instale e atualize a partir do seu computador:

```bash
sh deploy/servidor.sh ubuntu@IP   # monta o site aqui, envia e liga
```

Acrescente ao `.env` a linha `COMPOSE_FILE=docker-compose.yml:deploy/servidor.yml`, para os comandos `docker compose` feitos no servidor usarem o site já montado.

Para testar antes de abrir, use `DOMINIO=localhost`, deixe as portas 80 e 443 fechadas no firewall e abra um túnel: `ssh -L 443:localhost:443 ubuntu@IP`. O sistema aparece em `https://localhost`, com aviso de certificado. Ao trocar o `DOMINIO`, rode o script de novo.

## 7. Antes de divulgar, faça uma compra de verdade

Os testes automáticos usam um pagamento simulado, então faça uma compra real antes de divulgar. Use outra conta do Mercado Pago, porque ela não deixa pagar a si mesmo:

1. Crie uma conta no site e publique uma página.
2. Assine o Pro mensal no cartão. O plano deve aparecer em segundos.
3. Em Plano, clique em "Desistir da compra" e confira a devolução no Mercado Pago.
4. Repita com o anual, por Pix.
5. Peça "Esqueci a senha" e veja se o e-mail chega, e não no spam.
6. Assine o Pro mensal, troque para o Negócios e confira no Mercado Pago se a assinatura antiga foi cancelada.
7. Exclua a conta dentro dos 7 dias e confira a devolução.
8. Faça uma denúncia de imagem íntima e veja se o aviso chega no celular de quem está de plantão.
9. Mande o endereço da página no WhatsApp e veja se a imagem aparece.

Se o plano não entrar, veja `docker compose logs api | grep -i "mercado pago"`. "Assinatura inválida" quer dizer que o `APP_MP_WEBHOOK_SECRET` está errado.

## 8. Apareça na busca

Siga a fase 3 de [`busca-e-ia.md`](busca-e-ia.md): Search Console, Bing e o sitemap.

## Depois de abrir

- **Atualizar**: `git pull && docker compose up -d --build` (no servidor pequeno, `sh deploy/servidor.sh ubuntu@IP`)
- **Backup**: todo dia, em `backups/`, guardado por 14 dias.
- **Cópia fora do servidor**: com `COPIA_URL` no `.env`, cada backup vai também para o S3, onde some sozinho em até 14 dias. O servidor só consegue gravar: não lista, não lê e não apaga, e não guarda chave da Amazon, porque a permissão é pelo IP fixo dele. As regras estão em `deploy/copias/`. Troque `SEU_BALDE` e `IP_DO_SERVIDOR` em `politica.json` pelos seus e aplique com `aws s3api put-bucket-policy`. **Se o IP do servidor mudar, reaplique.** Se o envio falhar, chega um aviso no plantão.
- **Restaurar do S3**: no seu computador, com acesso à conta da Amazon, `aws s3 ls s3://SEU_BALDE/diario/`; copie os dois arquivos do dia para `backups/` no servidor com os nomes `banco-DIA.dump` e `fotos-DIA.tar.gz` e rode o `restaurar.sh`.
- **Restaurar**: `sh deploy/restaurar.sh 2026-12-31`
- **Registro de acesso**: o Marco Civil manda guardar data, hora, IP e porta por 6 meses. O Caddy grava no volume `registros`, com uma linha por pedido (cerca de 350 bytes, comprimida depois de um dia). Para ver: `docker compose exec web tail /registros/acesso.log`. Não apague, não copie para o backup e só entregue com ordem judicial.
- **Aviso de queda**: aponte um monitor gratuito para `https://SEU-DOMINIO/api/v1/public/slugs/teste`.
- **Domínio próprio dos assinantes**: não exige nada de você. O certificado sai na primeira visita, depois que a pessoa confirma o DNS no painel.
