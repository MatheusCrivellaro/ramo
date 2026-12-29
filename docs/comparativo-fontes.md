> **Fora do ar desde 21/12/2026.** A tabela saiu do site: as fontes são de julho e a comparação entre os nossos planos já basta.
> Este arquivo fica como registro. Antes de republicar qualquer linha, confira a fonte de novo.

# Comparativo — fontes arquivadas

**Data do levantamento: 14 de julho de 2026.** Toda afirmação da tabela de `/recursos`
(`frontend/src/data/comparativo.ts`) tem uma linha aqui, com fonte oficial e citação literal.
O site fala em "ferramentas internacionais"; este documento nomeia, porque é onde a alegação
precisa ser auditável.

Referência principal: **Linktree** (líder de mercado). Onde Beacons/bio.link divergem, está anotado.

**Regra:** se uma fonte cair ou a concorrência mudar, a linha correspondente da tabela sai do ar
até ser reverificada. Melhor uma tabela menor do que uma alegação frágil.

## 1. Pix nativo

**Alegação:** ferramentas internacionais não têm Pix; a monetização roda em Stripe/PayPal — e a
venda de produtos digitais delas nem sequer é liberada para donos de página no Brasil.

- Fonte: <https://linktr.ee/help/en/articles/11126119-who-can-use-linktree-s-earn-features> (artigo de 31/07/2025)
- Citação: *"Payments are processed securely through Stripe, and you can track earnings in your Linktree account."*
- Citação (a mais forte): a lista oficial de países habilitados para "direct earnings" tem 34 entradas
  (Austrália, Áustria, Bélgica, Canadá, … Portugal, … Estados Unidos, Reino Unido) e **o Brasil não está nela**.
- Fonte: <https://linktr.ee/s/creator/take-payments-on-linktree> — *"Your fans can choose to pay via credit card or via their PayPal accounts."*
- Fonte: <https://linktr.ee/help/en/articles/9329455-linktree-shops-how-to-get-paid> — *"This feature is limited to Linkers based in the United States for now."*
- Nenhuma menção a Pix em nenhuma página oficial de produto, preços ou ajuda.

## 2. Horário de funcionamento com "aberto agora" automático

**Alegação:** não existe recurso de horário de funcionamento recorrente que acenda e apague sozinho
um estado "aberto agora".

- Não há nada do tipo na lista oficial de recursos pagos: <https://linktr.ee/help/en/articles/5434140-an-overview-of-paid-features-available-on-linktree>
- O próprio conteúdo oficial trata horário como um link manual: <https://linktr.ee/blog/restaurant-bar-cafe-linktree> (*"including Google Maps and opening hours"*).

⚠️ **Cuidado com o fraseado — eles TÊM agendamento de links.** Dizer "não dá para programar link"
seria FALSO. Fonte: <https://linktr.ee/help/en/articles/5434174-schedule-links-on-your-linktree> —
*"Choose the date and time for Add link (when it becomes visible) and/or Hide link (when it's removed)."*
É agendamento **pontual** (data/hora única). A diferença real e defensável: agendamento pontual não é
horário recorrente com estado aberto/fechado calculado sozinho.

## 3. Checagem de links quebrados

**Alegação:** não existe recurso documentado de checagem automática de links quebrados avisando o dono.

- A lista oficial de recursos pagos (artigo 5434140, acima) não traz nada do gênero.
- Busca no help center oficial só retorna troubleshooting ("meu link não aparece"), nunca um verificador.
- **Natureza da prova:** é uma *ausência documental*, não uma negativa explícita da empresa. Por isso a
  tabela usa o fraseado "não encontramos recurso equivalente documentado" — e não "não existe".

## 4. Cookies e IP na página pública

**Alegação:** a página pública do visitante usa cookies/pixels de terceiros e coleta IP.

- Fonte: <https://linktr.ee/s/about/cookie-notice> — *"This Cookie Notice explains how Linktree Pty Ltd
  and its group companies … use cookies and similar tracking technologies … on or through our website …
  **or when you visit a Linktree member's profile ("User Profile")**."* (distingue explicitamente cookies
  first party e **third party**).
- Fonte: <https://linktr.ee/s/privacy/> (vigente desde 05/07/2026) — *"Usage and Analytics Data: We collect
  information like your **IP address**, device type, unique device identification numbers, browser-type,
  broad geographic location …"* e *"…sharing information with **advertising networks and marketing service
  providers** … These third parties may use **cookies, pixels, and similar technologies** …"*
- Evidência empírica (HTML de um perfil público coletado em 14/07/2026): a página carrega um consent
  manager (DataGrail), um script de fingerprint de browser e expõe chaves de pixel de terceiros
  configuráveis pelo dono (TikTok, Snapchat).
- Contraste: o Ramo é cookieless por construção — dedup por hash SHA-256 rotativo diário, **o IP nunca é
  armazenado** (ver `CLAUDE.md` e `docs/api-contrato.md`).

