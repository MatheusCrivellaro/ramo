# Ramo — Frontend

SPA em React, Vite e TypeScript, com CSS puro. São três superfícies em pacotes separados: a **página pública** vai no principal, porque abre no 4G do cliente; site, entrada e painel carregam sob demanda (`src/rotas/`).

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # confere tipos e gera dist/, com o HTML de cada página do site, robots.txt, sitemap.xml e llms.txt
npm run lint
npm test
```

## Configuração

| Variável | Para quê | Padrão |
|---|---|---|
| `VITE_PUBLIC_HOST` | endereço mostrado e usado no SEO | `ramo.bio` |
| `VITE_API_URL` | base da API | `http://localhost:8080` em dev; mesma origem em produção |
| `VITE_SUPPORT_EMAIL` | contato | `oi@<host>` |
| `VITE_LEGAL_NAME` `VITE_LEGAL_ID` `VITE_LEGAL_ADDRESS` | quem vende, no rodapé e nos termos | vazio |

Sem API, os endereços de exemplo (`src/data/exemplos.ts`) continuam abrindo.

## Rotas

| Rota | O que é |
|---|---|
| `/` `/recursos` `/planos` `/exemplos` `/ajuda` `/termos` `/privacidade` | site |
| `/entrar` `/criar` `/esqueci` `/redefinir` | entrada |
| `/painel` e `/painel/{metricas,contatos,divulgacao,saude,plano,conta}` | painel |
| `/admin`, `/admin/entrar`, `/admin/{contas,grupos,registro}` e `/admin/contas/:id/{pagina,numeros,saude}` | admin da equipe (`gestao` no código) |
| `/checkout/simulado` | pagamento de mentira, só em dev |
| `/:slug` | página pública |

Aberta em outro domínio (`isCustomHost`), a SPA mostra só a página do dono daquele domínio.

## Peças que valem conhecer

- **`PageRenderer`** desenha a página pública na rota, na prévia do painel e nos celulares do site. Não crie uma segunda versão. A prévia passa por `utils/adminPreviewMapper.ts`, que não filtra links agendados.
- **`api/adminClient.ts`**: o token de acesso fica só em memória. No boot, a sessão volta pelo cookie. Um 401 tenta renovar uma vez, sem repetir chamadas em paralelo. Um 402 abre o `PlanoDialog`. As telas do dono usam `usePainelApi()` (`admin/PainelContext.tsx`), e não o módulo direto: no admin, o mesmo editor fala com a conta escolhida.
- **`useAutosave`** compara por conteúdo (`JSON.stringify`). Uma flag mutável quebra no StrictMode.
- **Estilos**: `tokens.css` (base), `themes.css` e `page-theme/` (tema do dono), `marketing.css` (`mk-*`), `admin.css` (`adm-*`). Um teste lê os tokens e confere contraste AA em todos os temas.
