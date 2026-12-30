# Fase 4 — Amplificar os Diferenciais: Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para implementar tarefa a tarefa. Os passos usam checkbox (`- [ ]`).

**Goal:** transformar diferenciais existentes em argumento verificável (comparativo honesto em `/recursos`), avisar o dono quando o Guardião derrubar um link (badge in-app) e fechar a dívida de acessibilidade do Tema Vivo.

**Architecture:** três entregas independentes. (1) Comparativo: dados num TS tipado que **exige fonte por linha** (`fonte` é campo obrigatório do tipo — linha sem fonte não compila), renderizado numa seção nova de `/recursos`. (2) Badge do Guardião: derivado do estado que o painel **já carrega** (`PageDataContext.groups[].links[].healthStatus`) — sem migration, sem tabela, sem endpoint novo. (3) Auditoria AA: um teste que **lê `tokens.css` e `themes.css` do disco**, compõe o véu do Tema Vivo sobre o fundo de cada preset e afere as 16 combinações — não pode divergir do CSS porque é o CSS que ele lê.

**Tech Stack:** React 19 / TypeScript / Vite / vitest · CSS puro com tokens · (nenhuma mudança de backend nesta fase).

## Decisões do portão de reavaliação (14/07/2026)

Registradas aqui como fonte de verdade — o plano de escopo (`2026-07-10-fase-4-amplificar-diferenciais.md`) fica superado por estas:

- **Item 1 (marketing na home): CORTADO.** A home já tem quatro cartazes dedicados (PIX, Horários, Guardião, Métricas), chips no hero e marquee citando os três diferenciais-âncora. O item pedia criar o que já existe. Nada a fazer.
- **Item 2 (comparativo): genérico.** Diz "ferramentas internacionais", **nunca** cita concorrente pelo nome. Cada linha carrega fonte oficial arquivada.
- **Item 3 (alertas do Guardião): degrau in-app, sem migration.** E-mail transacional não existe (confirmado: nenhum `spring-boot-starter-mail`, SMTP ou SDK no `pom.xml`). Badge derivado do estado já carregado. A tabela `notification` + evento de domínio ficam para quando o e-mail chegar.
- **Item 4 (Caule/Tema Vivo): só a auditoria.** O Caule fica **exatamente como está** — default desligado, sem mexer em perf nem em onboarding (decisão do dono). Sobra a auditoria de contraste do Tema Vivo + `prefers-contrast`.

## Global Constraints

- Todo texto de UI e docs em **pt-BR**.
- **Nunca citar concorrente pelo nome** no site (marketing). Nos docs internos (`docs/comparativo-fontes.md`), o nome é obrigatório — é lá que a alegação fica auditável.
- **Marketing** (`/`, `/recursos`): identidade Ipê Cartaz, classes/tokens `mkt-*` de `src/styles/marketing.css` e `mkt-tokens.css`. **Painel**: classes `adm-*`. **Página pública**: tokens semânticos do tema do dono.
- Frontend: `cd frontend`; `npm test` (vitest), `npm run build` (type check), `npm run lint` (oxlint). Tudo verde antes de cada commit.
- HTML semântico; todo campo/controle com nome acessível; `prefers-reduced-motion` respeitado.
- Commits com prefixo convencional, mensagem em pt-BR.
- **Nenhuma migration nesta fase.** Se alguma tarefa parecer precisar de schema, pare e reporte — a decisão do portão foi explicitamente o contrário.
- Recursos que serão pagos nascem livres, com `// PLAN-GATE: <plano>` no ponto de entrada.

## Fatos verificados (pesquisa de 14/07/2026) — leia antes da Task 1

A pesquisa de fontes oficiais **derrubou três alegações** que um comparativo ingênuo publicaria. Elas são **proibidas**:

- ❌ **"Cobram em dólar / IOF"** — FALSO. A página de preços deles é geolocalizada e mostra **reais** para quem acessa do Brasil (R$22 / R$42 / R$123 por mês).
- ❌ **"O plano grátis deles limita links"** — FALSO. O grátis tem **links ilimitados**.
- ❌ **"Não têm agendamento de links"** — FALSO. Têm (`Schedule links`, recurso pago). O que não têm é **horário recorrente** com estado aberto/fechado calculado sozinho. A linha precisa dessa precisão.

O que sobrevive, com fonte oficial (detalhe e citações vão para `docs/comparativo-fontes.md` na Task 1):

| Alegação | Veredito |
|---|---|
| Sem Pix nativo (só Stripe/PayPal/Square) — e a venda de produtos digitais deles **não é liberada para donos no Brasil** (lista oficial de 34 países, o Brasil não está nela) | VERDADEIRO |
| Sem horário de funcionamento com "aberto agora" automático | VERDADEIRO |
| Sem checagem automática de links quebrados (ausência documental: nenhum recurso do tipo na lista oficial de features) | VERDADEIRO |
| Cookies e pixels de terceiros + coleta de IP na página pública do visitante (Cookie Notice + Privacy Notice de 05/07/2026) | VERDADEIRO |
| Painel e central de ajuda **só em inglês** (suporte atende outros idiomas por serviço de tradução) | VERDADEIRO |
| Marca d'água no plano grátis (remover o rodapé é recurso pago) | VERDADEIRO |

⚠️ **A linha da marca d'água é um compromisso de produto.** Publicá-la é prometer que a página do plano grátis do Ramo nunca terá marca d'água (hoje o `PageRenderer` não tem nenhuma). Se o produto mudar de ideia, a linha vira mentira. O plano a inclui porque a decisão do portão foi por um comparativo honesto e afirmativo — mas o dono precisa estar ciente ao revisar.

