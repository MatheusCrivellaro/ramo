# Revisão de conteúdo do site de marketing — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicar a copy aprovada na spec `docs/superpowers/specs/2026-07-10-conteudo-marketing-design.md` — home e quatro abas do site de marketing, só conteúdo.

**Architecture:** Troca de strings em componentes React existentes. Nenhum componente novo, nenhuma rota nova. Única exceção de CSS (bounded): dar aos novos textos o mesmo estilo que seus equivalentes já têm (`.mkt-claim__hint` espelhando `.mkt-claim__error`; título/parágrafo dos cards de cenário espelhando `blockquote`/`figcaption` atuais) — visualmente nada novo.

**Tech Stack:** React 19 + TypeScript + Vite. Verificação: `npm run build` (type check), `npm test`, `npm run lint` em `frontend/`.

## Global Constraints

- Todo texto em pt-BR, voz do doc `docs/identidade-visual.md §Voz e escrita` (verbos ativos, sem exclamações em série).
- Nenhuma mudança de layout/design; CSS só nas duas exceções acima, espelhando estilos existentes.
- Commits com prefixo conventional-commit, mensagens em pt-BR.
- Nenhum teste existente referencia copy de marketing (verificado); não criar testes de string.
- Rota da demo é interna: `/cafejardim` (usar `<Link>`), exibida como `ramo.bio/cafejardim`.

---

### Task 1: Hero, title, cartazes e CTA final da home

**Files:**
- Modify: `frontend/src/pages/marketing/HomePage.tsx`

**Interfaces:** nada consumido/produzido (strings locais).

- [ ] **Step 1: Title da página** — linha 124: `usePageTitle('Ramo — seus links num só ramo')` → `usePageTitle('Ramo — link na bio com PIX, horários e sua cara')`
- [ ] **Step 2: Hero** — eyebrow `Link na bio · feito no Brasil` → `O link na bio brasileiro`; H1 `Seus links num só <em>ramo</em>.` → `Tudo seu, num <em>link só</em>.`; lead → `O Ramo cria sua página com endereço único — ramo.bio/você — reunindo WhatsApp, cardápio, PIX, redes e o que mais você quiser mostrar. Cole na bio do Instagram e pronto: seu cliente encontra tudo num toque.`
- [ ] **Step 3: Cartaz Guardião** — `Checamos seus links de tempos em tempos.` → `Checamos seus links todos os dias.`
- [ ] **Step 4: Cartaz Métricas** — título `Números sem <em>cookies</em>.` → `Saiba o que <em>funciona</em>.`; texto → `Veja quantas pessoas visitaram sua página e o que mais clicaram, dia a dia — e descubra se o cardápio novo vingou. Tudo sem rastrear ninguém: sem cookies, sem guardar IP, alinhado à LGPD de fábrica.`
- [ ] **Step 5: Vitrine** — no `<p className="mkt-vitrine__mais">`, após o botão, adicionar ` <Link to="/cafejardim" className="mkt-header__link">Ou visite uma página de verdade: ramo.bio/cafejardim →</Link>`
- [ ] **Step 6: CTA final** — entre o título e o `ClaimLinkField`, adicionar `<p className="mkt-cta-final__apoio">Grátis pra sempre, sem cartão — sua página no ar em um minuto.</p>`; adicionar em `marketing.css`, junto às regras `.mkt-cta-final`: `.mkt-cta-final__apoio { margin: 0 0 var(--space-4); font-size: var(--text-small); opacity: 0.85; }` (espelha texto de apoio existente; nada visualmente novo)
- [ ] **Step 7: Verificar e commitar** — `npm run build` OK → `git commit -m "feat: hero definidor e copy beneficio-primeiro na home"`

### Task 2: CenaMontagem → "Como funciona" em 3 passos

**Files:**
- Modify: `frontend/src/components/marketing/CenaMontagem.tsx`

- [ ] **Step 1:** `ETAPAS` (5 itens) → 3 itens: `Garanta seu endereço — ramo.bio/você, grátis e sem cartão` · `Monte sua página — links, PIX, horários, contato e o tema com a sua cara` · `Cole o link na bio — Instagram, TikTok, WhatsApp: tudo seu, num lugar só`
- [ ] **Step 2:** eyebrow `Sua página em minutos` → `Como funciona`; título `Ela se monta <em>sozinha</em>.` → `No ar em <em>três passos</em>.`; `aria-label` da section → `Como uma página Ramo entra no ar`
- [ ] **Step 3:** build OK → `git commit -m "feat: bloco como-funciona em tres passos na home"`

### Task 3: Microcopy do ClaimLinkField (hint no hero)

**Files:**
- Modify: `frontend/src/components/marketing/ClaimLinkField.tsx`, `frontend/src/pages/marketing/HomePage.tsx`, `frontend/src/styles/marketing.css`

**Interfaces:** Produces: prop opcional `hint?: string` em `ClaimLinkField`.

