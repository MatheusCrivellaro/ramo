import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { publicPageUrl } from '../../api/adminClient';
import * as gestao from '../../api/gestaoClient';
import { Bloco, Dominio, Endereco } from '../../components/admin/Conta/Conta';
import { useAcao } from '../../components/admin/Conta/useAcao';
import { CederPlano } from '../../components/gestao/CederPlano';
import { Confirmar } from '../../components/gestao/Confirmar';
import { dia, dinheiro, hora, nomeDoPlano, numero, Situacao } from '../../components/gestao/Etiquetas';
import { useGrupos } from '../../components/gestao/Filtros';
import { Historico } from '../../components/gestao/Historico';
import { NumerosDoFiltro } from '../../components/gestao/NumerosDoFiltro';
import { NOME_PLANO, PAGAMENTO } from '../../data/plans';
import type { SubscriptionStatus } from '../../types/admin';
import type { Ficha } from '../../types/gestao';
import { ultimoDia } from '../../utils/date';
import { useFicha } from './ContaAbertaLayout';

const ASSINATURA: Record<SubscriptionStatus, string> = {
  PENDENTE: 'pagamento começado, ainda não concluído',
  ATIVA: 'em dia',
  ATRASADA: 'última cobrança não passou',
  CANCELADA: 'cancelada',
  REEMBOLSADA: 'devolvida',
  SUBSTITUIDA: 'trocada por outra',
};

/** Tudo sobre uma conta, e o que a equipe pode fazer com ela. */
export function FichaPage() {
  const { ficha } = useFicha();
  const { hash } = useLocation();
  const deUmaConta = useMemo(() => ({ account: ficha.id }), [ficha.id]);

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="adm-panel gestao-tela">
      <header className="gestao-ficha__topo">
        <div>
          <Link to="/admin/contas">Contas</Link>
          <h1 className="adm-screen-title">{ficha.displayName}</h1>
          <p className="adm-section-help">{ficha.email}</p>
          <div className="gestao__botoes">
            <Situacao status={ficha.status} />
            <span className="adm-badge">{nomeDoPlano(ficha)}</span>
            {ficha.admin ? <span className="adm-badge">Admin</span> : null}
          </div>
        </div>
        <div className="gestao__botoes">
          <Link to={`/admin/contas/${ficha.id}/pagina`} className="adm-btn adm-btn--primary">Editar a página</Link>
          {ficha.slug && ficha.status === 'NO_AR' ? (
            <a className="adm-btn adm-btn--secondary" href={publicPageUrl(ficha.slug)} target="_blank" rel="noopener">Abrir a página</a>
          ) : null}
        </div>
      </header>

      {ficha.blockedAt ? <p className="gestao-ficha__aviso"><strong>Bloqueada em {dia(ficha.blockedAt)}.</strong> {ficha.blockedReason} Vira definitivo 30 dias depois, ou quando a contestação é negada. Se a pessoa pedir o valor do período que não usou, devolva pelo Mercado Pago, menos com prova de golpe ou crime.</p> : null}
      {ficha.suspendedReason ? <p className="gestao-ficha__aviso"><strong>Página suspensa.</strong> {ficha.suspendedReason} A reativação é feita no servidor, com o comando de moderação.</p> : null}

      <section className="adm-card" aria-label="Resumo">
        <dl className="gestao-totais">
          <div><dt>Cadastro</dt><dd>{dia(ficha.createdAt)}</dd></div>
          <div><dt>Último acesso</dt><dd>{ficha.lastSeen ? dia(ficha.lastSeen) : 'Sem registro'}</dd></div>
          <div><dt>Itens na página</dt><dd>{numero(ficha.links)}</dd></div>
          <div><dt>Contatos guardados</dt><dd>{numero(ficha.contacts)}</dd></div>
        </dl>
      </section>

      <NumerosDoFiltro filtro={deUmaConta} semCadastros>
        {() => <Link to={`/admin/contas/${ficha.id}/numeros`} className="gestao-ficha__mais">Ver os links mais clicados e a origem das visitas</Link>}
      </NumerosDoFiltro>

      <Plano />
      <Dados />
      <EnderecoDaConta />
      <Dominio />
      <Grupos />
      <Acesso />
      <Bloco titulo="Histórico" ajuda="O que a equipe abriu ou mudou nesta conta nos últimos 12 meses.">
        <Historico key={JSON.stringify(ficha)} conta={ficha.id} />
      </Bloco>
    </div>
  );
}

