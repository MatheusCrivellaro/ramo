import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as gestao from '../../api/gestaoClient';
import { CAMPOS_DO_FILTRO } from '../../types/gestao';
import type { Filtro, Grupo } from '../../types/gestao';

const ESCOLHAS = [
  ['plan', 'Plano', [['GRATIS', 'Grátis'], ['PRO', 'Pro'], ['NEGOCIOS', 'Negócios']]],
  ['origin', 'Origem do plano', [['PAGO', 'Pago'], ['CEDIDO', 'Cedido']]],
  ['status', 'Situação', [['NO_AR', 'No ar'], ['FORA_DO_AR', 'Fora do ar'], ['SUSPENSA', 'Suspensa'], ['BLOQUEADA', 'Bloqueada']]],
  ['activity', 'Visitas em 30 dias', [['COM_VISITAS', 'Teve visitas'], ['SEM_VISITAS', 'Não teve']]],
] as const;

/** O filtro mora no endereço da tela: voltar, recarregar e passar da visão geral para as contas mantêm a escolha. */
export function useFiltro() {
  const [q, setQ] = useSearchParams();
  const texto = q.toString();
  const filtro = useMemo(() => {
    const params = new URLSearchParams(texto);
    const f: Filtro = {};
    for (const campo of CAMPOS_DO_FILTRO) {
      const valor = params.get(campo);
      if (valor) f[campo] = valor;
    }
    return f;
  }, [texto]);

  function mudar(patch: Filtro) {
    setQ(
      (antes) => {
        const novo = new URLSearchParams(antes);
        for (const [campo, valor] of Object.entries(patch)) {
          if (valor) novo.set(campo, valor);
          else novo.delete(campo);
        }
        novo.delete('pagina');
        return novo;
      },
      { replace: true },
    );
  }
  return { filtro, mudar, query: new URLSearchParams(filtro as Record<string, string>).toString() };
}

export function useGrupos() {
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  useEffect(() => {
    let vivo = true;
    gestao.getGrupos().then((g) => vivo && setGrupos(g), () => undefined);
    return () => {
      vivo = false;
    };
  }, []);
  return { grupos, setGrupos };
}

interface Props {
  filtro: Filtro;
  mudar: (patch: Filtro) => void;
  grupos: Grupo[];
}

export function Filtros({ filtro, mudar, grupos }: Props) {
  const ativos = Object.keys(filtro).filter((c) => c !== 'q').length;
  const [aberto, setAberto] = useState(ativos > 0);
  const [busca, setBusca] = useState(filtro.q ?? '');

  // A busca espera a pessoa parar de digitar; se o endereço mudar por fora (voltar, limpar), o campo acompanha.
  useEffect(() => setBusca(filtro.q ?? ''), [filtro.q]);
  useEffect(() => {
    if (busca.trim() === (filtro.q ?? '')) return;
    const t = window.setTimeout(() => mudar({ q: busca.trim() }), 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);

  return (
    <section className="gestao-filtros" aria-label="Filtros">
      <div className="gestao-filtros__linha">
        <input className="adm-input" type="search" aria-label="Buscar por nome, e-mail ou endereço" placeholder="Nome, e-mail ou endereço"
          maxLength={100} value={busca} onChange={(e) => setBusca(e.target.value)} />
        <button type="button" className="adm-btn adm-btn--secondary" aria-expanded={aberto} aria-controls="gestao-filtros"
          onClick={() => setAberto((v) => !v)}>
          Filtros{ativos ? ` (${ativos})` : ''}
        </button>
      </div>
      {aberto ? (
        <div className="gestao-filtros__campos" id="gestao-filtros">
          {ESCOLHAS.map(([campo, rotulo, opcoes]) => (
            <label key={campo}>
              <span className="adm-label">{rotulo}</span>
              <select className="adm-select" value={filtro[campo] ?? ''} onChange={(e) => mudar({ [campo]: e.target.value })}>
                <option value="">Todos</option>
                {opcoes.map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
              </select>
            </label>
          ))}
          <label>
            <span className="adm-label">Grupo</span>
            <select className="adm-select" value={filtro.group ?? ''} onChange={(e) => mudar({ group: e.target.value })}>
              <option value="">Todos</option>
              {grupos.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          <label>
            <span className="adm-label">Cadastro desde</span>
            <input className="adm-input" type="date" value={filtro.createdFrom ?? ''} onChange={(e) => mudar({ createdFrom: e.target.value })} />
          </label>
          <label>
            <span className="adm-label">Cadastro até</span>
            <input className="adm-input" type="date" value={filtro.createdTo ?? ''} onChange={(e) => mudar({ createdTo: e.target.value })} />
          </label>
          {ativos || filtro.q ? (
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => mudar(Object.fromEntries(CAMPOS_DO_FILTRO.map((c) => [c, ''])))}>
              Limpar filtros
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