- [ ] **Step 1:** `ClaimLinkField` ganha prop `hint?: string`; renderiza após a row (antes do erro): `{hint ? <p className="mkt-claim__hint">{hint}</p> : null}`
- [ ] **Step 2:** CSS espelhando `.mkt-claim__error` (cor muted): `.mkt-claim__hint { font-size: var(--text-small); color: var(--mkt-samambaia); margin: var(--space-2) 0 0; }` + override no CTA final junto ao de erro existente (linha ~920): `.mkt-cta-final .mkt-claim__hint { color: rgba(253, 251, 243, 0.75); }`
- [ ] **Step 3:** No hero da home: `<ClaimLinkField hint="Grátis, sem cartão. No ar em um minuto — e o endereço é de quem chega primeiro." />`. CTA final continua sem hint (já tem a linha de apoio da Task 1 — evita redundância).
- [ ] **Step 4:** build OK → `git commit -m "feat: microcopy de apoio no campo garantir meu link"`

### Task 4: Depoimentos → cenários "Pra quem é"

**Files:**
- Modify: `frontend/src/pages/marketing/HomePage.tsx`, `frontend/src/styles/marketing.css`

- [ ] **Step 1:** `DEPOIMENTOS` → `CENARIOS`: `[{ simbolo: '☕', titulo: 'Pro café do bairro', texto: 'Cardápio que aparece na hora do almoço, chave PIX no balcão e "aberto agora" respondendo antes do direct.' }, { simbolo: '✂', titulo: 'Pra barbearia', texto: 'Agenda, endereço, salvar contato num toque e QR impresso na vitrine.' }, { simbolo: '✦', titulo: 'Pra quem cria conteúdo', texto: 'Todos os canais, parcerias e projetos numa página com a sua cara, sem pagar em dólar.' }]`
- [ ] **Step 2:** JSX: `figure/blockquote/figcaption` → `<article className="mkt-depoimento">` com `<header className="mkt-depoimento__quem"><span className="mkt-depoimento__avatar" aria-hidden="true">{simbolo}</span><h3>{titulo}</h3></header><p>{texto}</p>`; eyebrow `Quem usa` → `Pra quem é`; remover o `<p className="mkt-depoimentos__nota">` (disclaimer) e a regra CSS `.mkt-depoimentos__nota` órfã.
- [ ] **Step 3:** CSS espelhando o visual atual (mesmos valores das regras `blockquote`/`figcaption` existentes, que podem ser removidas se ficarem órfãs): `.mkt-depoimento__quem { display: flex; align-items: center; gap: var(--space-3); margin-bottom: var(--space-4); } .mkt-depoimento__quem h3 { margin: 0; font-size: var(--text-small); } .mkt-depoimento > p { margin: 0; font-size: 1rem; line-height: 1.5; }`
- [ ] **Step 4:** build OK → `git commit -m "feat: cenarios pra-quem-e no lugar dos depoimentos ilustrativos"`

### Task 5: /recursos — aprofundar cartazes e 2 cards novos

**Files:**
- Modify: `frontend/src/pages/marketing/FeaturesPage.tsx`

- [ ] **Step 1:** Cartaz PIX: texto ganha fecho ` O cliente no balcão paga olhando pro seu QR, sem digitar nada.` (substitui `— sem cliente digitando CNPJ errado.` para não duplicar ideia: novo texto = `Chega de chave colada na bio como texto solto. Um bloco especial copia sua chave na hora e mostra o QR para quem prefere apontar a câmera. O cliente no balcão paga olhando pro seu QR, sem digitar nada.`)
- [ ] **Step 2:** Cartaz Guardião: `de tempos em tempos` → `todos os dias`; fecho vira `O vídeo que saiu do ar no domingo, você fica sabendo no domingo — só você vê o aviso, sem constrangimento público.` (texto completo: `Checamos seus links todos os dias. Se algum sair do ar, você fica sabendo antes do cliente. O vídeo que saiu do ar no domingo, você fica sabendo no domingo — só você vê o aviso, sem constrangimento público.`)
- [ ] **Step 3:** Cartaz Métricas: título `Saiba o que <em>funciona</em>.`; texto = versão da home + ` Sua página não precisa de banner de consentimento — e seu público não é produto.`
- [ ] **Step 4:** `RECURSOS_EXTRAS` ganha 2 itens: `{ chip: 'Organização', titulo: 'Grupos dobráveis', texto: 'Junte links em grupos que abrem e fecham — cardápio, serviços, redes — e a página fica curta mesmo com muito conteúdo.' }` e `{ chip: 'Atmosfera', titulo: 'Tema Vivo', texto: 'Sua página acompanha o dia: tons quentes de manhã, noite escura depois do pôr do sol — se você deixar.' }`
- [ ] **Step 5:** build OK → `git commit -m "feat: recursos aprofundados e cards de grupos e tema vivo"`

