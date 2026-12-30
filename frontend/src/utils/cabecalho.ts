/** O que a página diz de si aos buscadores, atualizado quando a navegação acontece sem recarregar. */

export function definirTitulo(titulo: string, descricao?: string) {
  document.title = titulo;
  if (descricao === undefined) return;
  let meta = document.querySelector('meta[name="description"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'description');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', descricao);
}

/** Endereço oficial desta página. null tira a marcação, para uma tela não herdar o da anterior. */
export function definirCanonico(url: string | null) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!url) return link?.remove();
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = url;
}

/** Dados estruturados (schema.org). null remove. */
export function definirDados(dados: object | null) {
  let el = document.querySelector('script[type="application/ld+json"]');
  if (!dados) return el?.remove();
  if (!el) {
    el = document.createElement('script');
    el.setAttribute('type', 'application/ld+json');
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(dados);
}
