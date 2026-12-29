# Revisão de conteúdo do site de marketing — design aprovado

**Data:** 2026-07-10 · **Escopo:** só conteúdo (strings). Nenhuma mudança de CSS,
layout ou estrutura de componente. Proposta completa com atual → proposto no
Artifact "Ramo — Diagnóstico de conteúdo e proposta"; decisões abaixo já
aprovadas pelo usuário (hero opção A; depoimentos viram cenários).

## Objetivo

O visitante leigo deve entender **o que o Ramo é** logo no início da home:
uma página de link na bio com endereço único que se cola na bio do
Instagram/TikTok. Conteúdo mais claro, mais concreto e sem prova social falsa.

## Home (`HomePage.tsx`)

### Hero (opção A — aprovada)
- Eyebrow: `O link na bio brasileiro`
- H1: `Tudo seu, num *link só*.` (em: "link só")
- Lead: `O Ramo cria sua página com endereço único — ramo.bio/você — reunindo
  WhatsApp, cardápio, PIX, redes e o que mais você quiser mostrar. Cole na bio
  do Instagram e pronto: seu cliente encontra tudo num toque.`
- Chips e selo: inalterados.
- Title da página: `Ramo — link na bio com PIX, horários e sua cara`

### Cartaz Guardião
- Texto: trocar `Checamos seus links de tempos em tempos.` por
  `Checamos seus links todos os dias.` (resto igual).

### Cartaz Métricas
- Título: `Saiba o que *funciona*.` (em: "funciona")
- Texto: `Veja quantas pessoas visitaram sua página e o que mais clicaram, dia
  a dia — e descubra se o cardápio novo vingou. Tudo sem rastrear ninguém: sem
  cookies, sem guardar IP, alinhado à LGPD de fábrica.`
- A frase `Seu público não é produto.` migra para o cartaz Métricas de
  /recursos (fecho do texto).

### Vitrine
- Manter tudo; adicionar, junto ao botão "Ver todos os exemplos", link para a
  demo real: `Ou visite uma página de verdade: ramo.bio/cafejardim →`
  (rota interna `/cafejardim`).

### Depoimentos → cenários (aprovado)
- Eyebrow: `Pra quem é` · Manchete mantida: `Feito para quem atende *gente*.`
- Mesmos 3 cards (mesmo markup/CSS), conteúdo vira cenário sem citação/nome:
  1. **Pro café do bairro** — cardápio que aparece na hora do almoço, chave PIX
     no balcão e "aberto agora" respondendo antes do direct.
  2. **Pra barbearia** — agenda, endereço, salvar contato num toque e QR
     impresso na vitrine.
  3. **Pra quem cria conteúdo** — todos os canais, parcerias e projetos numa
     página com a sua cara, sem pagar em dólar.
- Remover o disclaimer `Histórias ilustrativas…` (sem objeto).
- Nota: a estrutura `DEPOIMENTOS` (inicial/nome/negocio/frase) muda para o
  formato título+texto; ajuste mínimo no JSX do map mantendo classes. Se o
  markup `figure/blockquote` não couber semanticamente, trocar por `article`
  com as mesmas classes — sem tocar no CSS.

### CTA final
- Manter `Plante seu *ramo*.`; adicionar linha de apoio antes do campo:
  `Grátis pra sempre, sem cartão — sua página no ar em um minuto.`

## `CenaMontagem.tsx` — vira "Como funciona"

- Eyebrow: `Como funciona`
- Título: `No ar em *três passos*.` (em: "três passos")
- Etapas (de 5 para 3):
  1. `Garanta seu endereço — ramo.bio/você, grátis e sem cartão`
  2. `Monte sua página — links, PIX, horários, contato e o tema com a sua cara`
  3. `Cole o link na bio — Instagram, TikTok, WhatsApp: tudo seu, num lugar só`
- Ilustração do celular inalterada.

## `ClaimLinkField.tsx`

- Linha de apoio abaixo do campo (texto pequeno, classe existente ou `<p>` com
  classe nova sem CSS novo — usar classe utilitária já existente se houver;
  senão, reusar `mkt-vitrine__mais`/equivalente textual simples):
  `Grátis, sem cartão. No ar em um minuto — e o endereço é de quem chega primeiro.`
- Exibida nas duas ocorrências (hero e CTA final). Se precisar de estilo novo,
  parar e alinhar — escopo é conteúdo.

## `/recursos` (`FeaturesPage.tsx`)

