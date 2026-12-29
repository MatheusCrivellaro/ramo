# Fase 2 — Novos Diferenciais: Plano de Escopo

> **Para trabalhadores agênticos:** este plano é de ESCOPO, não de execução. Antes de implementar, cada item passa pelo seu **portão de reavaliação** (perguntas ao dono do produto) e então ganha um plano de tarefas detalhado via `superpowers:writing-plans`, no padrão da Fase 1. Ordem de implementação sugerida abaixo. Herda as Restrições Globais e de Design do plano geral (`2026-07-10-plano-geral-analise-competitiva.md`).

**Goal:** construir os diferenciais que o Linktree estruturalmente não oferece no Brasil — pagamento, WhatsApp e material físico — consolidando o posicionamento "a página do negócio local brasileiro".

**Princípio da fase (pedido explícito do dono):** cada item é REAVALIADO no momento da implementação — valor, escopo mínimo e design. Nenhum item é implementado "porque está no plano".

**Ordem sugerida** (dependências e valor): 1. PIX BR Code → 2. Modo férias → 3. wa.me com mensagem pronta → 4. Kit de divulgação impresso → 5. Catálogo "Pedir no WhatsApp" → 6. Avaliações do Google → 7. Relatório semanal.

---

## Item 1 — PIX BR Code (QR de pagamento com valor)

**O que é:** evoluir o bloco PIX de copiar-chave para gerar o payload EMV "PIX Copia e Cola" + QR (padrão Banco Central, BR Code estático), com valor opcional definido pelo dono ou digitado pelo visitante.

**Portão de reavaliação:**
- Valor fixo por página basta, ou o dono quer vários botões de valor (ex.: R$ 10 / R$ 25 / livre)? MVP recomendado: valor livre + até 3 sugestões.
- O visitante gera o QR na página (client-side) ou o backend gera? Recomendado: payload no backend (fonte única, testável — o algoritmo tem CRC16 e formato TLV), QR renderizado com o `QrService` existente.
- Validar a chave PIX no server (hoje `keyType` é string livre — F da auditoria)? Recomendado: sim, nesta tarefa (CPF/CNPJ/e-mail/telefone/EVP com regex por tipo).

**Arquitetura sugerida:** novo `PixBrCodeService` em `bio.ramo.api.page` (payload EMV + CRC16, ~120 linhas, sem dependência nova); endpoint público `GET /public/pages/{slug}/pix/brcode?valor=12.50` retornando `{ payload, qrSvg }`; UI: no bloco PIX da página pública, campo de valor + botão "Gerar QR PIX" + "copiar código". Testes de unidade do payload contra exemplos oficiais do manual do BR Code.

**Design:** o bloco vive na página pública → tokens do tema do dono; o QR usa cor de texto do tema sobre fundo claro (QR precisa de contraste — nunca aplicar cor de acento clara no QR). `// PLAN-GATE: Pro` (valor); copia-chave continua grátis.

**Aceite:** payload validado em app de banco real (teste manual com valor baixo); CRC confere; chave inválida é rejeitada com erro pt-BR.

---

## Item 2 — Modo férias (página em pausa)

**O que é:** o dono pausa a página inteira com um aviso ("Voltamos em 20/07 🌿") sem despublicar nem perder nada.

**Portão de reavaliação:**
- A página pausada esconde os links ou só mostra o aviso acima deles? Recomendado: aviso em destaque + links visíveis mas com opacidade normal (negócio fechado ainda quer ser achado). Decidir com o dono.
- Data de retorno obrigatória? Recomendado: opcional.

**Arquitetura sugerida:** colunas `pause_enabled boolean`, `pause_message varchar(200)`, `pause_until date` na `page` (migration V8); exposto em `PATCH /my/page` e nas respostas; banner no `PageRenderer` com tokens do tema; card no painel na aba Extras, com o mesmo padrão do "Aberto agora". Se `pause_until` passou, o banner some sozinho (computado no backend, como o OpenNow).

**Design:** banner discreto no topo da página (abaixo da capa), sem gritar — é um aviso, não um erro. `// PLAN-GATE: Pro`.

**Aceite:** pausar/despausar reflete na pública e no preview; data passada desativa sozinha; label em pt-BR natural.

---

## Item 3 — wa.me com mensagem pronta por link

**O que é:** construtor de link de WhatsApp no painel: telefone + mensagem pré-preenchida → gera `https://wa.me/55...?text=...` (URL-encoded).

**Portão de reavaliação:**
- É um tipo de link novo (`kind='whatsapp'`) ou só um helper de UI que preenche o campo URL? Recomendado: **helper de UI** (zero mudança de schema — YAGNI); reavaliar se o catálogo (Item 5) precisar de mais estrutura.
- Telefone default vem do vCard (`vcard_phone`) quando existir? Recomendado: sim, pré-preencher.

**Arquitetura sugerida:** no `LinkEditorCard`, botão "Gerar link de WhatsApp" abre mini-form inline (telefone com máscara BR, textarea da mensagem, preview da URL) e escreve no campo `url`. Função pura `buildWaMeUrl(phone, text)` com testes vitest (normalização +55, encoding).

**Design:** padrão `adm-*`, form inline como o de excluir (duas etapas). Grátis (link manual já é possível — cobrar seria artificial).

**Aceite:** URL gerada abre o WhatsApp com a mensagem certa (teste manual); telefone inválido tem erro claro.

---

## Item 4 — Kit de divulgação impresso (QR para mesa/balcão)

**O que é:** PDF pronto para imprimir com o QR da página + nome + slug, em 3 formatos (A6 mesa, A5 balcão, A4 vitrine).

