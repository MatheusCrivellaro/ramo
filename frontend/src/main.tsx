import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.tsx';
import { Tropeco } from './components/Tropeco/Tropeco';

// Saiu uma versão nova com o site aberto: o pedaço antigo não existe mais. Recarrega uma vez.
window.addEventListener('vite:preloadError', (e) => {
  const agora = Date.now();
  try {
    if (agora - Number(sessionStorage.getItem('ramo-versao') ?? 0) < 60_000) return;
    sessionStorage.setItem('ramo-versao', String(agora));
  } catch {
    return; // sem onde anotar, não arrisca recarregar sem parar
  }
  e.preventDefault();
  window.location.reload();
});

const raiz = document.getElementById('root')!;
const app = (
  <StrictMode>
    <BrowserRouter>
      <Tropeco>
        <App />
      </Tropeco>
    </BrowserRouter>
  </StrictMode>
);

// As páginas do site chegam prontas do build (scripts/prerender.mjs); o resto nasce vazio.
if (raiz.hasChildNodes()) hydrateRoot(raiz, app);
else createRoot(raiz).render(app);
