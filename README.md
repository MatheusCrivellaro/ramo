<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/marca/ramo-claro.svg">
  <img src="docs/marca/ramo-cor.svg" alt="Ramo" width="260">
</picture>

### Seu negócio inteiro em um link só

A página que o pequeno negócio põe na bio do Instagram: produtos, pedido pelo WhatsApp, Pix e "aberto agora".

[**ramo.bio**](https://ramo.bio) · [Ver uma página pronta](https://ramo.bio/cafejardim) · [Documentação](docs/README.md)

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)
[![Licença: PolyForm Noncommercial](https://img.shields.io/badge/licen%C3%A7a-PolyForm%20Noncommercial-2340e0)](LICENSE.md)

<img src="docs/imagens/lojas.webp" alt="Seis páginas de exemplo feitas no Ramo: barbearia, confeitaria, café, manicure, personal trainer e banda, cada uma com cores e letras próprias" width="100%">

</div>

## O que é

O Ramo é um "link na bio" brasileiro, feito para café, barbearia, confeitaria, manicure e quem mais vende pelo Instagram. Está no ar em [ramo.bio](https://ramo.bio), e este é o código que roda lá.

- **Aberto agora.** O dono cadastra o horário, e a página mostra sozinha se está aberto e quando abre.
- **Pedido no WhatsApp.** O cliente monta a sacola e manda o pedido pronto.
- **Pix.** QR Code e "copia e cola", com valor sugerido.
- **Guardião de links.** Um robô testa os links e avisa o dono quando algum para de abrir.
- **Números sem cookie.** Visitas e cliques contados sem guardar o IP de ninguém nas métricas.
- **Cartazes com QR Code**, contato para salvar no celular, links com data para entrar e sair, domínio próprio.

<table>
<tr>
<td width="50%"><img src="docs/imagens/painel.webp" alt="Painel do dono: lista de itens à esquerda e a prévia da página no celular à direita"></td>
<td width="50%"><img src="docs/imagens/divulgacao.webp" alt="Tela Divulgar, com o endereço da página e cartazes com QR Code para imprimir"></td>
</tr>
<tr>
<td align="center">O dono edita vendo a página mudar, e tudo se salva sozinho</td>
<td align="center">Cartazes prontos para a mesa, o balcão e a vitrine</td>
</tr>
</table>

## Como funciona

```mermaid
flowchart LR
    V([Cliente da loja]) --> C
    D([Dono da loja]) --> C
    subgraph Servidor["Um servidor pequeno, com Docker"]
        C["Caddy<br/>site e HTTPS"] -->|/api| A["API<br/>Python"]
        A --> B[("PostgreSQL")]
        B --> K["Backup diário"]
    end
    A <--> M["Mercado Pago"]
    A --> E["E-mail"]
    A --> W["Teste dos links<br/>das lojas"]
```

| Parte | Feita com |
|---|---|
| Site, painel e páginas das lojas | React 19, TypeScript, Vite e CSS puro, sem biblioteca de componentes |
| API | Python 3.13, Starlette e SQL direto no PostgreSQL, em um processo só |
| Servidor | Docker Compose, Caddy com certificado automático e backup diário |
| Pagamento | Mercado Pago, com assinatura mensal e plano anual |

### Decisões que valem a leitura

| Pergunta | Resposta no código |
|---|---|
| Como não cobrar duas vezes quando dois avisos de pagamento chegam juntos? | Toda mudança passa por um "livro" que trava as assinaturas da pessoa antes: [`ledger.py`](backend-py/ramo/ledger.py) |
| Como visitar links de estranhos sem abrir a rede interna? | O robô confere o IP e conecta exatamente nele, sem seguir redirecionamento: [`guardian.py`](backend-py/ramo/guardian.py) |
| Como contar visitantes sem cookie? | Um código embaralhado que muda todo dia: [`analytics.py`](backend-py/ramo/analytics.py) |
| Como gerar um Pix sem depender de banco? | O código é montado aqui, com a conferência do manual do Banco Central: [`pix.py`](backend-py/ramo/pix.py) |
| Como salvar sozinho sem perder texto? | Comparando o conteúdo, e não uma marca de "mudou": [`useAutosave.ts`](frontend/src/hooks/useAutosave.ts) |
| Como a prévia nunca fica diferente da página? | As duas usam o mesmo componente: [`PageRenderer`](frontend/src/components/PageRenderer/) |

## Rodar na sua máquina

Você precisa de Python 3.13 e Node 24. O banco sobe junto, sem Docker. Os comandos abaixo são do Linux e do macOS; no Windows, troque `.venv/bin` por `.venv/Scripts`.

**1. O banco**, em um terminal que fica aberto:

```bash
cd backend-py
python -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python ferramentas/banco_local.py 5432
```

**2. A API**, em outro terminal:

```bash
cd backend-py
DB_URL=postgresql://127.0.0.1:5432/postgres .venv/bin/python -m ramo
```

**3. O site**, em um terceiro:

```bash
cd frontend
npm install
npm run dev
```

Abra <http://localhost:5173> e entre com `demo@cafejardim.com.br` / `cafejardim123`. Essa conta só existe aí, na sua máquina. O pagamento é simulado, e nenhum e-mail sai de verdade.

### Testes

```bash
cd backend-py && .venv/bin/python -m pytest -q   # mais de 500, com um PostgreSQL descartável
cd frontend && npm test                          # mais de 300
```

A cada mudança, o GitHub roda os testes, monta o site e sobe o sistema inteiro como em produção.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| [`backend-py/`](backend-py/) | A API que está no ar |
| [`frontend/`](frontend/) | Site, painel e páginas das lojas |
| [`deploy/`](deploy/) | Instalação, backup, restauração e teste rápido |
| [`docs/`](docs/README.md) | API, visual, operação e a história do projeto |
| [`backend/`](backend/) | A primeira versão da API, em Java com Spring Boot. Não está no ar; fica para comparação |

Para instalar em um servidor, siga [`docs/publicar.md`](docs/publicar.md).

## Como foi feito

O Ramo é um projeto de [Matheus Crivellaro](https://github.com/MatheusCrivellaro), programado com ajuda do [Claude Code](https://claude.com/claude-code). O caminho está aberto: as [especificações](docs/superpowers/specs/) e os [planos](docs/superpowers/plans/) de cada fase, a [auditoria de segurança](docs/auditoria-seguranca.md) com o que foi achado e corrigido, e o [`CLAUDE.md`](CLAUDE.md), com as regras que a IA segue ao mexer no código.

A API nasceu em Java e foi reescrita em Python para gastar menos memória. Uma [ferramenta](backend-py/ferramentas/paridade.py) faz os mesmos pedidos às duas versões e mostra as diferenças.

## Licença

Você pode ler, estudar, rodar, modificar e compartilhar este código **para qualquer fim não comercial**, sob a [PolyForm Noncommercial 1.0.0](LICENSE.md). Para uso comercial, escreva para ajuda@ramo.bio.

O nome e a logo do Ramo não fazem parte da licença. As fotos têm [licenças próprias](docs/creditos-fotos.md).

Achou uma falha de segurança? Veja [`SECURITY.md`](SECURITY.md).
