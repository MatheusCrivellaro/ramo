# Plano Geral — Implementação da Análise Competitiva (Ramo × Linktree)

> **Para trabalhadores agênticos:** este é o documento-mestre. A execução acontece pelos planos de fase (links abaixo). A Fase 1 já está em nível de tarefa; as Fases 2–4 têm um portão de reavaliação e ganham seu plano detalhado (via skill `superpowers:writing-plans`) imediatamente antes de serem executadas.

**Objetivo:** implementar as propostas da análise competitiva (artifact "Ramo × Linktree — Análise competitiva", 10/07/2026) em 4 fases sequenciais, mantendo o posicionamento "a página do negócio local brasileiro".

**Arquitetura geral:** cada fase produz software funcionando e testado de ponta a ponta (migration → API → painel → página pública). Nenhuma fase depende de billing: recursos que serão pagos (decisão de planos de 10/07/2026) nascem livres e recebem o gate quando o billing existir.

## As 4 fases

| Fase | Nome | Conteúdo | Plano |
|---|---|---|---|
| 1 | Alterações baratas | Toggle liga/desliga por link, cliques inline no editor, compartilhar link, bloco de texto, SEO da página, checklist de onboarding | `2026-07-10-fase-1-alteracoes-baratas.md` (detalhado, pronto para executar) |
| 2 | Novos diferenciais | PIX BR Code, modo férias, wa.me com mensagem pronta, kit de divulgação impresso, catálogo "Pedir no WhatsApp", avaliações do Google, relatório semanal | `2026-07-10-fase-2-novos-diferenciais.md` (escopo + portões de reavaliação) |
| 3 | Alterações médias | Arquivar link, lock de link (senha/código), embeds (YouTube/Maps), captura de contatos, cartão de visita digital | `2026-07-10-fase-3-alteracoes-medias.md` (escopo + portões) |
| 4 | Manter e amplificar | Alertas do Guardião por e-mail, amplificação no marketing (PIX/Aberto agora/LGPD), /recursos com comparativo, polimento Caule/Tema Vivo | `2026-07-10-fase-4-amplificar-diferenciais.md` (escopo + portões) |

**Por que esta ordem:** a Fase 1 muda a percepção de qualidade do painel com dias de trabalho (ergonomia primeiro). A Fase 2 vem antes das médias porque são os itens que diferenciam o produto no mercado — e o usuário pediu reavaliação cuidadosa de cada um antes de implementar. A Fase 3 traz paridade seletiva com o Linktree. A Fase 4 colhe: transforma o que já existe em argumento de marketing e alertas proativos.

## Restrições globais (valem para TODAS as tarefas de TODAS as fases)

- **Idioma:** todo texto de UI, mensagens de erro de API e docs em **pt-BR**. Erros de API em RFC 9457 Problem Details.
- **Commits:** prefixos convencionais (`feat:`, `fix:`, `docs:`…), mensagens em pt-BR como no histórico (`git log`).
- **Docs são fonte de verdade:** toda mudança de endpoint atualiza `docs/api-contrato.md` (público) e/ou `docs/api-painel.md` (painel) na MESMA tarefa.
- **Schema:** só via migration Flyway nova (`backend/src/main/resources/db/migration/V<N>__nome.sql`), sintaxe PostgreSQL compatível com H2 `MODE=PostgreSQL`. `day` é palavra reservada no H2 — nunca usar como nome de coluna.
- **Segurança (não enfraquecer):** sanitização de URL em dupla camada (Bean Validation + service), 404 idênticos para recurso alheio/inexistente, nada de dados pessoais em analytics, SSRF guard no Guardião.
- **Testes:** backend `@SpringBootTest + @AutoConfigureMockMvc + @ActiveProfiles("test")` (padrão de `PublicPageIntegrationTest`); rodar com `.\mvnw.cmd verify` em `backend/`. Frontend: `npm test` (vitest) e `npm run build` (type check) em `frontend/`.
- **Um renderer só:** a página pública é SEMPRE `src/components/PageRenderer/` — nunca criar um segundo renderer. Preview do painel passa por `adminPreviewMapper.ts` (não filtra agenda/publicação de propósito) e `openNowPreview.ts`.

## Restrições de design (valem para TODAS as fases)

- **Painel** (`/painel`): componentes novos usam as classes/tokens `adm-*` de `src/styles/admin.css` (segue o tema do SO). Padrões existentes: confirmação inline em duas etapas (nunca `window.confirm`), `useAutosave` por seção, `SaveIndicator`, `ChipGroup` para opções. Todo campo de formulário com nome acessível.
- **Página pública** (`/:slug`): blocos novos (texto, BR Code, catálogo…) consomem os **tokens semânticos do tema do dono** (`--color-accent`, `--radius-link`, etc. de `src/styles/themes.css`) — eles herdam o estilo que o dono escolheu, não o da marca Ramo.
- **Elementos de personalização** (novos temas, fundos, estilos): **não precisam seguir a identidade do site do Ramo** — existem justamente para o dono expressar o estilo dele. A régua é: contraste WCAG AA em qualquer combinação, `prefers-reduced-motion` respeitado.
- **Marketing** (`/`, `/recursos`, `/planos`…): identidade **Ipê Cartaz** (`--mkt-*`, `src/components/marketing/`).
- HTML semântico sempre; animações novas com fallback para `prefers-reduced-motion`.

## Dependências e pendências conhecidas

- **Upload de imagem** e **e-mail transacional** NÃO fazem parte destas 4 fases (são fundação, plano próprio). Itens que dependem deles (relatório semanal, alertas por e-mail, OG image real) têm isso marcado no seu portão de reavaliação e podem ser adiados dentro da fase.
- **Gating por plano**: fora do escopo. Cada recurso que a decisão de planos marca como Pro/Negócios recebe um comentário `// PLAN-GATE: Pro` no ponto de entrada do backend para facilitar o gate futuro.
- **OG image / preview de compartilhamento**: a SPA não serve meta tags por página para crawlers sem JS (WhatsApp). A Fase 1 entrega os campos de SEO + `document.title`; o render server-side de meta tags é followup registrado em `docs/proximos-passos.md`.

## Fluxo de execução recomendado

1. Executar a Fase 1 com `superpowers:subagent-driven-development` (uma tarefa por subagente, revisão entre tarefas) ou `superpowers:executing-plans`.
2. Ao concluir cada fase: `.\mvnw.cmd verify` + `npm run build && npm test` verdes, atualizar `docs/proximos-passos.md`, e rodar o portão de reavaliação da fase seguinte ANTES de detalhá-la.
3. O portão de reavaliação de cada fase é uma conversa curta com o dono do produto: as perguntas já estão listadas em cada plano de fase.
