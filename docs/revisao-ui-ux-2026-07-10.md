# Revisão de UI/UX — painel e página pública (2026-07-10)

Escopo: os ajustes pedidos (fundos vazando na prévia, Caule por padrão, botões
desacoplados dos temas, cortes de borda, ícone do WhatsApp) + varredura geral de
UI/UX no painel e na página pública. Método: leitura do código (motor de tema,
renderer, seções do painel) e verificação ao vivo no navegador (desktop 1360px e
mobile 390px, conta demo).

---

## 1. Ajustes solicitados — feitos

### 1.1 Fundos que "pintavam" o painel (Degradê próprio, Animado, Imagem)

**Causa raiz:** as camadas de fundo da página pública usam `position: fixed`
(`.ramo-bg-media` para imagem/aurora, `.bg-degrade-custom::before` para o véu de
reforço do degradê próprio, `.ramo-bg-veil` do Tema Vivo). `fixed` ancora no
viewport — dentro da prévia do painel, isso pintava o painel inteiro, não o
celular.

**Correção:** override escopado na prévia (`PreviewFrame.css`): dentro de
`.phone-frame__screen`, essas camadas passam a `position: absolute`, ancoradas na
própria `.ramo-page`. A página pública real continua com o comportamento fixo.

### 1.2 Caule desligado por padrão

- Backend: `Theme.showStem` agora nasce `false`; migração `V4` ajusta o DEFAULT
  da coluna (`page.theme_show_stem`). Páginas existentes mantêm o valor salvo; o
  seed do demo continua com o valor explícito dele.
- Frontend: fallback `DEFAULT_THEME` do editor acompanha.
- Doc `api-painel.md` atualizada (defaults).

⚠️ O backend dev que estava rodando na porta 8080 é **anterior** a essa mudança —
reinicie (`.\mvnw.cmd spring-boot:run`) para valer em contas novas.

### 1.3 Botões desacoplados dos temas prontos

Os campos já existiam de ponta a ponta (tipos, PATCH, validação no backend, CSS)
— só não havia controle no painel; a única porta de entrada eram os temas
curados. A seção **Aparência** ganhou o bloco "Botões" completo, seguindo o mapa
já planejado em `docs/personalizacao-pagina.md` §6:

- **Estilo do botão** (7): Cartão, Cheio, Contorno, Sombra dura, Vidro,
  Flutuante, Degradê.
- **Forma** (já existia) e **Tamanho** (Compacto/Médio/Confortável — novo).
- **Efeito ao passar o mouse**: Elevar, Encher, Brilho, Clicar.
- **Cores**: 2ª cor do degradê (quando o estilo é Degradê), cor do botão
  (`cardColor`), cor do texto do botão (`cardTextColor`) e cor do texto da
  página (`textColor`) — todas opcionais com "Voltar ao automático".
- **Caule**: com o Caule ligado, aparece o seletor de estilo
  (Broto/Trepadeira/Bambu/Orvalho) — antes só existia no playground `/dev/temas`.

**Efeito intrínseco:** o estilo **Sombra dura** (usado por Papelaria e Serrado)
tem o efeito de "clicar" (`pressionar`) como parte da identidade do estilo — a
sombra dura é o que o clique "empurra". Ao selecioná-lo, o efeito trava em
"Clicar" (com explicação no painel). Nos demais estilos, "Clicar" é uma opção
livre com comportamento adaptado: afundamento sutil (`scale`) no caso geral e
sombra que encolhe no estilo Flutuante.

### 1.4 Bordas/detalhes cortados nos botões

**Causa raiz:** `.link-group__inner` tinha `overflow: hidden` permanente (era
necessário para a animação de dobra dos grupos). Isso cortava a sombra do
Sombra dura (4px além do cartão), a sombra difusa do Flutuante, o outline de
foco e as animações de hover (Elevar sobe 2px, Pressionar desce 2px).

**Correção:** o corte agora só existe **enquanto a dobra anima** (timer de 320ms
≈ `--dur-base` + folga) **e com a aba fechada**. Grupo aberto em repouso não
corta nada. Verificado no navegador: sombras íntegras, dobra continua limpa.

### 1.5 Ícone oficial do WhatsApp

`react-icons` adicionado (`FaWhatsapp`, Font Awesome 6) no lugar do desenho
próprio, que não era reconhecível como a marca. Os demais ícones sociais seguem
com o traço fino da identidade (registrado em comentário no código).

---

## 2. Bugs adicionais encontrados — corrigidos

### 2.1 Texto do cartão PIX ilegível sobre fundos escuros (alto impacto)

O cartão PIX é claro (`--color-bg-elevated`), mas a chave e o rótulo usavam a
tinta **da página** (`--color-text`). Com fundo escuro escolhido pelo dono
(imagem, aurora, degradê escuro), a tinta da página vira clara → texto claro
sobre cartão branco, praticamente invisível (reproduzido ao vivo).
**Fix:** o cartão PIX passa a usar `--card-text` como os cartões de link.

### 2.2 Cartões de link com o mesmo risco quando não há cor de cartão

`--card-text` só era calculada quando o dono escolhia `cardColor`/
`cardTextColor`. Sem elas + fundo escuro, os cartões (claros, do preset)
herdavam a tinta clara da página. **Fix:** com qualquer fundo escolhido, o motor
de tema calcula `--card-text` legível sobre o cartão efetivo do preset.

### 2.3 Gráfico de métricas com barra única esticada

