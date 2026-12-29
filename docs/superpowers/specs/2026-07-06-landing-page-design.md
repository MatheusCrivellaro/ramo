# Site de marketing do ramo.bio — Design

Data: 2026-07-06 · Status: aprovado pelo usuário (revisão 2 — multi-página)

## Objetivo

Site institucional multi-página no frontend existente que apresenta o produto, detalha recursos e planos (com comparativo) e leva o visitante ao cadastro (`/criar`). Referência de estrutura e simplicidade: linktr.ee. Referência visual: exclusivamente a identidade Ramo (`docs/identidade-visual.md`).

## Decisões tomadas

- **Abordagem**: rotas novas no app React atual (a rota `/` deixa de redirecionar para `/cafejardim`). Sem site separado, sem prerender/SSG por enquanto.
- **Estrutura**: site multi-página — Home, Recursos, Planos, Exemplos, Ajuda — cada página focada e detalhada no seu assunto, em vez de landing única.
- **Planos**: três faixas — Grátis R$ 0, Pro R$ 12/mês, Business R$ 29/mês. Cobrança ainda não existe; todos os botões levam a `/criar` e os pagos exibem "pagamento em breve — comece grátis".
- **Conteúdo**: 100% estático em PT-BR, hardcoded nos componentes. Sem CMS, sem chamadas de API.
- **Sem depoimentos fictícios.**

## Arquitetura

### Rotas (frontend)

`MarketingLayout` (header + footer + `<Outlet/>`) com rotas aninhadas em `App.tsx`, declaradas antes de `/:slug`:

| Rota | Página | Arquivo |
|---|---|---|
| `/` | Home | `frontend/src/pages/marketing/HomePage.tsx` |
| `/recursos` | Recursos | `frontend/src/pages/marketing/FeaturesPage.tsx` |
| `/planos` | Planos | `frontend/src/pages/marketing/PricingPage.tsx` |
| `/exemplos` | Exemplos | `frontend/src/pages/marketing/ExamplesPage.tsx` |
| `/ajuda` | Ajuda (FAQ) | `frontend/src/pages/marketing/HelpPage.tsx` |

- Componentes compartilhados em `frontend/src/components/marketing/`: header, footer, mockup de celular (`PhoneMockup` — frame que renderiza `PageRenderer` com `mockCafeJardim` em escala reduzida, aceitando preset de tema), cartão de plano, faixa CTA final.
- Scroll volta ao topo a cada mudança de rota (componente `ScrollToTop`; scroll suave só sem `prefers-reduced-motion`).
- Ajuste no `RegisterPage.tsx`: inicializar o estado `slug` a partir do query param `?slug=` (via `useSearchParams`), marcando `slugTouched` para o slugify automático do nome não sobrescrever.
- Cada página define `document.title` próprio ("Ramo — todos os seus links num só ramo", "Planos — Ramo", etc.).

### Backend

Adicionar ao `Slugs.RESERVED` (`backend/src/main/java/bio/ramo/api/common/Slugs.java`): `recursos`, `planos`, `exemplos`, `modelos`, `entrar`, `criar`, `painel`. (`ajuda` já está na lista; `entrar`/`criar`/`painel` são rotas atuais que estavam desprotegidas.)

## Header e footer (todas as páginas)

- **Header** — estático (não sticky): wordmark "Ramo" (Bricolage Grotesque) → `/`; nav Recursos, Planos, Exemplos, Ajuda (link ativo destacado); "Entrar" → `/entrar`; botão primário ipê "Criar meu ramo" → `/criar`. Em mobile: wordmark + CTA + menu hambúrguer (disclosure simples, sem dependência nova).
- **Footer** — marca + tagline; colunas de links: Produto (Recursos, Planos, Exemplos, Ajuda), Conta (Entrar, Criar meu ramo), Exemplo (→ `/cafejardim`); "Feito no Brasil".

## As páginas

### Home (`/`)

1. **Hero** — headline "Todos os seus links num só ramo" + subtítulo sobre criadores e estabelecimentos. Campo composto: prefixo fixo `ramo.bio/` + input de slug + botão "Garantir meu link" → valida com o mesmo padrão do cadastro (3–30, minúsculas/números/hífen, inicia com letra/número) e navega para `/criar?slug=<valor>`; erro inline se inválido; vazio navega para `/criar` sem query. Ao lado (desktop) / abaixo (mobile): `PhoneMockup` com a página real do Café Jardim. Detalhe do caule: linha orgânica SVG sutil ligando headline ao mockup, animada uma única vez no load (mesma técnica do componente `Stem`) — único ponto de floração do site.
2. **Prévia de recursos** — 3 cards (Aberto agora, Botão PIX, Guardião de links) + link "Ver todos os recursos" → `/recursos`.
3. **Teaser de planos** — 3 mini-cards com nome e preço + link "Comparar planos" → `/planos`.
4. **CTA final** — faixa escura (`--ramo-mata`) com headline curta e botão ipê → `/criar`.

