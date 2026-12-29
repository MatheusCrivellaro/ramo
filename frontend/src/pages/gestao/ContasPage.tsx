import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as gestao from '../../api/gestaoClient';
import { useAcao } from '../../components/admin/Conta/useAcao';
import { CederPlano, contas } from '../../components/gestao/CederPlano';
import { Confirmar } from '../../components/gestao/Confirmar';
import { dia, nomeDoPlano, numero, Situacao } from '../../components/gestao/Etiquetas';
import { Filtros, useFiltro, useGrupos } from '../../components/gestao/Filtros';
import { Falhou } from '../../components/gestao/Moldura';
import { conferindo, useCarregar } from '../../components/gestao/useCarregar';
import type { Alvo, Grupo } from '../../types/gestao';

/** Lista de contas, com busca, filtros e ações para várias de uma vez. */
export function ContasPage() {
  const { filtro, mudar } = useFiltro();
  const [q, setQ] = useSearchParams();
  const pagina = Math.max(1, Number(q.get('pagina')) || 1);
  const { grupos, setGrupos } = useGrupos();
  const { dados, erro, carregando, recarregar } = useCarregar(useCallback(() => gestao.getContas(filtro, pagina), [filtro, pagina]));
  const [escolhidas, setEscolhidas] = useState<ReadonlySet<string>>(new Set());
  const [todas, setTodas] = useState(false);

  // Outro filtro, outra lista: a escolha antiga poderia atingir quem não está mais à vista.
  const limpar = useCallback(() => {
    setEscolhidas(new Set());
    setTodas(false);
  }, []);
  useEffect(limpar, [filtro, limpar]);

  const lista = dados?.accounts ?? [];
  const total = dados?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / (dados?.pageSize ?? 50)));
  const tudoDaPagina = lista.length > 0 && lista.every((c) => escolhidas.has(c.id));
  const quantidade = todas ? total : escolhidas.size;
  const alvo: Alvo = todas ? { filter: filtro, expected: total } : { accounts: [...escolhidas] };

  function marcar(ids: string[], sim: boolean) {
    setTodas(false);
    setEscolhidas((antes) => {
      const novo = new Set(antes);
      for (const id of ids) {
        if (sim) novo.add(id);
        else novo.delete(id);
      }
      return novo;
    });
  }

  function irPara(n: number) {
    setQ((antes) => {
      const novo = new URLSearchParams(antes);
      novo.set('pagina', String(n));
      return novo;
    });
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="adm-panel gestao-tela">
      <div className="adm-page-header">
        <h1 className="adm-screen-title">Contas</h1>
        <span className="adm-help" role="status">{dados ? contas(total) : erro ? '' : 'Carregando…'}</span>
      </div>
      <Filtros filtro={filtro} mudar={mudar} grupos={grupos} />

      {quantidade > 0 ? (
        <Massa
          alvo={alvo}
          quantidade={quantidade}
          grupos={grupos}
          setGrupos={setGrupos}
          grupoInicial={q.get('paraGrupo') ?? ''}
          grupoAberto={grupos.find((g) => g.id === filtro.group)}
          onFeito={recarregar}
          onLimpar={limpar}
        >
          {tudoDaPagina && !todas && total > escolhidas.size ? (
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setTodas(true)}>
              Escolher todas as {contas(total)}
            </button>
          ) : null}
        </Massa>
      ) : null}

      {erro ? <Falhou erro={erro} onTentar={recarregar} /> : !dados ? null : total === 0 ? (
        <p className="adm-empty">Nenhuma conta com este filtro.</p>
      ) : (
        <div className="adm-card gestao-lista" aria-busy={carregando}>
          <table>
            <thead>
              <tr>
                <th scope="col">
                  <input type="checkbox" aria-label="Escolher todas desta tela" checked={todas || tudoDaPagina}
                    onChange={(e) => marcar(lista.map((c) => c.id), e.target.checked)} />
                </th>
                <th scope="col">Conta</th>
                <th scope="col">Plano</th>
                <th scope="col">Situação</th>
                <th scope="col" className="gestao-lista__numero">Visitas em 30 dias</th>
                <th scope="col">Cadastro</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id}>
                  <td>
                    <input type="checkbox" aria-label={`Escolher ${c.displayName}`} checked={todas || escolhidas.has(c.id)}
                      onChange={(e) => marcar(todas ? lista.map((l) => l.id).filter((id) => id !== c.id) : [c.id], todas || e.target.checked)} />
                  </td>
                  <td>
                    <Link to={`/admin/contas/${c.id}`}>{c.displayName}</Link>
                    {c.admin ? <span className="adm-badge">Admin</span> : null}
                    <span className="adm-help">{c.email}</span>
                    <span className="adm-help">/{c.slug}</span>
                  </td>
                  <td>{nomeDoPlano(c)}</td>
                  <td><Situacao status={c.status} /></td>
                  <td className="gestao-lista__numero">{numero(c.views30d)}</td>
                  <td>{dia(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {paginas > 1 ? (
        <nav className="gestao__botoes" aria-label="Páginas da lista">
          <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" disabled={pagina <= 1} onClick={() => irPara(pagina - 1)}>Anteriores</button>
          <span className="adm-help">{pagina} de {paginas}</span>
          <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" disabled={pagina >= paginas} onClick={() => irPara(pagina + 1)}>Próximas</button>
        </nav>
      ) : null}
    </div>
  );
}

interface MassaProps {
  alvo: Alvo;
  quantidade: number;
  grupos: Grupo[];
  setGrupos: (g: Grupo[]) => void;
  grupoInicial: string;
  /** O grupo do filtro atual: dele dá para tirar gente. */
  grupoAberto?: Grupo;
  onFeito: () => void;
  onLimpar: () => void;
  children?: React.ReactNode;
}

function Massa({ alvo, quantidade, grupos, setGrupos, grupoInicial, grupoAberto, onFeito, onLimpar, children }: MassaProps) {
  const [acao, setAcao] = useState<'grupo' | 'plano' | null>(grupoInicial ? 'grupo' : null);
  const [grupo, setGrupo] = useState(grupoInicial);
  const [novo, setNovo] = useState('');
  const { busy, rodar, aviso } = useAcao();
  const criando = grupo === '' || !grupos.some((g) => g.id === grupo);

  const agrupar = () =>
    rodar(async () => {
      const destino = criando ? await gestao.criarGrupo(novo.trim()) : grupos.find((g) => g.id === grupo)!;
      // Com o grupo já criado, uma falha adiante não pode criar outro na segunda tentativa.
      setGrupo(destino.id);
      if (criando) setGrupos([...grupos, destino]);
      const { added } = await conferindo(gestao.porNoGrupo(destino.id, alvo), onFeito);
      setGrupos(await gestao.getGrupos());
      onFeito();
      return added ? `${contas(added)} em ${destino.name}.` : `Já estavam em ${destino.name}.`;
    });

  return (
    <section className="adm-card gestao-massa" aria-label="Ações para as contas escolhidas">
      <div className="gestao__botoes">
        <strong role="status">{contas(quantidade)} {quantidade === 1 ? 'escolhida' : 'escolhidas'}</strong>
        {children}
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={onLimpar}>Desmarcar</button>
      </div>
      <div className="gestao__botoes">
        <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" aria-expanded={acao === 'grupo'} onClick={() => setAcao(acao === 'grupo' ? null : 'grupo')}>Pôr em um grupo</button>
        <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" aria-expanded={acao === 'plano'} onClick={() => setAcao(acao === 'plano' ? null : 'plano')}>Ceder plano</button>
      </div>
      {grupoAberto ? (
        <Confirmar rotulo={`Tirar de ${grupoAberto.name}`} pergunta={`${contas(quantidade)} ${quantidade === 1 ? 'sai' : 'saem'} do grupo. As contas continuam como estão.`} acao="Tirar do grupo"
          onConfirmar={async () => {
            await conferindo(gestao.tirarDoGrupo(grupoAberto.id, alvo), onFeito);
            onLimpar();
            onFeito();
          }} />
      ) : null}
      {acao === 'grupo' ? (
        <form className="gestao-massa__grupo" onSubmit={(e) => { e.preventDefault(); void agrupar(); }}>
          <label>
            <span className="adm-label">Grupo</span>
            <select className="adm-select" value={criando ? '' : grupo} onChange={(e) => setGrupo(e.target.value)}>
              <option value="">Criar um grupo novo</option>
              {grupos.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          {criando ? (
            <label>
              <span className="adm-label">Nome do grupo novo</span>
              <input className="adm-input" required maxLength={60} value={novo} onChange={(e) => setNovo(e.target.value)} />
            </label>
          ) : null}
          <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>Pôr no grupo</button>
        </form>
      ) : null}
      {acao === 'plano' ? <CederPlano alvo={alvo} quantidade={quantidade} onCedido={onFeito} /> : null}
      {aviso}
    </section>
  );
}