A API devolve só os dias com registro; com um dia de dados, o gráfico renderizava
**uma barra na largura toda** (parecia quebrado — reproduzido ao vivo). **Fix:**
a série agora preenche o intervalo De/Até com dias zerados; um dia de visita
vira uma barra proporcional entre 30.

### 2.4 Autosave perdia a última edição ao trocar de rota

No unmount, o timer do debounce (600ms) era **cancelado sem salvar**: editar e
clicar em Métricas/Saúde em menos de ~0,6s descartava a mudança em silêncio
(o indicador ainda mostrava "Salvando…"). **Fix:** o unmount agora dá *flush* na
mudança pendente.

---

## 3. Recomendações da revisão — status (2ª rodada, mesma data)

Os itens abaixo foram levantados na revisão e **implementados em seguida**:

1. **Sessões concorrentes** *(mitigado)* — o painel agora revalida
   silenciosamente (`GET /my/page` + grupos) ao voltar para a aba depois de
   ≥15s escondida, sem desmontar o editor. A proteção completa (versão/ETag +
   `409`) segue como recomendação de backend para o roadmap.
2. **Fechar/esconder a aba dentro do debounce** *(corrigido)* — o autosave dá
   flush em `pagehide`/`visibilitychange: hidden`, e as mutações do
   `adminClient` usam `fetch keepalive` para sobreviver ao fechamento.
3. **"Encher" + estilo "Cheio"** *(corrigido)* — o preenchimento usa um tom
   escurecido do acento; o hover voltou a ser visível.
4. **Aviso de contraste do acento** *(corrigido)* — não dispara mais nos
   estilos Cheio/Degradê, onde o acento vira fundo de botão com texto
   calculado. De quebra: `--color-accent-contrast` agora é recalculada para
   acentos livres (antes, um acento claro custom herdava texto branco do
   preset no estilo Cheio — ilegível).
5. **Grupo vazio** *(corrigido)* — a mensagem do editor avisa que grupos vazios
   não aparecem na página pública, e a prévia passou a se comportar como a
   rota pública real (que já os omitia — a prévia mostrava um título de grupo
   que o visitante nunca veria).
6. **A11y dos radiogroups** *(corrigido)* — `useRovingRadio` +
   `ChipGroup` compartilhado: setas movem seleção e foco (roving tabindex,
   WAI-ARIA APG) em todos os grupos de chips, swatches de cor/degradê, galeria
   de temas, layout de grupo e apresentação de link (pulando opções
   desabilitadas).
7. **Labels do gráfico** *(corrigido)* — os rótulos saíram do SVG esticado e
   viraram HTML posicionado; a tipografia não distorce mais.
8. **`CLAUDE.md`** *(corrigido)* — documenta o `npm test` (vitest).

### Permanecem como recomendação (fases futuras)

- **Upload de imagem de fundo/capa** (hoje só URL) — maior fricção do fluxo
  para o público-alvo; já mapeado como fase posterior em
  `personalizacao-pagina.md` (exige storage no backend).
- **Véu mínimo de 45%** sobre fotos claras — um cálculo de brilho da imagem
  permitiria véus mais leves com segurança (esbarra em CORS para medir a
  imagem no cliente; avaliar no backend junto com o upload).
- **Versão/ETag + `409`** no PATCH da página para resolver de vez a
  concorrência entre sessões (a revalidação ao focar reduz, não elimina).

---

## 4. O que foi verificado ao vivo (sem problemas)

- Prévia do painel com os 8 tipos de fundo — nenhuma camada vaza mais para o
  painel; véu do Tema Vivo incluído no fix.
- Fluxo completo da seção Botões (troca de estilo, trava do Pressionar,
  aparição condicional da 2ª cor do degradê e do estilo do Caule) com
  persistência via PATCH aceita pelo backend atual.
- Página pública: dobra de grupo (fecha/abre) sem cortes; foco visível;
  WhatsApp oficial; PIX legível após o fix.
- Painel mobile (390px): alternância Editar/Prévia, navegação inferior, sem
  transbordo horizontal.
- Rotas de erro: 404 pública ("Este ramo ainda não brotou") e /criar logado
  (redireciona ao painel) — ok.
- Console sem erros de JS nas rotas visitadas.

## 5. Arquivos alterados

| Arquivo | Mudança |
|---|---|
| `frontend/src/components/admin/PreviewFrame/PreviewFrame.css` | contém camadas fixed na prévia |
| `backend/.../page/Theme.java` + `db/migration/V4__caule_desligado_por_padrao.sql` | Caule off por padrão |
| `docs/api-painel.md` | defaults atualizados |
| `frontend/src/pages/admin/EditorPage.tsx` | fallback showStem false |
| `frontend/src/components/admin/sections/AppearanceSection.tsx` | seção Botões completa + cores + estilo do Caule |
| `frontend/src/styles/admin.css` | `.adm-subsection-title` |
| `frontend/src/components/LinkGroup/LinkGroup.tsx` + `.css` | corte só durante a dobra |
| `frontend/src/components/SocialIcons/icons.tsx` + `frontend/package.json` | WhatsApp oficial (react-icons) |
| `frontend/src/utils/theme.ts` | `--card-text` sempre legível com fundo escolhido |
| `frontend/src/components/PixButton/PixButton.css` | PIX usa a tinta do cartão |
| `frontend/src/pages/admin/MetricsPage.tsx` | série diária preenchida com zeros |
| `frontend/src/hooks/useAutosave.ts` | flush do save pendente no unmount |

Validação: `npm run build` (type check), `oxlint` (só warnings pré-existentes),
`vitest` 5/5, backend `mvnw verify` verde.
