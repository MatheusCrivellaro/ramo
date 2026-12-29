# Google e assistentes de IA: diagnóstico e plano

Pesquisa de 21/12/2026. Vale para o site do Ramo e para a página de cada negócio.

## O que a pesquisa mostrou

1. **Para a IA do Google, vale o SEO de sempre.** A página precisa estar indexada e poder aparecer com trecho. [O guia do Google](https://developers.google.com/search/docs/appearance/ai-features) diz que não é preciso arquivo especial, marcação nova nem texto escrito "para IA". No Search Console, o controle [Search generative AI](https://support.google.com/webmasters/answer/16908024) já vem ligado; basta não desligar.
2. **Robôs de IA, em geral, não executam JavaScript.** O Google executa. A medição mais citada, da Vercel com a MERJ, é de [dezembro de 2024](https://www.searchviu.com/en/guides/ai-crawlers-javascript-rendering/), então não é garantia, mas entregar o HTML pronto resolve para todos. O Google também [recomenda isso](https://developers.google.com/search/docs/crawling-indexing/javascript/dynamic-rendering) no lugar de servir uma versão só para robôs.
3. **Cada empresa separa busca de treino.** [OpenAI](https://developers.openai.com/api/docs/bots): `OAI-SearchBot` é a busca do ChatGPT, `GPTBot` é treino. [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler): `Claude-SearchBot` e `ClaudeBot`. [Perplexity](https://docs.perplexity.ai/guides/bots): `PerplexityBot`.
4. **`llms.txt` quase não é lido.** O Google diz que não usa, e uma análise da Ahrefs viu [97% dos arquivos sem nenhum acesso](https://ppc.land/llms-txt-adoption-rises-8-8x-but-97-of-files-get-zero-ai-requests/) em um mês. Temos um porque ele se gera sozinho, não porque traga visita.
5. **O que faz ser citado** é responder exatamente o que a pessoa perguntou. Um [estudo controlado](https://arxiv.org/abs/2605.25517) aponta relevância e posição na busca como os maiores fatores, com ajuda de preço explícito e data recente. Só mudar a formatação quase não muda nada.
6. **FAQ em destaque no Google acabou** em [maio de 2026](https://developers.google.com/search/updates). As perguntas continuam úteis pelo texto, sem marcação.
7. **Páginas em massa são risco.** "Link na bio para barbearia em Campinas", repetido por cidade, é [abuso de páginas de entrada](https://developers.google.com/search/docs/essentials/spam-policies).

## Como estava

| Problema | Efeito |
|---|---|
| Todas as páginas chegavam vazias, com o título "Ramo" | Robô sem JavaScript não lia nada |
| Sem endereço canônico nem dados estruturados | `/planos` e `/planos/` pareciam páginas diferentes |
| Lojas de exemplo podiam ser indexadas | Negócio inventado apareceria como real |
| `Disallow: /painel` | Fechava também uma loja chamada "painelarte" |
| Endereço inexistente respondia 200 | O Google trata como erro disfarçado |

## Fase 1: o site (feita)

- HTML completo de cada página gerado no build (`src/prerender.tsx`, `scripts/prerender.mjs`), igual para pessoas e robôs.
- Título, descrição, canônico, sitemap, robots e `llms.txt` saem de `src/data/seo.ts`.
- Dados estruturados do Ramo com os preços cobrados, sem notas nem avaliações inventadas.
- Perguntas "O que é o Ramo?" e "Quanto custa o Ramo?", com resposta direta.
- Todos os robôs liberados, inclusive os de treino: para uma marca nova, ser conhecida vale mais do que reter o texto. Para mudar, use `robots()` em `seo.ts`.
- `noindex` nos exemplos, na entrada, no cadastro e em endereço inexistente.
- Página da loja com canônico e dados do negócio (nome, contato, redes e produtos). Por enquanto, só para quem executa JavaScript.
- Endereço inexistente pede para não ser listado; responder 404 vem na fase 2. No domínio de assinante, o `robots.txt` é o dele.

## Fase 2: a página de cada loja (depende do sistema em Python)

É a parte que mais ajuda o assinante e a que mais traz páginas para a busca.

1. A API entrega `/:slug` já com título, descrição, canônico, dados estruturados e o texto da loja dentro de `app.html`, para todos os visitantes. O React assume em seguida. Substitui a rota de prévia só para robôs.
2. Endereço que não existe responde 404; loja despublicada também.
3. Loja com domínio próprio: o canônico em `/:slug` aponta para o domínio dela.
4. Horário completo e endereço nos dados estruturados. Hoje a API pública só manda "aberto agora"; o endereço precisa de um campo novo. Com endereço, o tipo passa a `LocalBusiness`.
5. `sitemap-lojas.xml`, com a data real da última mudança. Entram só páginas publicadas e com conteúdo (bio e pelo menos três itens); as outras levam `noindex`, para uma leva de páginas vazias não prejudicar o site todo.
6. Chave "Aparecer no Google" no painel, ligada por padrão.
7. [IndexNow](https://www.indexnow.org/documentation) ao publicar ou mudar uma loja: avisa o Bing e outros participantes.

## Fase 3: quando o domínio estiver no ar

1. Feito: o `robots.txt` libera o site, e os preços saem como disponíveis (`InStock`).
2. Feito: o `www` redireciona para `ramo.bio`.
3. [Google Search Console](https://search.google.com/search-console): confirmar o domínio pelo DNS, enviar o sitemap e pedir a indexação da home e dos planos.
4. [Bing Webmaster Tools](https://www.bing.com/webmasters): importar do Search Console.
5. Conferir os dados em <https://validator.schema.org>.

## Fase 4: conteúdo e reputação (contínua)

- **Guias que respondem uma pergunta real**, com imagens do próprio produto: "como colocar link na bio do Instagram", "como receber pedido pelo WhatsApp com cardápio", "como fazer QR Code do Pix com valor". Um por vez, escrito com cuidado.
- **Uma página por ramo**, só quando houver conteúdo próprio (o que colocar, exemplo comentado, dúvidas daquele ofício). Começar por confeitaria, barbearia e manicure. Nunca por cidade.
- **Ser citado fora do site**: Instagram do Ramo, diretórios de ferramentas brasileiras, parceiros e clientes reais com autorização.
- O selo "Feito com Ramo" já leva cada loja grátis ao site.

## Como medir

- Search Console, toda semana: páginas indexadas, buscas que mostram o Ramo e cliques.
- Uma vez por mês, perguntar ao ChatGPT, Gemini, Claude e Perplexity: "qual o melhor link na bio para confeitaria?" e "quanto custa o Ramo link na bio?". Anotar se o Ramo aparece e se o preço está certo.
- Página nova costuma levar de dias a semanas para entrar na busca. Nenhuma técnica garante posição.
