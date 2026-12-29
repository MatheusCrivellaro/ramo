# Fase 3 — Alterações Médias: Plano de Escopo

> **Para trabalhadores agênticos:** plano de ESCOPO. Cada item passa pelo portão de reavaliação e ganha plano detalhado via `superpowers:writing-plans` antes de executar. Herda as Restrições Globais e de Design do plano geral.

**Goal:** paridade seletiva com o Linktree nos recursos que fazem sentido para o nosso público — sempre com viés de negócio local e, onde eles cobram, avaliando entregar mais barato ou grátis.

**Ordem sugerida:** 1. Arquivar link → 2. Embeds (YouTube/Maps) → 3. Lock de link → 4. Captura de contatos → 5. Cartão de visita digital.

---

## Item 1 — Arquivar link

**O que é:** estado `archived`: o link sai da página e do editor principal, mas preserva histórico de cliques; tela "Arquivados" permite restaurar ou excluir de vez.

**Portão de reavaliação:**
- Com o toggle da Fase 1 já entregue, o arquivo ainda vale? Recomendado: sim, mas como refinamento leve — o toggle é "pausa rápida", o arquivo é "tirar da frente sem perder dados". Se o editor não estiver poluído na prática, adiar.

**Arquitetura sugerida:** coluna `archived boolean not null default false` na `link`; `PATCH /my/links/{id}` aceita `archived`; listagem do painel separa ativos de arquivados (`GET /my/groups` só ativos + `GET /my/links/archived`); página pública ignora arquivados (mesmo filtro do enabled). Excluir de vez reusa o delete atual (cascade de analytics via FK já existe — V3).

**Design:** seção recolhida "Arquivados (N)" no fim da lista de links do painel; restaurar em um clique; excluir com confirmação em duas etapas.

**Aceite:** arquivar preserva cliques históricos em /painel/metricas; restaurar volta ao grupo original na última posição.

---

## Item 2 — Embeds essenciais (YouTube e Google Maps)

**O que é:** um link do YouTube pode virar player embutido; um endereço pode virar mapa embutido. Grátis (é grátis no Linktree — regra da decisão de planos).

**Portão de reavaliação:**
- Embed abre inline na página (iframe direto) ou expande ao toque (thumbnail → iframe sob demanda)? Recomendado: **sob demanda** — iframes de YouTube pesam e a página do Ramo é leve por princípio (analytics cookieless combina com não carregar tracker do YouTube sem gesto do visitante; usar `youtube-nocookie.com`).
- Maps: iframe do Google Maps embed (sem API key para embed básico) ou link estático + imagem? Recomendado: iframe `google.com/maps?q=...&output=embed` sob demanda, mesmo padrão.
- Privacidade: documentar no site que embeds de terceiros só carregam após o toque (coerência LGPD).

**Arquitetura sugerida:** campo `embed varchar(10)` no link (`null | 'youtube' | 'mapa'`) OU detecção automática pela URL no frontend (youtube.com/watch, maps.google) com opt-in do dono no cartão ("Mostrar como player"). Recomendado: detecção + opt-in, coluna única `embed_enabled boolean`. `PageRenderer` renderiza thumbnail com botão play/mapa; clique injeta o iframe (`loading="lazy"`, `title` acessível).

**Design:** o contêiner do embed herda `--radius-link` do tema do dono; placeholder com cor do card do tema.

**Aceite:** vídeo toca inline; mapa mostra o pin certo; nada de rede para YouTube/Google antes do clique (verificar na aba Network); `prefers-reduced-motion` sem autoplay.

---

## Item 3 — Lock de link (senha ou código)

**O que é:** link que só abre após digitar uma senha/código definido pelo dono (cupom para clientes, conteúdo de alunos, lista VIP).

**Portão de reavaliação:**
- O lock protege O DESTINO de verdade? Não — a URL continua alcançável para quem a tiver; o lock é fricção intencional, não segurança. Comunicar isso no painel ("proteção leve") para não vender falsa segurança. Confirmar que isso atende o caso de uso do dono.
- Verificação client-side (hash na resposta pública) é aceitável? Recomendado: **não** — endpoint `POST /public/pages/{slug}/links/{id}/unlock` com o código, resposta traz a URL; a URL protegida NUNCA vai na resposta pública. Rate limit no endpoint (reusar o rate limiter existente).
- Código armazenado como hash (BCrypt é caro para isso; SHA-256 com salt da página basta — não é credencial de usuário)? Decidir na implementação com o padrão de segurança do repo.