**Portão de reavaliação:**
- Gerar PDF no backend (lib nova — openhtmltopdf/pdfbox) ou página HTML de impressão no frontend (`window.print` + `@media print`)? Recomendado: **HTML de impressão** — zero dependência, o navegador gera o PDF, e o design usa o tema do dono naturalmente. Reavaliar se donos pedirem PDF baixável.
- O kit usa o tema do dono ou um layout neutro de alta legibilidade? Recomendado: neutro com a cor de acento do dono como detalhe — material impresso precisa funcionar em papel branco e impressora ruim.

**Arquitetura sugerida:** rota `/painel/divulgacao` (sob `RequireAuth`) com os 3 formatos, cada um em um `<section class="print-sheet">` com CSS `@page`/`@media print`; QR via endpoint SVG existente (`/public/pages/{slug}/qr?format=svg`). Sem backend novo.

**Design:** tipografia grande, instrução curta ("aponte a câmera"), slug legível. `// PLAN-GATE: Pro` (a página de impressão checa o plano quando o gating existir).

**Aceite:** impressão em A4 real sai com QR escaneável a 1 m (teste físico); nada corta nas margens.

---

## Item 5 — Catálogo com "Pedir no WhatsApp"

**O que é:** grupo especial onde cada item tem foto, nome, preço e botão que abre o WhatsApp com mensagem pré-montada ("Olá! Quero pedir: Bolo de fubá — R$ 18").

**Portão de reavaliação (o mais importante da fase):**
- Sem upload de imagem, foto por URL é aceitável para o MVP? (A dona de salão não tem URL de imagem.) Opções: (a) lançar com URL e badge "em breve upload"; (b) segurar o item até o upload existir. **Decidir antes de codar.**
- Modelagem: itens de catálogo são `link`s com `kind='produto'` + campos `price`/`imageUrl` (reuso máximo: posição, toggle, grupos) ou entidade própria `catalog_item`? Recomendado: reavaliar olhando o resultado do bloco de texto (Fase 1) — se `kind` escalou bem, seguir com `kind='produto'`; se o Link começou a virar "God entity", entidade própria.
- Preço: centavos inteiros (`price_cents int`) — nunca float. Moeda fixa BRL.
- Um catálogo por página basta? Recomendado: sim no MVP (é um grupo com `layout='grade-2'`).

**Arquitetura sugerida (se `kind='produto'`):** migration com `price_cents int`, telefone de pedido vem do vCard ou campo próprio na página; `PageRenderer` renderiza card de produto (foto, nome, preço formatado `Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})`, botão). Mensagem do wa.me construída com o helper do Item 3.

**Design:** cards de produto seguem o tema do dono (tokens); preço com destaque tipográfico; botão de pedido usa o estilo de botão escolhido pelo dono. `// PLAN-GATE: Pro (até 50 itens)`.

**Aceite:** fluxo completo demo: visitante abre a página, toca "Pedir", WhatsApp abre com a mensagem correta no telefone certo.

---

## Item 6 — Avaliações do Google

**O que é:** bloco com nota do Google, últimas avaliações e botão "Avalie-nos".

**Portão de reavaliação (item de MAIOR risco externo — pode ser adiado):**
- A Google Places API exige chave paga com billing e tem termos de exibição/cache restritivos. Alternativa sem API: o dono cola o link do perfil do Google (`g.page/...`) e informa a nota manualmente — bloco "Nota 4,8 ★ no Google · Avalie-nos" sem reviews dinâmicas. **Recomendação: começar pela versão manual (zero custo/risco) e reavaliar a API por demanda.**
- Se API: cachear no backend (respeitar TTL dos termos), nunca chamar do browser (esconder a chave), custo estimado por página/mês.

**Arquitetura sugerida (versão manual):** campos `google_rating numeric(2,1)` e `google_review_url` na página; bloco no renderer com estrelas (SVG) + botão. Migration pequena, sem dependência.

**Design:** estrelas na cor de acento do dono; selo do Google discreto (respeitar branding guidelines do Google). `// PLAN-GATE: Pro`.

**Aceite:** nota renderiza com contraste AA em todos os presets; link abre o fluxo de avaliação do Google.

---

## Item 7 — Relatório semanal por e-mail

**O que é:** e-mail semanal "Sua semana no Ramo": visitas, cliques, link campeão.

**Portão de reavaliação (dependência dura):**
- **Depende de e-mail transacional**, que não existe (nem recuperação de senha usa). Se a infra de e-mail não estiver decidida (provedor, domínio, SPF/DKIM), **adiar o item para depois da fundação de e-mail** — não improvisar SMTP.
- Opt-in ou opt-out? LGPD-coerente: opt-in no painel ("Quero receber o resumo semanal").

**Arquitetura sugerida (quando desbloqueado):** `@Scheduled` semanal (segunda 08:00 America/Sao_Paulo) agregando `view_event`/`click_event` da semana anterior; template de e-mail texto-primeiro (leve, pt-BR); flag `weekly_report_opt_in` no user.

**Design:** e-mail simples, número grande, um insight ("terça foi seu melhor dia"), link para /painel/metricas. `// PLAN-GATE: Pro`.

**Aceite:** e-mail chega, números batem com /painel/metricas, descadastro em um clique.

---

## Checklist de fechamento da fase

- [ ] Cada item implementado passou pelo portão de reavaliação com decisão registrada no plano detalhado do item.
- [ ] `.\mvnw.cmd verify` + `npm run build && npm test` verdes.
- [ ] `docs/api-contrato.md` / `docs/api-painel.md` refletem todos os endpoints novos.
- [ ] `docs/proximos-passos.md` atualizado (feitos + adiados com motivo).
- [ ] Verificação manual de ponta a ponta com a conta demo em cada item.
