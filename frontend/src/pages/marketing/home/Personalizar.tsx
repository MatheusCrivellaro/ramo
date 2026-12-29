import { useMemo, useRef, useState } from 'react';
import { Fone, Fone3D } from '../../../components/marketing/Fone';
import { aplicarPaleta, LETRAS, PALETAS } from '../../../data/themeCatalog';
import { useCena } from '../../../hooks/useCena';
import { usePerto } from '../../../hooks/usePerto';
import { usePonteiro } from '../../../hooks/usePonteiro';
import type { FontPair, PageCover } from '../../../types/page';
import { Frase } from './Frase';
import { aberta, loja } from './loja';

const DOCES = aberta(loja('confeitaria'), '18h');
const CORES = ['rosa', 'hortela', 'ceu', 'lavanda', 'cafe', 'papel'].map((id) => PALETAS.find((p) => p.id === id)!);
const TIPOS: FontPair[] = ['amigavel', 'elegante', 'manuscrito', 'impacto'];
const TOPOS: { nome: string; capa: PageCover }[] = [
  { nome: 'Curva', capa: { type: 'cor', forma: 'curva' } },
  { nome: 'Onda', capa: { type: 'degrade', forma: 'onda', cores: ['#000000', '#ffffff'] } },
  { nome: 'Confete', capa: { type: 'estampa', estilo: 'confete', cores: ['#000000', '#ffffff'] } },
];

/** Experimente antes de criar conta: os botões mudam a página de verdade. */
export function Personalizar() {
  const secao = useRef<HTMLElement>(null);
  useCena(secao, 'passa');
  usePonteiro(secao);
  const perto = usePerto(secao); // são cinco letras diferentes: não disputam a rede com a abertura
  const [cor, setCor] = useState(0);
  const [letra, setLetra] = useState(0);
  const [topo, setTopo] = useState(0);

  const data = useMemo(() => {
    const base = { ...DOCES.theme, background: undefined, fontPair: perto ? TIPOS[letra] : 'popular', cover: TOPOS[topo].capa };
    return { ...DOCES, theme: { ...base, ...aplicarPaleta(base, CORES[cor]) } };
  }, [cor, letra, topo, perto]);

  return (
    <section ref={secao} className="mk-secao lp-visual" style={{ '--tom': CORES[cor].principal, '--claro': CORES[cor].fundo } as React.CSSProperties}>
      <div className="mk-largura">
        <div className="lp-visual__texto">
          <Frase>Com a cara do seu negócio, não com a nossa</Frase>
          <p>Troque cores, letras, topo, fundo e botões. Experimente aqui:</p>
          <fieldset>
            <legend>Cores</legend>
            <div className="lp-cores">
              {CORES.map((p, i) => (
                <button key={p.id} type="button" aria-label={p.nome} aria-pressed={i === cor} onClick={() => setCor(i)}>
                  <i style={{ background: `linear-gradient(135deg, ${p.principal} 50%, ${p.segunda} 50%)` }} />
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Letra do nome</legend>
            <div className="lp-opcoes">
              {TIPOS.map((t, i) => (
                <button key={t} type="button" aria-pressed={i === letra} onClick={() => setLetra(i)}>
                  <span className={perto ? `font-${t}` : undefined}>{LETRAS.find((l) => l.value === t)?.label}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Topo</legend>
            <div className="lp-opcoes">
              {TOPOS.map((t, i) => (
                <button key={t.nome} type="button" aria-pressed={i === topo} onClick={() => setTopo(i)}>
                  {t.nome}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        <Fone3D>
          <Fone data={data} />
        </Fone3D>
      </div>
    </section>
  );
}