- Cartazes ganham uma frase de cenário concreto cada (aprofundamento vs home):
  - PIX: fecho `O cliente no balcão paga olhando pro seu QR, sem digitar nada.`
  - Horários: manter texto atual (já aprofundado).
  - Guardião: mesma troca do "todos os dias" + fecho
    `O vídeo que saiu do ar no domingo, você fica sabendo no domingo.`
  - Métricas: mesmo texto novo da home + fecho `Seu público não é produto.`
- Grid "O resto do kit" cresce de 4 para 6 cards:
  - `Organização · Grupos dobráveis — Junte links em grupos que abrem e fecham
    — cardápio, serviços, redes — e a página fica curta mesmo com muito conteúdo.`
  - `Atmosfera · Tema Vivo — Sua página acompanha o dia: tons quentes de manhã,
    noite escura depois do pôr do sol — se você deixar.`

## `/planos` (`PricingPage.tsx`, `plans.ts`)

- Lead: trocar `— quem começar agora não perde nada.` por
  `— quem começar agora garante o endereço e fica no Grátis para sempre: nada
  expira, nada é apagado.`
- Blurb do Business (`plans.ts`): `Para marcas que querem domínio próprio e a
  página sem a marca Ramo.`
- Novo bloco "O que é cada coisa" (mini-glossário) sob a tabela, uma linha por
  termo: Grupos dobráveis, Guardião de links, Tema Vivo, Destaque inteligente,
  Analytics avançado. Usar markup existente (FaqItem ou lista simples com
  classes existentes).
- FAQ: nova pergunta `O que acontece se eu nunca pagar nada?` →
  `Nada. O Grátis não expira, não corta recursos com o tempo e sua página
  continua no ar.`

## `/exemplos` (`ExamplesPage.tsx`)

- H1: `Veja o Ramo *em ação*.` (em: "em ação")
- Lead: `O mesmo café em quatro climas — e uma página de verdade para você
  fuçar à vontade. Todos os temas personalizáveis: cor de acento livre, forma
  dos botões e par tipográfico.`
- Link destacado para a demo no topo (antes dos filtros), reutilizando
  `mkt-btn-carimbo` ou link simples: `Visitar a demo: ramo.bio/cafejardim →`
- Captions dos mockups ganham contexto de uso:
  - Mata: `Café · tema Mata — cardápio, PIX e horários de balcão`
  - Noite: `Bar · tema Noite — clima escuro pra quem abre tarde`
  - Areia: `Barbearia · tema Areia — agenda e contato num toque`
  - Ipê: `Criadora · tema Ipê — canais e projetos num lugar só`

## `/ajuda` (`HelpPage.tsx`)

Três perguntas novas:
1. **"O que é 'link na bio'?"** (primeira do grupo Começando):
   `É o único link que o Instagram e o TikTok deixam você mostrar no perfil.
   Como só cabe um, ferramentas como o Ramo criam uma página que reúne todos os
   seus links — aí o único link vira a porta de entrada para tudo.`
2. **"Por que o Ramo e não outra ferramenta de link na bio?"** (fim do grupo
   Começando): `O Ramo nasceu para o Brasil: PIX nativo, "aberto agora" com
   seus horários, preço em real e analytics sem cookies alinhado à LGPD. E o
   plano Grátis não é amostra — é página completa.`
3. **"Como fico sabendo se um link meu quebrou?"** (grupo Começando ou novo
   grupo Recursos): `O Guardião checa seus links todos os dias. Se algum sair
   do ar, o aviso aparece no seu painel, em Saúde — só você vê, nada muda na
   página pública até você decidir.`

## Rodapé (`MarketingFooter.tsx`)

- Tagline: `O link na bio brasileiro — sua página, seus links, num endereço só.`

## O que NÃO muda

Voz (pt-BR quente, verbos ativos — `docs/identidade-visual.md §Voz e escrita`);
cartazes PIX/Horários (manchetes e cenas); honestidade dos planos; estrutura da
/ajuda; frases-assinatura `Feito para quem atende gente.` e `Plante seu ramo.`;
letreiro e marquee; qualquer CSS/layout/componente.

## Critérios de aceite

- Leigo entende o produto lendo só hero + "como funciona" (definição explícita
  + 1-2-3).
- Nenhum termo da tabela de /planos sem explicação no próprio site.
- Nenhuma menção a "Histórias ilustrativas"/depoimento fictício.
- Demo `/cafejardim` linkada na home (Vitrine) e em /exemplos.
- `npm run build` e `npm test` passam; nenhum arquivo `.css` alterado.
