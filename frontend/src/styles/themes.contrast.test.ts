import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { contrastRatio, hexToRgb } from '../utils/contrast';

/*
 * Auditoria AA do Tema Vivo — 7 presets × 4 fases do dia.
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

const PRESETS = ['vitrine', 'lousa', 'bala', 'mata', 'noite', 'areia', 'ipe'] as const;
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

describe('Tema Vivo — contraste AA em cada preset e fase do dia', () => {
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

/*
 * A régua acima só cobre `.theme-*`. Isso já deixou passar uma regressão: quem
 * renderiza fora de qualquer `.theme-*` cai no `:root`, e a legenda do
 * PhoneMockup (`.mkt-phone__caption`) fez exatamente isso — herdou
 * `--color-text-muted` do `:root` a 62% (3,93:1, reprova AA) porque o
 * `<figcaption>` é irmão do quadro do celular, não descendente de um preset.
 * Este caso mede o `:root` isoladamente, sobre o `--color-bg` real que ele
 * declara, para que uma futura regressão do mesmo tipo
 * (por exemplo, alguém "otimizando" o `:root` de volta para 62% por parecer
 * valor morto) quebre o teste em vez de escapar para produção.
 */
test('`:root` (fora de qualquer .theme-*) — --color-text-muted passa AA', () => {
  const fundo = resolver(RAIZ['--color-bg'], '#ffffff');
  const muted = resolver(RAIZ['--color-text-muted'], fundo);

  expect(contrastRatio(muted, fundo), '--color-text-muted no :root').toBeGreaterThanOrEqual(4.5);
});
