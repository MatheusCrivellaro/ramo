import { useState } from 'react';
import { Link } from 'react-router-dom';
import * as gestao from '../../api/gestaoClient';
import { useAcao } from '../../components/admin/Conta/useAcao';
import { CederPlano, contas } from '../../components/gestao/CederPlano';
import { Confirmar } from '../../components/gestao/Confirmar';
import { Falhou } from '../../components/gestao/Moldura';
import { useCarregar } from '../../components/gestao/useCarregar';
import type { Grupo } from '../../types/gestao';

/** Grupos salvos: juntam contas para ver os números e agir de uma vez. */
export function GruposPage() {
  const { dados, erro, recarregar } = useCarregar(gestao.getGrupos);
  const [nome, setNome] = useState('');
  const { busy, rodar, aviso } = useAcao();
  if (erro) return <Falhou erro={erro} onTentar={recarregar} />;
  return (
    <div className="adm-panel gestao-tela">
      <div>
        <h1 className="adm-screen-title">Grupos</h1>
        <p className="adm-section-help">Junte contas para acompanhar os números delas e ceder plano a todas de uma vez. O nome do grupo sai na cópia dos dados da pessoa: não escreva opinião.</p>
      </div>
      <form
        className="adm-card gestao-novo"
        onSubmit={(e) => {
          e.preventDefault();
          void rodar(async () => {
            await gestao.criarGrupo(nome.trim());
            setNome('');
            await recarregar();
          });
        }}
      >
        <label>
          <span className="adm-label">Nome do grupo novo</span>
          <input className="adm-input" required maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>Criar grupo</button>
        {aviso}
      </form>
      {dados === null ? <p className="adm-help">Carregando…</p> : dados.length === 0 ? (
        <p className="adm-empty">Nenhum grupo ainda.</p>
      ) : dados.map((g) => <Cartao key={g.id} grupo={g} onMudou={recarregar} />)}
    </div>
  );
}

function Cartao({ grupo, onMudou }: { grupo: Grupo; onMudou: () => Promise<void> }) {
  const [nome, setNome] = useState(grupo.name);
  const [cedendo, setCedendo] = useState(false);
  const { busy, rodar, aviso } = useAcao();
  return (
    <section className="adm-card gestao-grupo" aria-label={grupo.name}>
      <form
        className="gestao-novo"
        onSubmit={(e) => {
          e.preventDefault();
          void rodar(async () => {
            await gestao.renomearGrupo(grupo.id, nome.trim());
            await onMudou();
            return 'Nome trocado.';
          });
        }}
      >
        <label>
          <span className="sr-only">Nome do grupo</span>
          <input className="adm-input gestao-grupo__nome" required maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        {nome.trim() !== grupo.name ? <button type="submit" className="adm-btn adm-btn--secondary" disabled={busy}>Salvar nome</button> : null}
        <span className="adm-help">{contas(grupo.members)}</span>
      </form>
      <div className="gestao__botoes">
        {grupo.members ? (
          <>
            <Link className="adm-btn adm-btn--secondary adm-btn--sm" to={`/admin/contas?group=${grupo.id}`}>Ver contas</Link>
            <Link className="adm-btn adm-btn--secondary adm-btn--sm" to={`/admin?group=${grupo.id}`}>Ver números</Link>
          </>
        ) : null}
        <Link className="adm-btn adm-btn--secondary adm-btn--sm" to={`/admin/contas?paraGrupo=${grupo.id}`}>Pôr pessoas</Link>
        {grupo.members ? (
          <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" aria-expanded={cedendo} onClick={() => setCedendo((v) => !v)}>Ceder plano</button>
        ) : null}
      </div>
      {cedendo ? <CederPlano alvo={{ filter: { group: grupo.id }, expected: grupo.members }} quantidade={grupo.members} onCedido={onMudou} /> : null}
      <Confirmar rotulo="Excluir grupo" pergunta="As contas continuam como estão; só o grupo some." acao="Excluir o grupo" perigo
        onConfirmar={async () => {
          await gestao.excluirGrupo(grupo.id);
          await onMudou();
        }} />
      {aviso}
    </section>
  );
}