**Arquitetura sugerida:** colunas `lock_code_hash varchar(64)`, `lock_hint varchar(80)` no link; resposta pública marca `locked: true` e OMITE `url`; renderer mostra cadeado + form inline de código; unlock devolve `{ url }` e o clique conta no analytics normalmente.

**Design:** form de código inline no card (tokens do dono), mensagem de erro gentil ("Código não confere"). `// PLAN-GATE: Pro`.

**Aceite:** URL ausente do payload público (conferir no DevTools); código certo abre em nova aba; 5 erros seguidos → rate limit com Problem Details pt-BR.

---

## Item 4 — Captura de contatos (LGPD)

**O que é:** bloco "Receber novidades": visitante deixa nome + WhatsApp/e-mail com consentimento explícito; dono vê lista e exporta CSV.

**Portão de reavaliação (item mais sensível da fase):**
- LGPD: finalidade declarada no bloco, checkbox de consentimento NÃO pré-marcado, data/hora do consentimento gravada, exclusão a pedido (o dono apaga contato). Revisar texto com cuidado antes de codar.
- Anti-spam/abuso: rate limit por IP no endpoint público + honeypot field. Sem CAPTCHA (fricção e coerência de privacidade).
- E-mail x WhatsApp: para negócio local BR, WhatsApp > e-mail. Campo único "como te chamamos?" com telefone OU e-mail? Recomendado: dois campos opcionais, pelo menos um obrigatório.
- Onde o dono vê os contatos? Nova aba `/painel/contatos` com busca simples + exportar CSV + excluir.

**Arquitetura sugerida:** tabela nova `contact` (id, page_id, name varchar(80), email varchar(254) null, phone varchar(20) null, consent_text varchar(200), created_at, unique parcial por page+email/phone para dedupe); endpoint público `POST /public/pages/{slug}/contacts` (202, rate-limited); painel `GET /my/contacts` + `DELETE /my/contacts/{id}` + `GET /my/contacts/export` (CSV UTF-8 BOM para Excel BR). `// PLAN-GATE: Pro (2.000) / Negócios (ilimitado)`.

**Design:** bloco público com tokens do dono, uma linha de finalidade ("para receber novidades do {nome}"); painel com tabela `adm-*` simples.

**Aceite:** consentimento gravado com timestamp; CSV abre no Excel com acentos corretos; contato duplicado não duplica; IP não é armazenado (coerência com analytics).

---

## Item 5 — Cartão de visita digital (Wallet)

**O que é:** evolução do vCard: página própria de cartão (QR + dados + "salvar contato") e passe para Apple/Google Wallet.

**Portão de reavaliação (maior custo/risco da fase — pode ser cortado pela metade):**
- **Apple Wallet exige certificado de desenvolvedor Apple (US$ 99/ano) e assinatura de passes; Google Wallet exige conta de emissor aprovada.** Sem essas contas, o passe não existe. Recomendado: **MVP = "cartão digital" sem Wallet** — rota pública `/c/{slug}` com layout de cartão (nome, foto, telefone, e-mail, QR da página, botão vCard) — e Wallet só quando/se as contas existirem. Reavaliar o interesse real antes de pagar a Apple.
- A captura "quem escaneou deixa o contato" (como o Linktree faz) reusa o Item 4 — implementar depois dele.

**Arquitetura sugerida (MVP):** rota `/c/:slug` no frontend renderizando dados públicos existentes (vCard + QR endpoints atuais). Zero backend novo. Wallet: plano próprio futuro.

**Design:** cartão em proporção 85,6×54 mm (cartão físico), tema do dono, tipografia grande, funciona como "cartão na tela" para mostrar em pessoa.

**Aceite:** /c/{slug} carrega em < 1s, QR escaneável da tela de outro celular, botão baixa o .vcf correto.

---

## Checklist de fechamento da fase

- [ ] Portões de reavaliação com decisão registrada por item.
- [ ] `.\mvnw.cmd verify` + `npm run build && npm test` verdes.
- [ ] Docs de API atualizados; `docs/proximos-passos.md` atualizado.
- [ ] Rate limits verificados nos endpoints públicos novos (unlock, contacts).
- [ ] Verificação manual de ponta a ponta com a conta demo.
