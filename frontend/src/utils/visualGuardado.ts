import type { PageTheme } from '../types/page';
import { toThemeInput } from './themeInput';

const chave = (slug: string) => `ramo.visual.${slug}`;

/** Compara pelo conteúdo: o servidor devolve os campos noutra ordem e os vazios como nulos. */
const assinatura = (t: PageTheme) =>
  JSON.stringify(toThemeInput(t), (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).filter(([, x]) => x != null && x !== '').sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );

/**
 * Visual do Pro montado numa conta grátis: espera neste aparelho até a assinatura.
 * Vai junto o visual que estava no ar: se ele já mudou, em outro aparelho por exemplo, o guardado não vale mais.
 */
export const visualGuardado = {
  guardar(slug: string, tema: PageTheme, noAr: PageTheme) {
    try {
      localStorage.setItem(chave(slug), JSON.stringify({ tema, noAr: assinatura(noAr) }));
    } catch {
      /* sem armazenamento: vive só na prévia */
    }
  },
  ler(slug: string, noAr: PageTheme): PageTheme | null {
    try {
      const g = JSON.parse(localStorage.getItem(chave(slug)) ?? 'null') as { tema?: PageTheme; noAr?: string } | null;
      return g?.tema && g.noAr === assinatura(noAr) ? g.tema : null;
    } catch {
      return null;
    }
  },
  esquecer(slug: string) {
    try {
      localStorage.removeItem(chave(slug));
    } catch {
      /* idem */
    }
  },
};
