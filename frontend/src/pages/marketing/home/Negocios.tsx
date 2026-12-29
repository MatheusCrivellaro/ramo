import { useCallback, useRef } from 'react';
import type { FocusEvent } from 'react';
import { Link } from 'react-router-dom';
import { EXEMPLOS } from '../../../data/exemplos';
import { trecho, useCena } from '../../../hooks/useCena';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';
import { Frase } from './Frase';

const N = EXEMPLOS.length;

/** Exemplos por tipo de negócio. Os cartões giram em profundidade com a rolagem; cada um abre a página inteira. */
export function Negocios() {
  const reduzido = usePrefersReducedMotion();
  const secao = useRef<HTMLElement>(null);
  const roda = useRef<HTMLUListElement>(null);

  const desenhar = useCallback((p: number, el: HTMLElement) => {
    // Cada cartão para um instante no centro antes de dar a vez ao próximo.
    const t = p * (N - 1);
    const vez = Math.floor(t) + trecho(t % 1, 0.2, 0.8);
    el.style.setProperty('--tom', EXEMPLOS[Math.round(vez)].theme.accentColor ?? '#2340e0');
    const cartoes = roda.current?.children ?? [];
    for (let i = 0; i < cartoes.length; i++) {
      // Distância até o centro, dando a volta: sempre há cartão dos dois lados.
      const d = ((((i - vez + N / 2) % N) + N) % N) - N / 2;
      const s = (cartoes[i] as HTMLElement).style;
      s.setProperty('--d', d.toFixed(3));
      s.zIndex = String(10 - Math.round(Math.abs(d) * 2));
    }
  }, []);
  useCena(secao, 'presa', desenhar);

  /** Quem anda pelo teclado leva a rolagem até o cartão em foco. */
  function centralizar(e: FocusEvent, i: number) {
    const el = secao.current;
    if (reduzido || !el || !e.target.matches(':focus-visible')) return;
    const topo = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: topo + (i / (N - 1)) * (el.offsetHeight - window.innerHeight) });
  }

  return (
    <section ref={secao} className={reduzido ? 'mk-secao' : 'lp-roda'}>
      <div className={reduzido ? 'mk-largura' : 'lp-roda__presa'}>
        <div className="lp-titulo">
          <Frase>Funciona para o que você faz</Frase>
          <p>Abra um exemplo e navegue como se fosse o cliente. Os negócios são inventados; as páginas funcionam.</p>
        </div>
        <ul ref={roda} className={reduzido ? 'lp-negocios' : 'lp-negocios lp-negocios--roda'}>
          {EXEMPLOS.map((e, i) => (
            <li key={e.slug}>
              <Link to={`/${e.slug}`} onFocus={(ev) => centralizar(ev, i)}>
                <img src={e.foto} alt="" loading="lazy" width="900" height="1125" />
                <span>
                  <strong>{e.rotulo}</strong>
                  {e.displayName}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