function Plano() {
  const { ficha, setFicha, recarregar } = useFicha();
  const { grant, billing } = ficha;
  const sub = billing.subscription;
  const { hash } = useLocation();
  return (
    <section className="adm-card conta__bloco" id="plano">
      <h2 className="adm-section-title">Plano</h2>
      <p>Vale hoje: <strong>{nomeDoPlano(ficha)}</strong></p>
      {sub ? (
        <p>
          Assinatura do {NOME_PLANO[sub.plan]} {sub.cycle === 'ANUAL' ? 'anual' : 'mensal'}, {dinheiro(sub.amountCents)}: {ASSINATURA[sub.status]}
          {sub.periodEnd ? `, ${sub.renews ? 'renova em' : 'vale até'} ${dia(sub.periodEnd)}` : ''}.
        </p>
      ) : <p className="adm-help">Sem assinatura.</p>}
      {sub?.renews ? (
        <Confirmar rotulo="Parar a cobrança" pergunta="A assinatura deixa de renovar e o que já foi pago continua valendo. Nada é devolvido." acao="Parar a cobrança" perigo
          onConfirmar={async () => {
            setFicha(await gestao.pararCobranca(ficha.id));
            return 'Cobrança parada.';
          }} />
      ) : null}
      {grant ? (
        <>
          <p>
            {NOME_PLANO[grant.plan]} cedido por {grant.by} em {dia(grant.since)}, {grant.until ? `até ${ultimoDia(grant.until)}` : 'sem prazo'}.
            {grant.reason ? ` Motivo: ${grant.reason}.` : ''}
          </p>
          <Confirmar rotulo="Retirar o plano cedido" pergunta="A conta volta ao que ela paga, ou ao Grátis. Nada da página é apagado." acao="Retirar" perigo
            onConfirmar={async () => {
              setFicha(await gestao.retirarPlano(ficha.id));
              return 'Plano cedido retirado.';
            }} />
        </>
      ) : null}
      <details className="gestao-ficha__ceder" open={hash === '#plano'}>
        <summary>{grant ? 'Trocar o plano cedido' : 'Ceder plano'}</summary>
        <CederPlano alvo={{ accounts: [ficha.id] }} quantidade={1} onCedido={recarregar} />
      </details>
      {billing.payments.length ? (
        <>
          <h3 className="adm-subsection-title">Pagamentos</h3>
          <ul className="gestao-pagamentos">
            {billing.payments.map((p) => (
              <li key={p.id}>
                <span>{dia(p.date)}</span>
                <span>{NOME_PLANO[p.plan]} {p.cycle === 'ANUAL' ? 'anual' : 'mensal'}</span>
                <span>{dinheiro(p.amountCents)}</span>
                <span>{PAGAMENTO[p.status] ?? 'Aguardando'}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

function Dados() {
  const { ficha, setFicha } = useFicha();
  // Nulo é "não mexeu": se a ficha mudar por fora, o campo acompanha.
  const [novoNome, setNome] = useState<string | null>(null);
  const [novoEmail, setEmail] = useState<string | null>(null);
  const nome = novoNome ?? ficha.displayName;
  const email = novoEmail ?? ficha.email;
  const { busy, rodar, aviso } = useAcao();
  const trocouEmail = email.trim().toLowerCase() !== ficha.email;
  const mudou = trocouEmail || nome.trim() !== ficha.displayName;
  return (
    <Bloco titulo="Dados da conta">
      <form
        className="conta__campos"
        onSubmit={(e) => {
          e.preventDefault();
          void rodar(async () => {
            const nova = await gestao.salvarDados(ficha.id, {
              ...(nome.trim() !== ficha.displayName ? { displayName: nome.trim() } : {}),
              ...(trocouEmail ? { email: email.trim() } : {}),
            });
            setFicha(nova);
            setNome(null);
            setEmail(null);
            return trocouEmail ? 'Salvo. Avisamos os dois e-mails.' : 'Salvo.';
          });
        }}
      >
        <label>
          <span className="adm-label">Nome</span>
          <input className="adm-input" required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label>
          <span className="adm-label">E-mail</span>
          <input className="adm-input" type="email" required maxLength={254} value={email} disabled={ficha.admin} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {ficha.admin ? <p className="adm-help">O e-mail de um admin não muda por aqui.</p> : null}
        {trocouEmail ? <p className="adm-help">Confira bem: a pessoa sai de todos os aparelhos e passa a entrar com este e-mail.</p> : null}
        <button type="submit" className="adm-btn adm-btn--secondary" disabled={busy || !mudou}>Salvar dados</button>
      </form>
      {aviso}
    </Bloco>
  );
}

function EnderecoDaConta() {
  const { ficha, setFicha } = useFicha();
  return <Endereco atual={ficha.slug ?? ''} onTrocar={(slug) => setFicha({ ...ficha, slug })} />;
}

function Grupos() {
  const { ficha, setFicha } = useFicha();
  const { grupos } = useGrupos();
  const { busy, rodar, aviso } = useAcao();
  const fora = grupos.filter((g) => !ficha.groups.some((m) => m.id === g.id));
  const alvo = { accounts: [ficha.id] };
  const trocar = (groups: Ficha['groups']) => setFicha({ ...ficha, groups });
  return (
    <Bloco titulo="Grupos">
      {ficha.groups.length ? (
        <ul className="gestao-ficha__grupos">
          {ficha.groups.map((g) => (
            <li key={g.id}>
              <Link to={`/admin/contas?group=${g.id}`}>{g.name}</Link>
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" aria-label={`Tirar de ${g.name}`} disabled={busy}
                onClick={() => rodar(async () => {
                  await gestao.tirarDoGrupo(g.id, alvo);
                  trocar(ficha.groups.filter((m) => m.id !== g.id));
                })}>
                Tirar
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="adm-help">Não está em nenhum grupo.</p>}
      {fora.length ? (
        <label className="gestao-ficha__por">
          <span className="adm-label">Pôr em um grupo</span>
          <select className="adm-select" value="" disabled={busy}
            onChange={(e) => {
              const g = grupos.find((x) => x.id === e.target.value)!;
              void rodar(async () => {
                await gestao.porNoGrupo(g.id, alvo);
                trocar([...ficha.groups, { id: g.id, name: g.name }]);
              });
            }}>
            <option value="">Escolha</option>
            {fora.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      ) : grupos.length ? null : <Link to="/admin/grupos">Criar um grupo</Link>}
      {aviso}
    </Bloco>
  );
}

function Acesso() {
  const { ficha, setFicha } = useFicha();
  const navigate = useNavigate();
  const [motivo, setMotivo] = useState('');
  const [slug, setSlug] = useState('');
  const [porque, setPorque] = useState<gestao.MotivoDeExclusao | ''>('');
  return (
    <Bloco titulo="Acesso">
      <Confirmar rotulo="Enviar link de nova senha" pergunta={`O link vai para ${ficha.email}. Só a pessoa escolhe a senha.`} acao="Enviar"
        onConfirmar={async () => {
          await gestao.enviarLinkDeSenha(ficha.id);
          return `Link enviado para ${ficha.email}, em ${hora(new Date().toISOString())}.`;
        }} />
      <Confirmar rotulo="Enviar cópia dos dados" pergunta={`Um arquivo com tudo o que guardamos sobre a pessoa vai para ${ficha.email}. Você não vê o conteúdo.`} acao="Enviar"
        onConfirmar={async () => {
          await gestao.enviarCopiaDosDados(ficha.id);
          return `Cópia enviada para ${ficha.email}.`;
        }} />
      {ficha.admin ? (
        <p className="adm-help">Para bloquear ou excluir uma conta de admin, retire antes o acesso dela no servidor.</p>
      ) : (
        <>
          {ficha.blockedAt ? (
            <Confirmar rotulo="Desbloquear" pergunta="A pessoa volta a entrar e a página volta como estava. A cobrança não recomeça sozinha." acao="Desbloquear"
              onConfirmar={async () => {
                setFicha(await gestao.desbloquear(ficha.id));
                return 'Conta desbloqueada.';
              }} />
          ) : (
            <Confirmar rotulo="Bloquear a conta" acao="Bloquear" perigo
              pergunta="A pessoa sai na hora de todos os aparelhos, a página sai do ar e a cobrança mensal para. Compra feita há menos de 7 dias é devolvida, e o que ainda passar também."
              onConfirmar={async () => {
                const { renewalPending, ...nova } = await gestao.bloquear(ficha.id, motivo.trim());
                setFicha(nova);
                setMotivo('');
                return renewalPending ? 'Conta bloqueada. O Mercado Pago não respondeu; o Ramo continua tentando parar a cobrança e devolver o que for preciso.' : 'Conta bloqueada.';
              }}>
              <label>
                <span className="adm-label">Motivo, que vai por e-mail para a pessoa</span>
                <textarea className="adm-textarea" required autoFocus maxLength={500} rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              </label>
            </Confirmar>
          )}
          <Confirmar rotulo="Excluir a conta" acao="Excluir para sempre" perigo
            pergunta="Apaga a página, os links, as fotos e os contatos, e cancela a assinatura. Se a compra ainda está nos 7 dias, o valor é devolvido. Não tem volta."
            onConfirmar={async () => {
              await gestao.excluirConta(ficha.id, slug.trim(), porque as gestao.MotivoDeExclusao);
              navigate('/admin/contas', { replace: true });
            }}>
            <label>
              <span className="adm-label">Motivo, que vai por e-mail para a pessoa</span>
              <select className="adm-select" required value={porque} onChange={(e) => setPorque(e.target.value as gestao.MotivoDeExclusao)}>
                <option value="">Escolha</option>
                <option value="PEDIDO">A pessoa pediu</option>
                <option value="JUSTICA">Ordem da Justiça</option>
                <option value="BLOQUEIO">Bloqueio definitivo, depois de 30 dias</option>
              </select>
            </label>
            <label>
              <span className="adm-label">Digite {ficha.slug} para confirmar</span>
              <input className="adm-input" required autoCapitalize="none" autoComplete="off" spellCheck={false} value={slug} onChange={(e) => setSlug(e.target.value)} />
            </label>
          </Confirmar>
        </>
      )}
    </Bloco>
  );
}
