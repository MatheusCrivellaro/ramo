import { useEffect } from 'react';
import { PUBLIC_HOST } from '../config';
import { SEO, dadosDoSite } from '../data/seo';
import type { Caminho } from '../data/seo';
import { definirCanonico, definirDados, definirTitulo } from '../utils/cabecalho';

/** Título das telas que não são para a busca (entrada e painel). */
export function usePageTitle(title: string) {
  useEffect(() => {
    definirTitulo(title);
    definirCanonico(null);
    definirDados(null);
  }, [title]);
}

/** Título, descrição, endereço oficial e dados de uma página do site, conforme data/seo.ts. */
export function useSeoDoSite(pathname: string) {
  useEffect(() => {
    const caminho = (pathname.replace(/\/+$/, '') || '/') as Caminho;
    const seo = SEO[caminho];
    if (!seo) return;
    definirTitulo(seo.titulo, seo.descricao);
    definirCanonico(`https://${PUBLIC_HOST}${caminho}`);
    definirDados(dadosDoSite(caminho, PUBLIC_HOST));
  }, [pathname]);
}
