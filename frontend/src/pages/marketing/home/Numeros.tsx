import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { limitar } from '../../../hooks/useCena';
import { useEntrada } from '../../../hooks/useEntrada';
import { usePonteiro } from '../../../hooks/usePonteiro';
import { Cuidados } from './Cuidados';
import { Frase } from './Frase';
import './Numeros.css';

const ORIGENS = ['Instagram', 'Cartaz do balcão', 'Google'];
const TOTAL = 437;
const SEMANA = { frase: 'O movimento cresce perto do fim de semana. A maioria vem do Instagram.', origens: [62, 23, 15], clique: 'Pedir pelo WhatsApp' };
/** Uma semana inventada: visitas, de onde vieram (em %) e o que mais clicaram. */
const DIAS = [
  { dia: 'seg', nome: 'Segunda', visitas: 38, origens: [48, 21, 31], clique: 'Como chegar', frase: 'Segunda é calma. Bom dia para deixar uma promoção no ar.' },
  { dia: 'ter', nome: 'Terça', visitas: 46, origens: [55, 20, 25], clique: 'Cardápio de hoje', frase: 'Na terça, quem entra quer ver o cardápio.' },
  { dia: 'qua', nome: 'Quarta', visitas: 41, origens: [52, 24, 24], clique: 'Cardápio de hoje', frase: 'Quarta ficou perto da terça: o cardápio de novo.' },
  { dia: 'qui', nome: 'Quinta', visitas: 63, origens: [74, 14, 12], clique: 'Bolo de nozes', frase: 'O post do bolo na quinta trouxe gente do Instagram.' },
  { dia: 'sex', nome: 'Sexta', visitas: 92, origens: [68, 20, 12], clique: 'Pedir pelo WhatsApp', frase: 'Na sexta começam os pedidos do fim de semana.' },
  { dia: 'sáb', nome: 'Sábado', visitas: 100, origens: [51, 38, 11], clique: 'Pedir pelo WhatsApp', frase: 'Sábado foi o melhor dia, e o cartaz do balcão ajudou.' },
  { dia: 'dom', nome: 'Domingo', visitas: 57, origens: [66, 12, 22], clique: 'Reservar uma mesa', frase: 'Domingo é dia de reservar mesa.' },
];

/** O que os números contam: o painel se levanta ao aparecer, e cada dia tem a sua história. */
export function Numeros() {
  const painel = useRef<HTMLElement>(null);
  const conta = useRef<HTMLDivElement>(null);
  const total = useRef<HTMLElement>(null);
  const contagem = useRef(0);
  const [dia, setDia] = useState<number | null>(null);
  const visto = dia === null ? SEMANA : DIAS[dia];

  /** De zero ao total, freando no fim. */
  function contar(entrou: boolean) {
    const el = total.current;
    if (!el || dia !== null) return;
    if (!entrou) {
      el.textContent = '0';
      return;
    }
    const inicio = performance.now() + 450;
    const passo = (agora: number) => {
      const t = limitar((agora - inicio) / 1300);
      el.textContent = String(Math.round(TOTAL * (1 - (1 - t) ** 3)));
      if (t < 1) contagem.current = requestAnimationFrame(passo);
    };
    contagem.current = requestAnimationFrame(passo);
  }
  useEffect(() => () => cancelAnimationFrame(contagem.current), []);

  function escolher(i: number) {
    cancelAnimationFrame(contagem.current);
    setDia(i === dia ? null : i);
  }

  useEntrada(painel, { margem: 30, aoMudar: contar });
  useEntrada(conta, { margem: 30 });
  usePonteiro(painel);

  return (
    <section className="mk-secao num">
      <div className="mk-largura">
        <div className="lp-titulo">
          <Frase>Saiba o que está trazendo cliente</Frase>
          <p>Foi o post de quinta ou o cartaz do balcão? Toque num dia e veja.</p>
        </div>

        <figure ref={painel} className="num-painel">
          <div className="num-painel__folha">
            <div className="num-painel__visitas">
              <p>{dia === null ? 'Visitas na semana' : `Visitas: ${DIAS[dia].nome.toLowerCase()}`}</p>
              <strong ref={total}>{dia === null ? TOTAL : DIAS[dia].visitas}</strong>
              <div className="num-barras">
                {DIAS.map((d, i) => (
                  <button
                    key={d.dia}
                    type="button"
                    aria-label={`${d.nome}: ${d.visitas} visitas`}
                    aria-pressed={i === dia}
                    className={dia !== null && i !== dia ? 'is-apagada' : ''}
                    style={{ '--i': i } as CSSProperties}
                    onClick={() => escolher(i)}
                  >
                    <i style={{ height: `${d.visitas * 0.84}%` }} />
                    {d.dia}
                  </button>
                ))}
              </div>
            </div>
            <div ref={conta} className="num-painel__conta" aria-live="polite">
              <p key={visto.frase} className="num-frase">
                {visto.frase}
              </p>
              <h3>De onde vieram</h3>
              <ul>
                {ORIGENS.map((o, i) => (
                  <li key={o}>
                    <span>{o}</span>
                    <b>{visto.origens[i]}%</b>
                    <i>
                      <i style={{ '--v': visto.origens[i] / 100 } as CSSProperties} />
                    </i>
                  </li>
                ))}
              </ul>
              <h3>Mais clicado</h3>
              <p className="num-clique">{visto.clique}</p>
            </div>
          </div>
          <figcaption>Números de exemplo. As origens fazem parte do plano Pro.</figcaption>
        </figure>

        <Cuidados />

        <p className="num-mais">
          <Link className="mk-link" to="/recursos">
            Ver todos os recursos
          </Link>
        </p>
      </div>
    </section>
  );
}
