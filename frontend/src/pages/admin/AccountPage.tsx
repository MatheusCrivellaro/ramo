import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePageData } from '../../admin/PageDataContext';
import * as api from '../../api/adminClient';
import { useAuth } from '../../auth/AuthContext';
import { baixar } from '../../components/admin/baixar';
import { Bloco, Dominio, Endereco, SoNoNegocios } from '../../components/admin/Conta/Conta';
import { useAcao } from '../../components/admin/Conta/useAcao';

/** Conta: endereço, domínio, avisos, senha, dados e exclusão. */
export function AccountPage() {
  const { user, refreshUser } = useAuth();
  const { page, setPage } = usePageData();
  return (
    <div className="adm-panel conta">
      <div>
        <h1 className="adm-screen-title">Conta</h1>
        <p className="adm-section-help">{user?.email}</p>
      </div>
      <Endereco
        atual={page?.slug ?? ''}
        onTrocar={(slug) => {
          setPage((p) => (p ? { ...p, slug } : p));
          void refreshUser();
        }}
      />
      <Dominio />
      <Semanal />
      <Senha />
      <Dados />
      <Excluir />
    </div>
  );
}

function Semanal() {
  const { user, refreshUser } = useAuth();
  const { busy, rodar, aviso } = useAcao();
  const doPlano = user?.plan === 'NEGOCIOS';
  return (
    <Bloco titulo="Resumo da semana" ajuda={`Toda segunda de manhã, suas visitas e cliques por e-mail.${doPlano ? '' : ' É do plano Negócios.'}`}>
      {doPlano ? <label className="adm-toggle">
        <input type="checkbox" checked={!!user?.weeklyReport} disabled={busy}
          onChange={(e) => {
            const weeklyReport = e.target.checked;
            void rodar(async () => {
              await api.updateMe({ weeklyReport });
              await refreshUser();
            });
          }} />
        <span>Receber por e-mail</span>
      </label> : <SoNoNegocios />}
      {aviso}
    </Bloco>
  );
}

function Senha() {
  const navigate = useNavigate();
  const { forget } = useAuth();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const { busy, rodar, aviso } = useAcao();
  return (
    <Bloco titulo="Senha" ajuda="Ao trocar, você sai de todos os aparelhos e entra de novo com a senha nova.">
      <form
        className="conta__campos"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void rodar(async () => {
            await api.changePassword(atual, nova);
            forget();
            navigate('/entrar', { replace: true, state: { notice: 'Senha trocada. Entre com a nova.' } });
          });
        }}
      >
        <label>
          <span className="adm-label">Senha atual</span>
          <input className="adm-input" type="password" autoComplete="current-password" required value={atual} onChange={(e) => setAtual(e.target.value)} />
        </label>
        <label>
          <span className="adm-label">Senha nova, com 8 caracteres ou mais</span>
          <input className="adm-input" type="password" autoComplete="new-password" required minLength={8} maxLength={100} value={nova} onChange={(e) => setNova(e.target.value)} />
        </label>
        <button type="submit" className="adm-btn adm-btn--secondary" disabled={busy}>Trocar senha</button>
      </form>
      {aviso}
    </Bloco>
  );
}

function Dados() {
  const { busy, rodar, aviso } = useAcao();
  return (
    <Bloco titulo="Seus dados" ajuda="Um arquivo com sua página, links, pagamentos e todos os contatos, inclusive os que estão escondidos pelo limite do plano.">
      <button type="button" className="adm-btn adm-btn--secondary" disabled={busy}
        onClick={() => rodar(async () => baixar(await api.exportAccount(), 'meus-dados-ramo.json'))}>
        Baixar meus dados
      </button>
      {aviso}
    </Bloco>
  );
}

function Excluir() {
  const navigate = useNavigate();
  const { forget } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [senha, setSenha] = useState('');
  const { busy, rodar, aviso } = useAcao();
  return (
    <Bloco titulo="Excluir a conta" ajuda="Apaga sua página, links, fotos e contatos, e cancela a assinatura. Se você ainda está nos 7 dias a partir do primeiro pagamento, devolvemos o valor inteiro. Não tem volta.">
      {aberto ? (
        <form
          className="conta__campos"
          onSubmit={(e) => {
            e.preventDefault();
            void rodar(async () => {
              await api.deleteAccount(senha);
              forget();
              navigate('/', { replace: true });
            });
          }}
        >
          <label>
            <span className="adm-label">Digite sua senha para confirmar</span>
            <input className="adm-input" type="password" autoComplete="current-password" required autoFocus value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
          <div className="conta__linha">
            <button type="submit" className="adm-btn adm-btn--danger" disabled={busy}>{busy ? 'Excluindo…' : 'Excluir para sempre'}</button>
            <button type="button" className="adm-btn adm-btn--secondary" onClick={() => setAberto(false)}>Manter a conta</button>
          </div>
        </form>
      ) : (
        <button type="button" className="adm-btn adm-btn--danger" onClick={() => setAberto(true)}>Excluir a conta</button>
      )}
      {aviso}
    </Bloco>
  );
}
