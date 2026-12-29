# Fase 4 — Manter e Amplificar o Que Só Nós Temos: Plano de Escopo

> **Para trabalhadores agênticos:** plano de ESCOPO. Cada item passa pelo portão de reavaliação e ganha plano detalhado via `superpowers:writing-plans` antes de executar. Herda as Restrições Globais e de Design do plano geral.

**Goal:** transformar os diferenciais existentes (Guardião, Aberto agora, analytics LGPD, PIX, identidade visual) de "features que existem" em "razões visíveis para escolher o Ramo" — parte produto, parte marketing.

**Ordem sugerida:** 1. Marketing dos diferenciais → 2. /recursos com comparativo honesto → 3. Alertas do Guardião → 4. Polimento Caule/Tema Vivo.

---

## Item 1 — Marketing dos diferenciais na home

**O que é:** a home (`/`, identidade Ipê Cartaz) ganha três blocos acima da dobra ou logo após o hero, um por diferencial-âncora: **PIX na bio** ("receba sem taxa"), **Aberto agora** ("sua página sabe seu horário") e **métricas sem espiar** ("LGPD de verdade: sem cookies, sem IP").

**Portão de reavaliação:**
- A home atual já tem seções de recursos? Ler `frontend/src/components/marketing/` e a página da rota `/` antes de propor estrutura — AMPLIAR o que existe, não duplicar. Se já houver vitrine de recursos, o trabalho é reordenar/reescrever para que os 3 diferenciais venham primeiro, com copy nova.
- Tom da copy: afirmativo sem citar concorrente na home (a comparação direta vive em /recursos ou /planos). Validar com o dono.

**Arquitetura sugerida:** componentes de seção em `src/components/marketing/` seguindo os padrões `mkt-*` existentes; demo viva onde couber (ex.: mini-preview do label "Aberto · fecha às 18h" mudando por hora simulada; QR PIX ilustrativo).

**Design:** identidade Ipê Cartaz (`--mkt-*`); ilustrações leves reusando os motivos botânicos; sem screenshots pesados — preferir mini-componentes reais (o próprio PageRenderer em miniatura já existe como padrão de preview no produto).

**Aceite:** Lighthouse da home ≥ 90 em performance/a11y após as seções novas; copy revisada em pt-BR; responsivo até 360px.

---

## Item 2 — /recursos com comparativo honesto

**O que é:** a página `/recursos` ganha uma tabela "Ramo × outros link-in-bio" com os pontos onde ganhamos por design (PIX, horários, Guardião, LGPD, português, preço) — factual, sem FUD.

**Portão de reavaliação:**
- Citar "Linktree" nominalmente ou "outras ferramentas"? Comparativo nominal é legal no Brasil se factual e verificável (publicidade comparativa), mas decide o dono; alternativa neutra: "ferramentas internacionais".
- Cada linha da tabela precisa ser verificável na data (prints/fontes arquivadas em `docs/`); revisar sempre que a concorrência mudar — adicionar nota "comparativo de {data}".

**Arquitetura sugerida:** dados do comparativo em um TS tipado (`src/data/comparativo.ts`, padrão de `plans.ts`) para a tabela nunca divergir da fonte; seção na página `/recursos` existente.

**Design:** tabela na identidade Ipê Cartaz, versão mobile em cards empilhados (a tabela nunca rola horizontal no celular); chips ✓/— com contraste AA.

**Aceite:** todas as afirmações têm fonte registrada; página passa em a11y (navegação por teclado na tabela).

---

## Item 3 — Alertas do Guardião por e-mail

**O que é:** quando o Guardião marca um link como BROKEN, o dono recebe e-mail ("Seu link 'Cardápio' parou de responder") com link direto para /painel/saude.

**Portão de reavaliação (dependência dura, igual ao relatório semanal da Fase 2):**
- **Depende da fundação de e-mail transacional.** Se ela ainda não existir quando a Fase 4 rodar, implementar o degrau intermediário: **notificação in-app** (badge no item "Saúde" do menu do painel + card no topo do editor), e e-mail quando a fundação chegar.
- Anti-ruído: só alertar na TRANSIÇÃO OK→BROKEN (não a cada ciclo de 6h); um e-mail agregando todos os links quebrados do ciclo; cooldown de 24h por página.

**Arquitetura sugerida:** o `LinkGuardianService` já detecta transição de status — acrescentar publicação de evento de domínio (`LinkBrokenEvent`) e um listener que decide notificar (in-app agora; e-mail depois). Tabela `notification` simples (page_id, type, payload, read_at) se optar pelo in-app.

**Design (in-app):** badge discreto no menu lateral do painel (`adm-*`), card de aviso no editor com ação "ver saúde dos links". `// PLAN-GATE: Pro (e-mail); in-app grátis`.

**Aceite:** quebrar um link de teste gera exatamente 1 notificação; consertar e quebrar de novo gera outra; nada notifica em UNCHECKED→OK.

---

## Item 4 — Polimento do Caule e do Tema Vivo

**O que é:** os dois elementos-assinatura ganham um passe de qualidade: performance, acessibilidade e presença no onboarding (hoje `showStem` nasce desligado — V4 — e muita gente nunca descobre).

**Portão de reavaliação:**
- Por que o Caule nasce desligado? Recuperar o histórico (V4 diz "caule desligado por padrão") — se foi performance/estética, o polimento ataca a causa; se foi gosto, o caminho é descoberta (mostrar no checklist da Fase 1 um passo "experimente o Caule"? — reavaliar com o dono).
- Tema Vivo: medir se a atmosfera por hora respeita `prefers-reduced-motion` e `prefers-contrast: more` em TODOS os presets; auditar contraste AA nas variações de madrugada/noite.
- Lembrete de identidade: esses elementos NÃO precisam seguir a identidade do site do Ramo — servem ao estilo do dono. A régua é só legibilidade e performance.

**Arquitetura sugerida:** perfil de performance do SVG do Caule em página com 30+ links (medir com o profiler do React/DevTools; simplificar path ou memoizar medidas se necessário); snapshot visual dos 4 presets × 4 fases do dia do Tema Vivo (playwright futuro — por ora, roteiro manual documentado em `docs/`).

**Aceite:** nenhuma queda de frame perceptível ao rolar com Caule ativo em celular médio; AA verificado nas 16 combinações; `prefers-reduced-motion` desliga crescimento do Caule e transições do Tema Vivo.

---

## Checklist de fechamento da fase

- [ ] Portões com decisão registrada por item.
- [ ] Home e /recursos revisadas por leitura em voz alta (copy pt-BR natural).
- [ ] Fontes do comparativo arquivadas em `docs/`.
- [ ] `.\mvnw.cmd verify` + `npm run build && npm test` verdes; Lighthouse da home ≥ 90.
- [ ] `docs/proximos-passos.md` atualizado — e retro rápida: o que as 4 fases mudaram nos números (cadastros, páginas publicadas)?