### Task 6: /planos — lead, blurb, glossário e FAQ

**Files:**
- Modify: `frontend/src/pages/marketing/PricingPage.tsx`, `frontend/src/data/plans.ts`

- [ ] **Step 1:** Lead: `Os planos pagos abrem em breve — quem começar agora não perde nada.` → `Os planos pagos abrem em breve — quem começar agora garante o endereço e fica no Grátis para sempre: nada expira, nada é apagado.`
- [ ] **Step 2:** `plans.ts` blurb do Business → `Para marcas que querem domínio próprio e a página sem a marca Ramo.`
- [ ] **Step 3:** Após a tabela (mesma section, antes do fechamento), glossário com `FaqItem`s sob um `<h3 className="mkt-eyebrow">O que é cada coisa</h3>`… — usar a estrutura mais simples que o markup existente permita: lista `<ul>` simples com `<li><b>Termo</b> — definição</li>`:
  - `Grupos dobráveis — links agrupados que o visitante abre e fecha, como um cardápio por seções.`
  - `Guardião de links — checagem diária dos seus links; se um quebrar, só você é avisada.`
  - `Tema Vivo — a página acompanha o dia: tons quentes de manhã, escura à noite, se você deixar.`
  - `Destaque inteligente — realce automático do link certo na hora certa (Pro, em breve).`
  - `Analytics avançado — além de views e cliques por dia: origem, período e comparações (Pro, em breve).`
- [ ] **Step 4:** Novo `FaqItem` no fim de "Dúvidas de cobrança": pergunta `O que acontece se eu nunca pagar nada?` → `Nada. O Grátis não expira, não corta recursos com o tempo e sua página continua no ar.`
- [ ] **Step 5:** build OK → `git commit -m "feat: glossario e promessas concretas em planos"`

### Task 7: /exemplos — em ação + demo linkada

**Files:**
- Modify: `frontend/src/pages/marketing/ExamplesPage.tsx`

- [ ] **Step 1:** H1 `Uma página, quatro <em>climas</em>.` → `Veja o Ramo <em>em ação</em>.`; lead → `O mesmo café em quatro climas — e uma página de verdade para você fuçar à vontade. Todos os temas personalizáveis: cor de acento livre, forma dos botões e par tipográfico.`
- [ ] **Step 2:** Antes dos filtros: `<p className="mkt-vitrine__mais"><Link to="/cafejardim" className="mkt-btn-carimbo">Visitar a demo: ramo.bio/cafejardim →</Link></p>` (importar `Link`)
- [ ] **Step 3:** Captions: `Café · tema Mata — cardápio, PIX e horários de balcão` · `Bar · tema Noite — clima escuro pra quem abre tarde` · `Barbearia · tema Areia — agenda e contato num toque` · `Criadora · tema Ipê — canais e projetos num lugar só`
- [ ] **Step 4:** build OK → `git commit -m "feat: exemplos com demo real linkada e contexto por tema"`

### Task 8: /ajuda + rodapé

**Files:**
- Modify: `frontend/src/pages/marketing/HelpPage.tsx`, `frontend/src/components/marketing/MarketingFooter.tsx`

- [ ] **Step 1:** Grupo "Começando" ganha, como primeira pergunta, `O que é “link na bio”?` → `É o único link que o Instagram e o TikTok deixam você mostrar no perfil. Como só cabe um, ferramentas como o Ramo criam uma página que reúne todos os seus links — aí o único link vira a porta de entrada para tudo.`
- [ ] **Step 2:** Fim do grupo "Começando": `Por que o Ramo e não outra ferramenta de link na bio?` → `O Ramo nasceu para o Brasil: PIX nativo, “aberto agora” com seus horários, preço em real e analytics sem cookies alinhado à LGPD. E o plano Grátis não é amostra — é página completa.` e `Como fico sabendo se um link meu quebrou?` → `O Guardião checa seus links todos os dias. Se algum sair do ar, o aviso aparece no seu painel, em Saúde — só você vê, e nada muda na sua página até você decidir.`
- [ ] **Step 3:** Rodapé: `Seus links num só ramo.` → `O link na bio brasileiro — sua página, seus links, num endereço só.`
- [ ] **Step 4:** build OK → `git commit -m "feat: ajuda para leigos e tagline definidora no rodape"`

### Task 9: Verificação final

- [ ] **Step 1:** `npm run build` — Expected: sucesso sem erros de tipo
- [ ] **Step 2:** `npm test` — Expected: suíte passa
- [ ] **Step 3:** `npm run lint` — Expected: sem erros
- [ ] **Step 4:** `git grep -n "Histórias ilustrativas\|de tempos em tempos\|num só ramo" frontend/src` — Expected: nenhum resultado
- [ ] **Step 5:** Subir `npm run dev` e conferir home e 4 abas renderizando a copy nova (smoke visual)
