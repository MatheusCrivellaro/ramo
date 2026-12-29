import { StrictMode } from 'react';
import { prerender } from 'react-dom/static';
import { StaticRouter } from 'react-router-dom';
import { Rotas } from './App';
import { PUBLIC_HOST } from './config';
import { CAMINHOS, SEO, dadosDoSite, llms, robots, sitemap } from './data/seo';

/** Só roda no build (scripts/prerender.mjs): monta o HTML de cada página do site. */
export async function paginas() {
  return Promise.all(
    CAMINHOS.map(async (caminho) => {
      const { prelude } = await prerender(
        <StrictMode>
          <StaticRouter location={caminho}>
            <Rotas />
          </StaticRouter>
        </StrictMode>,
        // Num pedaço só: em partes, o React juntaria com script embutido, que a nossa CSP barra.
        { progressiveChunkSize: Number.MAX_SAFE_INTEGER },
      );
      const html = await new Response(prelude).text();
      return { caminho, html, url: `https://${PUBLIC_HOST}${caminho}`, dados: dadosDoSite(caminho, PUBLIC_HOST), ...SEO[caminho] };
    }),
  );
}

export const arquivos: Record<string, string> = {
  'robots.txt': robots(PUBLIC_HOST),
  'sitemap.xml': sitemap(PUBLIC_HOST),
  'llms.txt': llms(PUBLIC_HOST),
};
