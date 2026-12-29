import type { ReactNode } from 'react';
import type { PageTheme } from '../../../../types/page';
import { themeClassName, themeStyle } from '../../../../utils/theme';
import './Amostra.css';

const FUNDOS_EM_CAMADA = /^bg-(imagem|animado|degrade-custom|estilo-(aurora|respira))$/;

/**
 * Um pedaço da página dentro do painel: as mesmas classes e cores do renderer,
 * sem o `.ramo-page` (que ocupa a tela) nem os fundos em camada fixa.
 */
export function Amostra({ theme, tipo, children }: { theme: PageTheme; tipo: string; children: ReactNode }) {
  const classes = themeClassName(theme)
    .split(' ')
    .filter((c) => !c.startsWith('ramo-page') && !FUNDOS_EM_CAMADA.test(c))
    .join(' ');
  return (
    <span className={`amostra amostra--${tipo} ${classes}`} style={themeStyle(theme)}>
      {children}
    </span>
  );
}
