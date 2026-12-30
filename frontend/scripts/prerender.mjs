/*
 * Depois do `vite build`: escreve o HTML completo de cada página do site, robots.txt, sitemap.xml e llms.txt.
 * `app.html` é a casca vazia, para o painel e as páginas das lojas; `index.html` passa a ser a home pronta.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

process.env.NODE_ENV = 'production';
const { paginas, arquivos } = await import('../dist-ssr/prerender.js');

const casca = readFileSync('dist/index.html', 'utf8');
const manifesto = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
const texto = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** Estilos e scripts do pedaço "site", para a página já chegar vestida. */
function doSite() {
  const vistos = new Set();
  const css = new Set();
  const js = new Set();
  (function andar(chave) {
    if (vistos.has(chave)) return;
    vistos.add(chave);
    const m = manifesto[chave];
    m.css?.forEach((f) => css.add(f));
    js.add(m.file);
    m.imports?.forEach(andar);
  })('src/rotas/site.ts');
  const novo = (f) => !casca.includes(f);
  return [
    ...[...css].filter(novo).map((f) => `<link rel="stylesheet" crossorigin href="/${f}">`),
    ...[...js].filter(novo).map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`),
  ].join('\n    ');
}

function trocar(html, de, para) {
  if (html.search(de) < 0) throw new Error(`index.html mudou: não achei ${de}`);
  return html.replace(de, () => para);
}

const extras = doSite();
for (const p of await paginas()) {
  if (!/<h1[ >]/.test(p.html) || /<script/.test(p.html)) throw new Error(`HTML inesperado em ${p.caminho}`);
  const dados = p.dados ? `\n    <script type="application/ld+json">${JSON.stringify(p.dados).replace(/</g, '\\u003c')}</script>` : '';
  let html = trocar(casca, /<title>.*<\/title>/, `<title>${texto(p.titulo)}</title>`);
  html = trocar(html, /<meta name="description" content="[^"]*/, `<meta name="description" content="${texto(p.descricao)}`);
  html = trocar(html, /<meta property="og:title" content="[^"]*/, `<meta property="og:title" content="${texto(p.titulo)}`);
  html = trocar(html, /<meta property="og:description" content="[^"]*/, `<meta property="og:description" content="${texto(p.descricao)}`);
  html = trocar(html, '</head>', `  <link rel="canonical" href="${p.url}" />\n    <meta property="og:url" content="${p.url}" />\n    ${extras}${dados}\n  </head>`);
  html = trocar(html, '<div id="root"></div>', `<div id="root">${p.html}</div>`);
  const pasta = `dist${p.caminho === '/' ? '' : p.caminho}`;
  mkdirSync(pasta, { recursive: true });
  writeFileSync(`${pasta}/index.html`, html);
  console.log(`pronta ${p.caminho} (${Math.round(html.length / 1024)} kB)`);
}
writeFileSync('dist/app.html', casca);
for (const [nome, conteudo] of Object.entries(arquivos)) writeFileSync(`dist/${nome}`, conteudo);
rmSync('dist/.vite', { recursive: true });
rmSync('dist-ssr', { recursive: true });