---

### Task 1: Dados do comparativo + fontes arquivadas

**Files:**
- Create: `docs/comparativo-fontes.md`
- Create: `frontend/src/data/comparativo.ts`
- Test: `frontend/src/data/comparativo.test.ts`

**Interfaces:**
- Produces: `export interface LinhaComparativo { recurso: string; detalhe: string; ramo: ValorComparativo; outros: ValorComparativo; fonte: string }`, `export type ValorComparativo = true | false | string`, `export const COMPARATIVO: LinhaComparativo[]`, `export const COMPARATIVO_DATA = '14 de julho de 2026'`. Consumidos pela Task 2.
- `fonte` é **obrigatório** e guarda a URL da fonte oficial: o tipo torna impossível publicar linha sem lastro.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// frontend/src/data/comparativo.test.ts
import { describe, expect, test } from 'vitest';
import { COMPARATIVO, COMPARATIVO_DATA } from './comparativo';

describe('dados do comparativo', () => {
  test('toda linha tem fonte oficial (URL http/https)', () => {
    expect(COMPARATIVO.length).toBeGreaterThan(0);
    for (const linha of COMPARATIVO) {
      expect(linha.fonte, `linha "${linha.recurso}" sem fonte`).toMatch(/^https?:\/\//);
    }
  });

  test('nenhum concorrente citado pelo nome', () => {
    const texto = JSON.stringify(COMPARATIVO.map((l) => [l.recurso, l.detalhe, l.ramo, l.outros]));
    for (const nome of ['Linktree', 'linktr.ee', 'Beacons', 'bio.link']) {
      expect(texto).not.toContain(nome);
    }
  });

  test('a data do comparativo está declarada', () => {
    expect(COMPARATIVO_DATA).toBe('14 de julho de 2026');
  });
});
```

- [ ] **Step 2: Rodar e confirmar que falha**

Run: `cd frontend; npm test -- comparativo`
Expected: FAIL — `Failed to resolve import "./comparativo"`.

- [ ] **Step 3: Escrever `docs/comparativo-fontes.md`**

Este doc é a **fonte de verdade auditável** — aqui o concorrente É citado pelo nome. Conteúdo (copiar na íntegra):

````markdown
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
````

- [ ] **Step 4: Escrever `frontend/src/data/comparativo.ts`**

```ts
/*
 * Comparativo Ramo × ferramentas internacionais de link na bio.
 *
 * REGRA DE OURO: o site NUNCA cita concorrente pelo nome — fala em "ferramentas
 * internacionais". Mas toda linha aqui carrega `fonte`: a URL oficial que sustenta a
 * afirmação. O campo é obrigatório no tipo de propósito — linha sem lastro não compila.
 * As citações literais e as alegações DERRUBADAS na pesquisa estão em docs/comparativo-fontes.md.
 *
 * Levantamento de 14/07/2026. Ao mexer aqui, reverifique a fonte e atualize a data.
 */

export type ValorComparativo = true | false | string;

export interface LinhaComparativo {
  /** Nome curto do recurso — cabeçalho da linha. */
  recurso: string;
  /** Uma frase explicando o que está em jogo para o dono da página. */
  detalhe: string;
  ramo: ValorComparativo;
  outros: ValorComparativo;
  /** URL da fonte oficial. Obrigatória: sem fonte, a linha não entra. */
  fonte: string;
}

export const COMPARATIVO_DATA = '14 de julho de 2026';

export const COMPARATIVO: LinhaComparativo[] = [
  {
    recurso: 'Pix na página',
    detalhe: 'Botão que copia sua chave e mostra o QR, sem intermediário e sem taxa.',
    ramo: true,
    outros: 'Só cartão e carteira estrangeira',
    fonte: 'https://linktr.ee/help/en/articles/11126119-who-can-use-linktree-s-earn-features',
  },
  {
    recurso: 'Vender para o Brasil',
    detalhe: 'Receber pela página estando no Brasil, sem depender de país habilitado.',
    ramo: true,
    outros: 'Brasil fora da lista de países',
    fonte: 'https://linktr.ee/help/en/articles/11126119-who-can-use-linktree-s-earn-features',
  },
  {
    recurso: 'Aberto agora',
    detalhe: 'Horário de funcionamento recorrente: a página acende e apaga o aviso sozinha.',
    ramo: true,
    outros: false,
    fonte: 'https://linktr.ee/help/en/articles/5434140-an-overview-of-paid-features-available-on-linktree',
  },
  {
    recurso: 'Guardião de links',
    detalhe: 'Checagem automática dos seus links: se um cair, você fica sabendo antes do cliente.',
    ramo: true,
    outros: 'Sem recurso equivalente documentado',
    fonte: 'https://linktr.ee/help/en/articles/5434140-an-overview-of-paid-features-available-on-linktree',
  },
  {
    recurso: 'Métricas sem cookies',
    detalhe: 'Sua página não rastreia ninguém: sem cookies, sem pixel de terceiro, IP nunca guardado.',
    ramo: true,
    outros: 'Cookies, pixels e IP',
    fonte: 'https://linktr.ee/s/privacy/',
  },
  {
    recurso: 'Página sem marca d’água',
    detalhe: 'A página do plano grátis é sua, sem rodapé de propaganda de quem a hospeda.',
    ramo: true,
    outros: 'Remover a marca é pago',
    fonte: 'https://linktr.ee/help/en/articles/5434182-can-i-hide-the-linktree-logo',
  },
  {
    recurso: 'Em português',
    detalhe: 'Painel, ajuda e suporte na sua língua — não a tradução automática de um painel em inglês.',
    ramo: true,
    outros: 'Painel e ajuda em inglês',
    fonte: 'https://linktr.ee/help/en/articles/6484359-what-languages-does-linktree-support',
  },
  {
    recurso: 'Links ilimitados no grátis',
    detalhe: 'Nem eles nem nós limitamos quantos links cabem na sua página.',
    ramo: true,
    outros: true,
    fonte: 'https://linktr.ee/s/pricing/',
  },
  {
    recurso: 'Links agendados',
    detalhe: 'Programar um link para aparecer e sumir na hora marcada — aqui, sem pagar por isso.',
    ramo: true,
    outros: 'Existe, no plano pago',
    fonte: 'https://linktr.ee/help/en/articles/5434174-schedule-links-on-your-linktree',
  },
];
```

**Nota ao implementador:** as duas últimas linhas são **empates de propósito**. Não "melhore" a tabela transformando-as em vitória — elas são o que faz o resto ser lido como honesto, e ambas já foram verificadas como VERDADEIRAS a favor do concorrente.

- [ ] **Step 5: Rodar o teste**

Run: `cd frontend; npm test -- comparativo`
Expected: PASS (3 testes).

- [ ] **Step 6: Type check e commit**

Run: `cd frontend; npm run build`
Expected: verde.

```bash
git add docs/comparativo-fontes.md frontend/src/data/comparativo.ts frontend/src/data/comparativo.test.ts
git commit -m "feat: dados do comparativo com fonte obrigatoria por linha"
```

---

### Task 2: Seção do comparativo em /recursos

**Files:**
- Modify: `frontend/src/pages/marketing/FeaturesPage.tsx` (seção nova entre "O resto do kit" e o `FaixaFinal`)
- Modify: `frontend/src/styles/marketing.css` (variante `mkt-table--comparativo` + versão em cards no mobile)
- Test: `frontend/src/pages/marketing/FeaturesPage.test.tsx` (criar)

**Interfaces:**
- Consumes: `COMPARATIVO`, `COMPARATIVO_DATA`, `LinhaComparativo`, `ValorComparativo` de `../../data/comparativo` (Task 1).
- Produces: nada para tarefas seguintes.

**Restrição de design (do plano de escopo):** a tabela **nunca rola horizontal no celular**. `mkt-table` hoje tem `min-width: 560px` dentro de um `.mkt-table-wrap { overflow-x: auto }` — esse padrão é o da página de planos e **não serve aqui**. No mobile, cada linha vira um card empilhado.

- [ ] **Step 1: Escrever o teste que falha**

```tsx
// frontend/src/pages/marketing/FeaturesPage.test.tsx
// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import { FeaturesPage } from './FeaturesPage';
import { COMPARATIVO } from '../../data/comparativo';

function renderPage() {
  render(
    <MemoryRouter>
      <FeaturesPage />
    </MemoryRouter>,
  );
}

test('a tabela do comparativo tem uma linha por recurso', () => {
  renderPage();
  const tabela = screen.getByRole('table', { name: /ramo .* ferramentas internacionais/i });
  // 1 linha de cabeçalho + uma por recurso
  expect(within(tabela).getAllByRole('row')).toHaveLength(COMPARATIVO.length + 1);
});

test('declara a data do levantamento e não cita concorrente pelo nome', () => {
  renderPage();
  expect(screen.getByText(/comparativo de 14 de julho de 2026/i)).toBeInTheDocument();
  expect(document.body.textContent).not.toContain('Linktree');
});
```

- [ ] **Step 2: Rodar e confirmar que falha**

Run: `cd frontend; npm test -- FeaturesPage`
Expected: FAIL — `Unable to find an accessible element with the role "table"`.

(Se o projeto não tiver `@testing-library/react` configurado para este diretório, siga o padrão do teste de componente mais próximo — ex.: `frontend/src/components/admin/SetupChecklist/SetupChecklist.test.tsx` — inclusive o pragma `@vitest-environment jsdom`.)

- [ ] **Step 3: Renderizar a seção na `FeaturesPage`**

Adicionar os imports no topo do arquivo:

```tsx
import { COMPARATIVO, COMPARATIVO_DATA } from '../../data/comparativo';
import type { ValorComparativo } from '../../data/comparativo';
```

Adicionar o componente de célula **acima** de `export function FeaturesPage()` (espelha o `Cell` de `PricingPage.tsx`, mas com rótulos próprios):

```tsx
function Celula({ value }: { value: ValorComparativo }) {
  if (value === true) {
    return (
      <span className="mkt-table__yes" aria-label="tem">
        ✓
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="mkt-table__no" aria-label="não tem">
        —
      </span>
    );
  }
  return <>{value}</>;
}
```

Inserir a seção **entre** o `</section>` do "O resto do kit" e o `<FaixaFinal …/>`:

```tsx
      <section className="mkt-cartaz mkt-cartaz--papel">
        <div className="mkt-container">
          <p className="mkt-eyebrow">Comparativo</p>
          <h2 className="mkt-display mkt-cartaz__titulo">
            Feito <em>daqui</em>.
          </h2>
          <p className="mkt-cartaz__lead">
            As ferramentas internacionais de link na bio são boas no que foram feitas para fazer.
            Só que elas não foram feitas para o café da esquina brasileiro — e dá para ver onde isso
            aparece. Abaixo, só o que dá para conferir na documentação pública delas.
          </p>

          <div className="mkt-comparativo">
            <table className="mkt-table mkt-table--comparativo">
              <caption className="sr-only">Ramo comparado às ferramentas internacionais de link na bio</caption>
              <thead>
                <tr>
                  <th scope="col">Recurso</th>
                  <th scope="col">Ramo</th>
                  <th scope="col">Ferramentas internacionais</th>
                </tr>
              </thead>
              <tbody>
                {COMPARATIVO.map((linha) => (
                  <tr key={linha.recurso}>
                    <th scope="row">
                      <span className="mkt-comparativo__recurso">{linha.recurso}</span>
                      <span className="mkt-comparativo__detalhe">{linha.detalhe}</span>
                    </th>
                    <td data-coluna="Ramo">
                      <Celula value={linha.ramo} />
                    </td>
                    <td data-coluna="Ferramentas internacionais">
                      <Celula value={linha.outros} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mkt-comparativo__nota">
            Comparativo de {COMPARATIVO_DATA}, feito a partir da documentação pública das ferramentas
            — preços, central de ajuda e política de privacidade. Elas mudam; quando mudarem, esta
            tabela muda junto. As fontes de cada linha ficam registradas no nosso repositório.
          </p>
        </div>
      </section>
```

- [ ] **Step 4: Estilo — tabela no desktop, cards no mobile**

Em `frontend/src/styles/marketing.css`, ao final do bloco de tabelas (depois da regra `.mkt-table__no`, por volta da linha 759):

```css
/* Comparativo de /recursos — 3 colunas, sem rolagem horizontal no celular.
   Difere da tabela de planos (mkt-table-wrap + min-width + overflow-x): aqui a
   tabela vira cards empilhados no mobile em vez de rolar. */
.mkt-comparativo {
  border: 1.5px solid var(--mkt-mata);
  background: var(--mkt-papel);
  margin-top: var(--space-6);
}

.mkt-table--comparativo {
  min-width: 0;
}

.mkt-table--comparativo th[scope='row'] {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mkt-comparativo__recurso {
  font-weight: 700;
}

.mkt-comparativo__detalhe {
  font-size: 0.82rem;
  color: color-mix(in srgb, var(--mkt-mata) 75%, transparent);
}

.mkt-comparativo__nota {
  margin-top: var(--space-4);
  font-family: var(--mkt-font-mono);
  font-size: 0.75rem;
  line-height: 1.6;
  color: color-mix(in srgb, var(--mkt-mata) 75%, transparent);
}

@media (max-width: 640px) {
  .mkt-comparativo {
    border: none;
    background: none;
  }

  .mkt-table--comparativo thead {
    display: none;
  }

  .mkt-table--comparativo,
  .mkt-table--comparativo tbody,
  .mkt-table--comparativo tr,
  .mkt-table--comparativo th[scope='row'],
  .mkt-table--comparativo td {
    display: block;
    width: 100%;
  }

  .mkt-table--comparativo tr {
    border: 1.5px solid var(--mkt-mata);
    background: var(--mkt-papel);
    margin-bottom: var(--space-4);
  }

  .mkt-table--comparativo th[scope='row'] {
    border-top: none;
    padding-bottom: var(--space-2);
  }

  /* No card, cada valor se apresenta: "Ramo: ✓". */
  .mkt-table--comparativo td {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-3);
    text-align: right;
  }

  .mkt-table--comparativo td::before {
    content: attr(data-coluna);
    font-family: var(--mkt-font-mono);
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    text-align: left;
  }
}
```

**Contraste (obrigatório):** `color-mix(… 75%, transparent)` de `--mkt-mata` sobre `--mkt-papel` precisa passar AA (≥4.5:1) — o mesmo cuidado que a revisão final da identidade Ipê Cartaz cobrou. Se reprovar, suba a porcentagem até passar; não invente cor nova.

- [ ] **Step 5: Rodar testes, lint e build**

Run: `cd frontend; npm test -- FeaturesPage; npm run lint; npm run build`
Expected: 2 testes PASS; lint sem avisos novos; build verde.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/marketing/FeaturesPage.tsx frontend/src/pages/marketing/FeaturesPage.test.tsx frontend/src/styles/marketing.css
git commit -m "feat: comparativo honesto em /recursos com fonte por linha"
```

---

### Task 3: Badge in-app do Guardião (menu + editor)

**Files:**
- Create: `frontend/src/admin/useBrokenLinks.ts`
- Create: `frontend/src/admin/useBrokenLinks.test.ts`
- Modify: `frontend/src/components/admin/AppShell/AppShell.tsx` (badge no item "Saúde", nos DOIS navs)
- Modify: `frontend/src/components/admin/AppShell/AppShell.css` (estilo do badge)
- Modify: `frontend/src/pages/admin/EditorPage.tsx` (card de aviso no topo)

**Interfaces:**
- Consumes: `usePageData()` de `../../admin/PageDataContext` — já expõe `groups: GroupResponse[] | null`, e cada `link` de `GroupResponse.links` já traz `healthStatus` e `url` (verificado em `types/admin.ts`). **Nenhuma chamada de API nova.**
- Produces: `export function useBrokenLinks(): number` — quantidade de links quebrados do dono.

**Por que derivado, e não notificação persistida:** um badge é **estado**, não evento — é idempotente por natureza, então não há ruído a combater (nada de cooldown, nada de "uma vez por ciclo"). A tabela `notification` e o `LinkBrokenEvent` só se justificam quando existir e-mail transacional, que precisa saber a *transição*. Hoje o `LinkGuardianService.updateStatus()` sequer lê o status anterior — construir transição agora seria pagar adiantado por uma fundação que não chegou.

**Regra de contagem (tem que bater com a página `/painel/saude`):** conta links com `healthStatus === 'BROKEN'` **e** `url` não-nula. O `GET /my/links/health` filtra `url != null` (blocos de texto não têm URL e o Guardião os ignora); se o badge contasse diferente, o dono veria "2" no menu e uma lista com outro número.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// frontend/src/admin/useBrokenLinks.test.ts
import { expect, test } from 'vitest';
import { contarQuebrados } from './useBrokenLinks';
import type { GroupResponse } from '../types/admin';

function grupo(links: Array<{ healthStatus: string; url: string | null }>): GroupResponse {
  return { links } as unknown as GroupResponse;
}

test('conta links quebrados de todos os grupos', () => {
  const groups = [
    grupo([
      { healthStatus: 'BROKEN', url: 'https://a.com' },
      { healthStatus: 'OK', url: 'https://b.com' },
    ]),
    grupo([{ healthStatus: 'BROKEN', url: 'https://c.com' }]),
  ];
  expect(contarQuebrados(groups)).toBe(2);
});

test('ignora bloco de texto (sem url) e estado ainda não verificado', () => {
  const groups = [
    grupo([
      { healthStatus: 'BROKEN', url: null },
      { healthStatus: 'UNCHECKED', url: 'https://a.com' },
    ]),
  ];
  expect(contarQuebrados(groups)).toBe(0);
});

test('sem grupos carregados, conta zero', () => {
  expect(contarQuebrados(null)).toBe(0);
});
```

- [ ] **Step 2: Rodar e confirmar que falha**

Run: `cd frontend; npm test -- useBrokenLinks`
Expected: FAIL — `Failed to resolve import "./useBrokenLinks"`.

- [ ] **Step 3: Implementar o hook**

```ts
// frontend/src/admin/useBrokenLinks.ts
import { usePageData } from './PageDataContext';
import type { GroupResponse } from '../types/admin';

/**
 * Quantos links do dono o Guardião marcou como quebrados.
 *
 * Mesma régua do GET /my/links/health (e da tela /painel/saude): só links com URL —
 * blocos de texto não têm o que checar. Se as duas contagens divergirem, o dono vê "2"
 * no menu e outro número na lista.
 */
export function contarQuebrados(groups: GroupResponse[] | null): number {
  if (!groups) return 0;
  return groups.reduce(
    (total, g) => total + g.links.filter((l) => l.url != null && l.healthStatus === 'BROKEN').length,
    0,
  );
}

/** Derivado do estado que o painel já carregou — sem chamada de API nova. */
export function useBrokenLinks(): number {
  const { groups } = usePageData();
  return contarQuebrados(groups);
}
```

- [ ] **Step 4: Rodar o teste**

Run: `cd frontend; npm test -- useBrokenLinks`
Expected: PASS (3 testes).

- [ ] **Step 5: Badge nos dois navs do `AppShell`**

Em `AppShell.tsx`, importar o hook logo abaixo do import de `PageDataContext`:

```tsx
import { useBrokenLinks } from '../../../admin/useBrokenLinks';
```

Em `Sidebar()`, dentro do componente (junto aos outros hooks, antes do `return`):

```tsx
  const quebrados = useBrokenLinks();
```

e o `NavLink` do map (hoje `<Icon /><span>{label}</span>`) passa a:

```tsx
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `adm-sidebar__item${isActive ? ' is-active' : ''}`}
          >
            <Icon />
            <span>{label}</span>
            {to === '/painel/saude' && quebrados > 0 ? (
              <span className="adm-nav-badge" aria-label={`${quebrados} ${quebrados === 1 ? 'link quebrado' : 'links quebrados'}`}>
                {quebrados}
              </span>
            ) : null}
          </NavLink>
```

Em `BottomNav()`, adicionar `const quebrados = useBrokenLinks();` junto aos hooks e repetir o **mesmo bloco** dentro do `NavLink` do map (o `className` lá é `adm-bottomnav__item`; o badge é idêntico). Os dois navs iteram o mesmo `NAV_ITEMS` — se só um ganhar o badge, o mobile fica cego.

- [ ] **Step 6: Estilo do badge**

Em `frontend/src/components/admin/AppShell/AppShell.css`, ao final:

```css
/* Badge do Guardião: contagem de links quebrados no item "Saúde". */
.adm-nav-badge {
  margin-left: auto;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--adm-danger, #c0392b);
  color: #fff;
  font-size: 0.7rem;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
}

.adm-bottomnav__item .adm-nav-badge {
  margin-left: 4px;
}
```

**Antes de escrever:** abra `frontend/src/styles/admin.css` e use o token de perigo que já existe (o `adm-badge--danger` da `HealthPage` já consome um — reaproveite o mesmo nome de variável). O fallback acima é rede de segurança, não desculpa para inventar cor.

- [ ] **Step 7: Card de aviso no editor**

Em `frontend/src/pages/admin/EditorPage.tsx` — leia o arquivo e encontre onde o `SetupChecklist` é renderizado (topo das seções). O card entra **logo abaixo** dele. Imports:

```tsx
import { Link as RouterLink } from 'react-router-dom';
import { useBrokenLinks } from '../../admin/useBrokenLinks';
```

(Se o arquivo já importar algo de `react-router-dom`, some o `Link as RouterLink` ao import existente em vez de criar outro.)

No corpo do componente, junto aos demais hooks:

```tsx
  const quebrados = useBrokenLinks();
```

E no JSX, abaixo do `<SetupChecklist … />`:

```tsx
      {quebrados > 0 ? (
        <div className="adm-card editor-page__guardiao" role="status">
          <span className="adm-badge adm-badge--danger adm-badge--dot">
            {quebrados === 1 ? '1 link quebrado' : `${quebrados} links quebrados`}
          </span>
          <p className="adm-help" style={{ margin: 0 }}>
            O Guardião não conseguiu abrir {quebrados === 1 ? 'um dos seus links' : 'alguns dos seus links'}. Quem
            visita sua página esbarra no erro antes de você.
          </p>
          <RouterLink className="adm-btn adm-btn--secondary adm-btn--sm" to="/painel/saude">
            Ver saúde dos links
          </RouterLink>
        </div>
      ) : null}
```

O card **não é dispensável** de propósito: não há estado persistido para lembrar a dispensa, e ele some sozinho quando o dono conserta o link. `// PLAN-GATE:` não se aplica — o aviso in-app é do plano grátis; o **e-mail** é que será Pro, quando existir.

Estilo, em `frontend/src/pages/admin/EditorPage.css` (ou o CSS que a `EditorPage` já importa — confira o import no topo do arquivo):

```css
.editor-page__guardiao {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
}
```

- [ ] **Step 8: Suíte completa, lint e build**

Run: `cd frontend; npm test; npm run lint; npm run build`
Expected: tudo verde (o teste novo + os existentes).

- [ ] **Step 9: Commit**

```bash
git add frontend/src/admin/useBrokenLinks.ts frontend/src/admin/useBrokenLinks.test.ts frontend/src/components/admin/AppShell frontend/src/pages/admin/EditorPage.tsx frontend/src/pages/admin/EditorPage.css
git commit -m "feat: badge in-app do Guardiao no menu Saude e aviso no editor"
```

---

### Task 4: Auditoria de contraste do Tema Vivo (16 combinações) + `prefers-contrast`

**Files:**
- Create: `frontend/src/styles/themes.contrast.test.ts`
- Modify: `frontend/src/styles/themes.css` (correção do `--color-text-muted` + bloco `prefers-contrast`)
- Create: `docs/acessibilidade-tema-vivo.md`

**Interfaces:**
- Consumes: `contrastRatio` de `frontend/src/utils/contrast.ts` (já existe).
- Produces: nada para tarefas seguintes. O teste vira **régua permanente** contra regressão.

**O que se está aferindo:** o Tema Vivo pinta um véu translúcido (`.ramo-bg-veil`) sobre o fundo da página, variando por fase do dia. Texto e cartões ficam **acima** do véu. Logo, o contraste real é `texto × (fundo composto com o véu)`. São 4 presets (`mata`, `noite`, `areia`, `ipe`) × 4 fases (`madrugada`, `manha`, `tarde`, `noite`) = **16 combinações**, cada uma aferida para o texto normal (`--color-text`) e o texto secundário (`--color-text-muted`), ambos exigindo **AA = 4,5:1**.

**Aviso ao implementador — o teste VAI reprovar de primeira, e isso é o ponto.** O `--color-text-muted` é `color-mix(… 62%, transparent)` nos quatro presets; a 62% ele rende ~3,9:1 nos três temas claros (dívida já registrada no ledger do projeto). A correção é subir essa porcentagem — um único número, igual nos quatro presets — até as 16 combinações passarem. **Não** troque o token por uma cor nova, **não** relaxe o limiar para 3:1 (isso é regra de texto grande; aqui é corpo de texto).

**Sobre `prefers-reduced-motion`:** verificado — o Tema Vivo **não anima nada** (é uma cor de véu estática que troca no máximo 4× ao dia; o `useLivingTheme` recalcula por `setInterval` de 60s). Não há movimento a suprimir, então não há nada a fazer aqui. O **Caule**, que anima, já respeita a preferência em duas camadas (JS em `Stem.tsx` e CSS em `Stem.css`). Registre isso no doc — a ausência de mudança é uma conclusão da auditoria, não um esquecimento.

- [ ] **Step 1: Escrever o teste que falha**

O teste **lê o CSS do disco** e resolve as cores. Nada de tabela de hex duplicada: se alguém mexer no `themes.css`, o teste mede o valor novo.

```ts
// frontend/src/styles/themes.contrast.test.ts
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { contrastRatio, hexToRgb } from '../utils/contrast';

/*
 * Auditoria AA do Tema Vivo — 4 presets × 4 fases do dia.
 * Lê tokens.css e themes.css do disco: a régua não pode divergir do CSS que ela mede.
 * Resolve apenas o subconjunto de CSS que os temas usam: var(--x) de um nível e
 * color-mix(in srgb, <cor> N%, transparent | white M%).
 */

const lerCss = (nome: string) =>
  readFileSync(fileURLToPath(new URL(nome, import.meta.url)), 'utf8');

const CSS = lerCss('./tokens.css') + '\n' + lerCss('./themes.css');

/** Todas as declarações `--prop: valor;` do arquivo, na ordem em que aparecem. */
function declaracoes(escopo: string): Record<string, string> {
  const bloco = CSS.match(new RegExp(`${escopo}\\s*\\{([^}]*)\\}`));
  if (!bloco) throw new Error(`escopo não encontrado no CSS: ${escopo}`);
  const out: Record<string, string> = {};
  for (const m of bloco[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

const RAIZ = declaracoes(':root');

/** Compõe `cor` com alpha `a` sobre `fundo` (ambos hex). Alpha compositing simples. */
function sobrepor(cor: string, a: number, fundo: string): string {
  const c = hexToRgb(cor);
  const f = hexToRgb(fundo);
  if (!c || !f) throw new Error(`hex inválido: ${cor} / ${fundo}`);
  const mix = c.map((v, i) => Math.round(v * a + f[i] * (1 - a)));
  return `#${mix.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Resolve um valor de cor do CSS para hex opaco, dado o fundo sobre o qual ele será pintado.
 * Suporta: hex direto, var(--token), e color-mix(in srgb, <cor> N%, transparent|white M%).
 */
function resolver(valor: string, fundo: string): string {
  const v = valor.trim();

  const varMatch = v.match(/^var\((--[\w-]+)\)$/);
  if (varMatch) return resolver(RAIZ[varMatch[1]] ?? '#000000', fundo);

  const mix = v.match(/^color-mix\(in srgb,\s*(.+?)\s+(\d+)%\s*,\s*(.+?)\s*\)$/);
  if (mix) {
    const base = resolver(mix[1], fundo);
    const pct = Number(mix[2]) / 100;
    const outro = mix[3].trim();
    if (outro === 'transparent') return sobrepor(base, pct, fundo);
    // color-mix(in srgb, X N%, white M%) — mistura opaca entre X e branco.
    const [, brancoPct] = outro.match(/^white\s+(\d+)%$/) ?? [];
    if (brancoPct) {
      const total = pct + Number(brancoPct) / 100;
      return sobrepor(base, pct / total, '#ffffff');
    }
    throw new Error(`color-mix não suportado: ${v}`);
  }

  if (/^#[0-9a-f]{3,6}$/i.test(v)) return v;
  throw new Error(`valor de cor não suportado: ${v}`);
}

const PRESETS = ['mata', 'noite', 'areia', 'ipe'] as const;
const FASES = ['madrugada', 'manha', 'tarde', 'noite'] as const;

/** O véu de cada fase, extraído das regras `.ramo-page[data-living='…'] .ramo-bg-veil`. */
function veuDaFase(fase: string): { cor: string; alpha: number } {
  const re = new RegExp(
    `\\.ramo-page\\[data-living='${fase}'\\]\\s*\\.ramo-bg-veil\\s*\\{[^}]*background:\\s*color-mix\\(in srgb,\\s*(.+?)\\s+(\\d+)%\\s*,\\s*transparent\\s*\\)`,
  );
  const m = CSS.match(re);
  if (!m) throw new Error(`véu da fase não encontrado: ${fase}`);
  const bruto = m[1].trim();
  const cor = bruto.startsWith('var(') ? RAIZ[bruto.slice(4, -1)] : bruto;
  return { cor, alpha: Number(m[2]) / 100 };
}

describe('Tema Vivo — contraste AA nas 16 combinações', () => {
  for (const preset of PRESETS) {
    const tema = declaracoes(`\\.theme-${preset}`);

    for (const fase of FASES) {
      const veu = veuDaFase(fase);

      test(`${preset} × ${fase}`, () => {
        const fundoBase = resolver(tema['--color-bg'], '#ffffff');
        const fundo = sobrepor(veu.cor, veu.alpha, fundoBase);

        const texto = resolver(tema['--color-text'], fundo);
        const muted = resolver(tema['--color-text-muted'], fundo);

        expect(contrastRatio(texto, fundo), `--color-text em ${preset}/${fase}`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(muted, fundo), `--color-text-muted em ${preset}/${fase}`).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

test('prefers-contrast: more remove o véu do Tema Vivo', () => {
  expect(CSS).toMatch(/@media\s*\(prefers-contrast:\s*more\)/);
});
```

- [ ] **Step 2: Rodar e ver a reprovação real**

Run: `cd frontend; npm test -- themes.contrast`
Expected: FAIL. Esperam-se **12 falhas de `--color-text-muted`** (os 3 presets claros × 4 fases; `noite` passa) e **1 falha** do teste de `prefers-contrast`. Anote os números medidos — eles vão para o doc do Step 5.

Se o teste explodir com "valor de cor não suportado" em vez de reprovar por contraste, o resolvedor não deu conta de alguma declaração do CSS: conserte o **resolvedor**, não o CSS.

- [ ] **Step 3: Corrigir o `--color-text-muted` nos quatro presets**

Em `frontend/src/styles/themes.css`, trocar `62%` por `74%` nas **quatro** declarações de `--color-text-muted` (mata, noite, areia, ipe) e anotar o porquê logo acima do primeiro preset:

```css
/*
 * --color-text-muted a 62% reprovava AA (~3,9:1) nos temas claros, e o véu do Tema
 * Vivo ainda comia um fio de contraste. A 74% as 16 combinações passam de 4,5:1.
 * Aferido por themes.contrast.test.ts — não baixe este número sem rodar o teste.
 */
```

Rodar de novo e ajustar **apenas esse número** (para cima, em passos de 2%) até as 16 combinações passarem.

Run: `cd frontend; npm test -- themes.contrast`
Expected: as 16 passam; só o teste de `prefers-contrast` continua vermelho.

- [ ] **Step 4: `prefers-contrast: more`**

Ao final de `themes.css`, depois das regras do véu:

```css
/*
 * Quem pede mais contraste no sistema não quer atmosfera: o véu do Tema Vivo sai de
 * cena (ele é decoração de clima, nunca informação) e o texto secundário vira o texto
 * cheio. Vale para qualquer preset e qualquer fase do dia.
 */
@media (prefers-contrast: more) {
  .ramo-page[data-living] .ramo-bg-veil {
    background: transparent;
  }

  .theme-mata,
  .theme-noite,
  .theme-areia,
  .theme-ipe {
    --color-text-muted: var(--color-text);
  }
}
```

Run: `cd frontend; npm test -- themes.contrast`
Expected: **17 testes PASS**.

- [ ] **Step 5: Documentar a auditoria**

Criar `docs/acessibilidade-tema-vivo.md` com: o que foi aferido (4 presets × 4 fases, texto e texto secundário), os números **medidos** no Step 2 (antes) e após o Step 3 (depois), a correção aplicada (62% → o valor final), a decisão de `prefers-contrast: more` e — importante — a conclusão de que **`prefers-reduced-motion` não se aplica ao Tema Vivo** porque ele não anima (cor de véu estática, recalculada no máximo 4× ao dia), enquanto o Caule, que anima, já respeita a preferência em `Stem.tsx` e `Stem.css`. Fechar com o ponteiro: a régua permanente é `frontend/src/styles/themes.contrast.test.ts`.

- [ ] **Step 6: Suíte completa, lint e build; commit**

Run: `cd frontend; npm test; npm run lint; npm run build`
Expected: tudo verde. **Se algum teste de outro componente quebrar**, é porque ele dependia do muted antigo — investigue antes de mexer no teste.

```bash
git add frontend/src/styles/themes.css frontend/src/styles/themes.contrast.test.ts docs/acessibilidade-tema-vivo.md
git commit -m "fix: contraste AA do texto secundario nas 16 combinacoes do Tema Vivo"
```

---

### Task 5: Fechamento da fase

**Files:**
- Modify: `docs/proximos-passos.md`
- Modify: `.superpowers/sdd/progress.md` (ledger)

- [ ] **Step 1: Suítes completas**

Run: `cd backend; .\mvnw.cmd verify`
Expected: BUILD SUCCESS (a fase não tocou no backend — isto é prova de não-regressão).

Run: `cd frontend; npm test; npm run lint; npm run build`
Expected: verdes.

- [ ] **Step 2: QA de browser**

Subir `.\mvnw.cmd spring-boot:run` (backend) e `npm run dev` (frontend). Conferir:
1. `/recursos` — a seção do comparativo aparece após "O resto do kit"; **em 360px de largura a tabela vira cards e a página NÃO rola horizontal**; a nota com a data aparece; nenhum nome de concorrente na tela.
2. Logar com `demo@cafejardim.com.br` / `cafejardim123`. Trocar a URL de um link para algo que quebre (ex.: `https://exemplo.invalido/x`), esperar a rodada do Guardião (ou reiniciar o backend — ele checa ~30s depois de subir) e conferir: badge com "1" no item **Saúde** do menu lateral **e** da barra inferior (reduza a janela), card de aviso no topo do editor, e o número do badge **igual** ao da tela `/painel/saude`. Consertar a URL → o badge some depois do próximo carregamento do painel.
3. Página pública `/cafejardim` com o Tema Vivo ligado: texto secundário legível. Se o SO permitir, ligar "mais contraste" e conferir que o véu some.

- [ ] **Step 3: Lighthouse da home**

Rodar Lighthouse em `/` (produção: `npm run build && npm run preview`). **Exigência da fase: performance e acessibilidade ≥ 90.** Se reprovar, o número medido e a causa vão para `docs/proximos-passos.md` — não deixe passar em silêncio.

- [ ] **Step 4: Atualizar `docs/proximos-passos.md`**

Marcar a Fase 4 como concluída, registrando **o que foi cortado no portão e por quê**: item 1 (marketing na home) cortado porque a home já entregava; Caule mantido como está por decisão do dono; alertas por **e-mail** do Guardião adiados junto com o relatório semanal da Fase 2, **ambos presos à mesma fundação ausente** (e-mail transacional) — quando ela chegar, o degrau in-app desta fase vira o gatilho do e-mail, e aí sim entram `LinkBrokenEvent`, detecção de transição OK→BROKEN e cooldown.

- [ ] **Step 5: Retro das 4 fases**

Acrescentar ao mesmo doc uma retro curta: o que as 4 fases mudaram nos números (cadastros, páginas publicadas). **Se não houver instrumentação para responder — e provavelmente não há, o produto ainda não está em produção — diga isso explicitamente em vez de inventar números.** A retro honesta aqui é qualitativa: o que entrou (por fase), o que foi cortado no portão e por quê, e o que continua bloqueado por fundação ausente (e-mail transacional, upload de imagem, billing).

- [ ] **Step 6: Commit**

```bash
git add docs/proximos-passos.md .superpowers/sdd/progress.md
git commit -m "docs: fase 4 da analise competitiva concluida"
```

---

## Self-review (executado na escrita)

- **Cobertura das decisões do portão:** comparativo → Tasks 1–2; badge do Guardião → Task 3; auditoria do Tema Vivo → Task 4; fechamento (Lighthouse + retro) → Task 5. Item 1 cortado e Caule intocado, ambos registrados na seção de decisões. ✓
- **Placeholders:** nenhum "TBD". As tarefas que tocam arquivos não lidos na íntegra (`EditorPage.tsx`, `AppShell.css`, `admin.css`) dizem explicitamente "leia o arquivo e localize X" e trazem o código novo completo, com os tokens de fallback marcados como rede de segurança. ✓
- **Consistência de tipos:** `LinhaComparativo`/`ValorComparativo`/`COMPARATIVO`/`COMPARATIVO_DATA` (Task 1) são exatamente os nomes importados na Task 2. `contarQuebrados`/`useBrokenLinks` (Task 3) idem entre hook, teste e os três consumidores. `contrastRatio`/`hexToRgb` existem em `utils/contrast.ts` e são exportados. ✓
- **Nenhuma migration:** confirmado — nenhuma tarefa toca em `db/migration/`. A Task 5 roda `mvnw verify` justamente para provar que o backend segue intacto. ✓
- **Risco conhecido e aceito:** a Task 4 muda um token (`--color-text-muted`) que a **página pública de todos os temas** consome. É uma correção de acessibilidade real (o texto secundário reprovava AA), não um efeito colateral — mas é a única mudança desta fase visível para o visitante final, e merece um olhar na revisão da branch.