## 5. Preço

**Alegação:** o Ramo começa grátis e o plano pago custa uma fração do preço delas.

- Fonte: <https://linktr.ee/s/pricing/> — a página é **geolocalizada** e, acessada do Brasil, exibe preços
  em **reais**: Free R$0 · Starter **R$22/mês** · Pro **R$42/mês** · Premium **R$123/mês** (mensal; o anual
  é mais barato).
- ❌ **NÃO afirmar "cobram em dólar" nem citar IOF.** É falso na apresentação ao brasileiro, e a entidade
  cobradora não é verificável em fonte oficial. A alegação foi levantada e **derrubada** nesta pesquisa.
- Taxas que **são** em dólar (FAQ oficial da mesma página): *"we currently only charge **USD$0.25 per
  payout**"*, além de *"9% fee"* sobre venda de produtos digitais nos planos intermediários. Não usado na
  tabela por ser detalhe de monetização, não de mensalidade.

  > **Nota:** diferente das outras seções deste documento, esta seção 5 não corresponde a nenhuma linha
  > publicada em `comparativo.ts` — o Ramo não tem plano pago ativo, então não há "preço" a comparar. Ela
  > fica registrada aqui como **alegação levantada e derrubada** durante a pesquisa (a de "cobram em dólar/
  > IOF", já marcada acima como ❌), não como fonte de uma linha da tabela. O aviso do topo deste documento
  > ("toda afirmação da tabela tem uma linha aqui") vale numa direção só: toda linha da tabela tem fonte
  > aqui, mas nem toda seção daqui virou linha da tabela. Isso é intencional — não tente "recuperar" este
  > dado para uma futura linha de preço sem reabrir a verificação (a entidade cobradora e o câmbio aplicado
  > não são verificáveis em fonte oficial, como já dito acima).

## 6. Idioma do painel e da ajuda

**Alegação:** painel e central de ajuda só em inglês.

- Fonte: <https://linktr.ee/help/en/articles/6484359-what-languages-does-linktree-support> (atualizado em 25/02/2025)
- Citação: *"Currently, the **Linktree App and Admin are exclusively in English**."* e *"We hope to offer our
  Admin experience in different languages in the future."*
- ⚠️ Nuance a respeitar: **existe suporte** em outros idiomas, via serviço de tradução (*"we embrace our
  global community by using translation services to provide customer support in multiple languages"*), e
  existe blog em pt-BR (conteúdo de marketing, não produto). Por isso a tabela diz "painel e ajuda em
  inglês", e **não** "não falam português".

## 7. Marca d'água no plano grátis

**Alegação:** no grátis delas, a página carrega a marca do produto; remover é recurso pago.

- Fonte: <https://linktr.ee/help/en/articles/5434182-can-i-hide-the-linktree-logo> — *"You can remove the
  Linktree logo from your profile footer or QR code with a **Pro or Premium plan**."*
- Confirmado na lista oficial de recursos pagos (artigo 5434140): *"Remove the Linktree footer"* aparece
  como recurso de plano pago.
- Lado Ramo: o `PageRenderer` **não renderiza marca nenhuma** na página pública (verificado em 14/07/2026).
  ⚠️ Publicar esta linha é assumir o compromisso de que a página do plano grátis do Ramo nunca ganhará
  marca d'água.

## 8. Links ilimitados no grátis (linha de EMPATE — mantida de propósito)

**Alegação:** ambos oferecem links ilimitados no plano grátis.

- Fonte: <https://linktr.ee/s/pricing/>, bloco do plano Free — *"Free, forever — Key features: 🔗 **Unlimited
  links** · Social icons, videos & embeds · Essential analytics …"*
- ❌ **NÃO afirmar que o grátis deles limita links.** É falso. A alegação foi levantada e **derrubada**.
- A linha de empate fica na tabela **de propósito**: um comparativo em que o autor ganha todas as linhas
  não é lido como honesto. Esta e a de agendamento são a prova de que a tabela não está torcendo.

## 9. Agendamento de links (linha de EMPATE — mantida de propósito)

**Alegação:** ambos programam link para aparecer e sumir na hora marcada — mas lá é recurso pago.

- Fonte: <https://linktr.ee/help/en/articles/5434174-schedule-links-on-your-linktree> (citação na seção 2).
- Confirmado como recurso pago na lista oficial (artigo 5434140).
- No Ramo, agendamento (`publishAt`/`expireAt`) está no plano grátis.

## Não verificável (deixado FORA da tabela)

- Preços do **Beacons**: o site bloqueia acesso automatizado (403/Cloudflare). Os números que circulam vêm
  só de blogs de terceiros. **Não publicar.**
- Taxa de 12% sobre vendas no plano grátis do Linktree: só em blogs de terceiros, sem fonte oficial. **Não publicar.**
- Se a cobrança final no cartão do brasileiro é doméstica ou internacional (IOF/spread). **Não publicar.**