### Recursos (`/recursos`)

Uma seção dedicada por diferencial, alternando texto/visual esquerda-direita. Cada seção: eyebrow mono em caixa alta, título display, parágrafo detalhado (a dor + como o Ramo resolve) e visual ilustrativo (ícone grande ou micro-demo estática em CSS/SVG — ex.: badge "Aberto · fecha às 18h", botão PIX com toast "chave copiada"):

1. **Aberto agora** — horário de funcionamento com badge ao vivo e destaque automático de link no horário aberto.
2. **Botão PIX** — copia a chave com um toque, mostra QR.
3. **Salvar contato** — download de vCard.
4. **Links com agenda** — `publicarEm`/`expirarEm`, promoções aparecem e somem sozinhas.
5. **Guardião de links** — checagem periódica, aviso só para o dono.
6. **Analytics sem cookies** — LGPD-friendly, sem banner de cookies.

Fecha com faixa CTA → `/criar`.

### Planos (`/planos`)

1. **3 cards de plano** lado a lado (empilham em mobile):
   - **Grátis · R$ 0** — página completa, links ilimitados, botão PIX, salvar contato, aberto agora, analytics básico. Botão "Começar grátis".
   - **Pro · R$ 12/mês** — selo "Popular" (micro-uso do amarelo flor); tudo do Grátis + analytics avançado, temas premium, destaque inteligente, grupos ilimitados. Botão "Começar grátis" + nota "pagamento em breve".
   - **Business · R$ 29/mês** — tudo do Pro + domínio próprio, remoção da marca Ramo, suporte prioritário. Botão "Começar grátis" + nota "pagamento em breve".
2. **Tabela comparativa completa** — linhas = recursos (agrupadas: Página, Recursos brasileiros, Analytics, Personalização, Suporte), colunas = 3 planos, checkmarks/valores. Responsiva: rolagem horizontal contida em mobile.
3. **Mini-FAQ de cobrança** — 3 perguntas (posso mudar de plano?, preciso de cartão?, quando os pagos abrem?).
4. Faixa CTA → `/criar`.

### Exemplos (`/exemplos`)

Galeria dos 4 presets de tema — mata, noite, areia, ipê — cada um num `PhoneMockup` renderizando o Café Jardim com aquele preset aplicado, nome do tema e botão "Começar com este tema" → `/criar`. Grade 2×2 desktop, coluna única mobile.

### Ajuda (`/ajuda`)

FAQ agrupado por tema, `<details>` nativos estilizados, ~4 perguntas por grupo:

- **Começando** — o que é o Ramo; como crio minha página; posso usar no Instagram/TikTok; funciona para loja física?
- **Planos e cobrança** — quanto custa; preciso de cartão?; quando os planos pagos abrem?; posso cancelar?
- **Privacidade e LGPD** — que dados vocês coletam dos visitantes; usa cookies?; como excluo minha conta; a chave PIX fica exposta?

## Visual

- Paleta: fundo névoa, tinta mata, CTA sempre ipê; seções alternam névoa/branco; uma única seção escura por página (faixa CTA final). Amarelo flor apenas em micro-detalhes (selo "Popular").
- Tipografia: Bricolage Grotesque (display), Instrument Sans (corpo), Spline Sans Mono (eyebrows de seção em caixa alta com tracking largo).
- Forma: raio 14px nos cards, bordas 1px samambaia a 35%, sem sombras pesadas.
- Movimento: mínimo — hover/foco padrão; caule anima só no hero da Home. Tudo desligado com `prefers-reduced-motion`.
- Contraste AA em todos os pares texto/fundo.

## Erros e casos extremos

- Slug inválido no hero → mensagem inline clara (mesma regra e tom do cadastro). Slug vazio → `/criar` sem query param.
- Rota de marketing tem precedência sobre `/:slug` pela ordem de declaração; slugs correspondentes ficam reservados no backend.

## Testes e verificação

O frontend ainda não tem framework de teste (Vitest está no roadmap) — não será introduzido neste trabalho. Verificação: `tsc --noEmit` (via build), oxlint, build de produção e verificação manual no navegador (desktop e mobile: navegação entre as 5 páginas, menu mobile, fluxo hero → `/criar` com slug pré-preenchido, tabela comparativa em tela estreita). Backend: testes existentes continuam passando após o ajuste em `Slugs`.

## Fora de escopo

- Prerender/SSG e SEO avançado (meta tags básicas entram; og:image e afins ficam para depois).
- Cobrança real, checkout, seleção de plano no cadastro.
- Depoimentos, blog, multi-idioma, página "Sobre".
