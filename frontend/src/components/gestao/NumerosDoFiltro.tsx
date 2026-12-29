import { useCallback, useMemo, useState } from 'react';
import * as gestao from '../../api/gestaoClient';
import type { Filtro, Numeros } from '../../types/gestao';
import { diasSeguidos, ultimosDias } from '../../utils/date';
import { DailyBarChart } from '../admin/Chart/DailyBarChart';
import { ChipGroup } from '../admin/ChipGroup/ChipGroup';
import { numero } from './Etiquetas';
import { Falhou } from './Moldura';
import { useCarregar } from './useCarregar';

const PERIODOS = [7, 30, 90, 365];
const SERIES = [['views', 'Visitas'], ['clicks', 'Cliques'], ['signups', 'Cadastros']] as const;
type Serie = (typeof SERIES)[number][0];

interface Props {
  filtro: Filtro & { account?: string };
  /** De uma conta só, cadastro por dia não diz nada. */
  semCadastros?: boolean;
  children?: (n: Numeros, dias: number) => React.ReactNode;
}

/** Período, gráfico por dia e totais das contas do filtro. */
export function NumerosDoFiltro({ filtro, semCadastros, children }: Props) {
  const [dias, setDias] = useState(30);
  const [serie, setSerie] = useState<Serie>('views');
  const { from, to } = useMemo(() => ultimosDias(dias), [dias]);
  const { dados, erro, recarregar } = useCarregar(useCallback(() => gestao.getNumeros(filtro, from, to), [filtro, from, to]));
  const series = SERIES.filter(([id]) => !(semCadastros && id === 'signups'));

  if (erro) return <Falhou erro={erro} onTentar={recarregar} />;
  if (!dados) return <p className="adm-help">Carregando…</p>;
  const nome = SERIES.find(([id]) => id === serie)![1];
  return (
    <>
      <section className="adm-card">
        <div className="gestao-grafico__topo">
          <div className="gestao-grafico__series" role="group" aria-label="O que ver no gráfico">
            {series.map(([id, rotulo]) => (
              <button key={id} type="button" aria-pressed={serie === id} onClick={() => setSerie(id)}>
                <span>{rotulo}</span>
                <strong>{numero(dados[id].reduce((soma, p) => soma + p.count, 0))}</strong>
              </button>
            ))}
          </div>
          <ChipGroup ariaLabel="Período" options={PERIODOS.map((d) => ({ value: String(d), label: d === 365 ? '1 ano' : `${d} dias` }))}
            selected={String(dias)} onSelect={(v) => setDias(Number(v))} />
        </div>
        <DailyBarChart data={diasSeguidos(dados[serie], dados.from, dados.to)} ariaLabel={`${nome} por dia nos últimos ${dias} dias`} />
      </section>
      {children?.(dados, dias)}
    </>
  );
}
