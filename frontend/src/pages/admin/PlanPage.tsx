import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as api from '../../api/adminClient';
import { useAuth } from '../../auth/AuthContext';
import { CicloToggle } from '../../components/marketing/CicloToggle';
import { PrecoCartaz } from '../../components/marketing/PrecoCartaz';
import { condicoes, NOME_PLANO, PAGAMENTO, PLANOS, PRECO_CENTAVOS, reais } from '../../data/plans';
import { ultimoDia } from '../../utils/date';
import { ApiError } from '../../types/admin';
import type { BillingResponse, Cycle, PaidPlan } from '../../types/admin';
import { Obrigado } from './Obrigado';
import './PlanPage.css';

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
const mensagem = (e: unknown) => (e instanceof ApiError ? e.message : 'Algo falhou. Confira sua internet e tente de novo.');

/** Plano: o que a pessoa tem, assinar, trocar, cancelar e o histórico. */
export function PlanPage() {
  const [q, setQ] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const [billing, setBilling] = useState<BillingResponse | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const cicloDaUrl = q.get('ciclo');
  const [cicloEscolhido, setCiclo] = useState<Cycle | null>(cicloDaUrl === 'MENSAL' || cicloDaUrl === 'ANUAL' ? cicloDaUrl : null);
  // Mensal é o padrão; quem já tem o anual vê primeiro o que tem.
  const temAnual = billing !== null && billing.plan !== 'GRATIS' && billing.subscription?.cycle === 'ANUAL';
  const ciclo: Cycle = cicloEscolhido ?? (temAnual ? 'ANUAL' : 'MENSAL');
  const pedido = q.get('assinar');
  const escolhido: PaidPlan | null = pedido === 'PRO' || pedido === 'NEGOCIOS' ? pedido : null;
  const retorno = q.get('retorno');
  const [verPlano, setVerPlano] = useState(false);

  const carregar = useCallback(() => {
    setErro(null);
    api.getBilling().then(setBilling, (e) => setErro(mensagem(e)));
  }, []);
  useEffect(carregar, [carregar]);

  const espera = useRetornoDoPagamento(retorno, setBilling, () => {
    void refreshUser();
    setQ({}, { replace: true });
  });

  function escolher(plano: PaidPlan | null) {
    setQ(plano ? { assinar: plano, ciclo } : {}, { replace: true });
  }

  if (erro && !billing) {
    return (
      <div className="adm-empty">
        <p>{erro}</p>
        <button type="button" className="adm-btn adm-btn--secondary" onClick={carregar}>Tentar de novo</button>
      </div>
    );
  }
  if (!billing) return <p className="adm-help">Carregando seu plano…</p>;

  const sub = billing.subscription;
  const ultimo = billing.payments[0];
  const recusado = billing.plan === 'GRATIS' && (!sub || sub.status === 'PENDENTE') && ultimo?.status === 'rejected' ? ultimo : null;
  if (espera === 'aprovado' && sub && !verPlano) return <Obrigado nome={user?.displayName} sub={sub} onVerPlano={() => setVerPlano(true)} />;

  return (
    <div className="adm-panel plano">
      <h1 className="adm-screen-title">Plano</h1>

      {espera && !(recusado && espera === 'demorando') ? <Espera estado={espera} onVoltar={() => setQ({}, { replace: true })} /> : null}

      <section className="adm-card plano__atual">
        <h2 className="adm-section-title">Você está no {NOME_PLANO[billing.plan]}</h2>
        {recusado ? (
          <Recusado
            mensal={recusado.cycle === 'MENSAL'}
            onPix={() => {
              setCiclo('ANUAL');
              setQ({ assinar: recusado.plan, ciclo: 'ANUAL' }, { replace: true });
            }}
          />
        ) : (
          <Situacao sub={sub} plan={billing.plan} cedido={!!billing.grant} />
        )}
        {billing.grant ? (
          <p className="adm-section-help">
            O Ramo cedeu o plano {NOME_PLANO[billing.grant.plan]} a você, sem custo
            {billing.grant.until ? `, até ${ultimoDia(billing.grant.until)}` : ''}.
            {sub?.renews ? ' Sua assinatura continua sendo cobrada; se não quiser as duas coisas, cancele abaixo.' : ''}
          </p>
        ) : null}
        {/* Anual não renova: depois dos 7 dias não há o que cancelar. */}
        {sub && (sub.refundable || sub.renews) ? (
          <Link to="/painel/plano/desistir" className="adm-btn adm-btn--ghost adm-btn--sm plano__cancelar">
            {sub.refundable ? 'Desistir da compra' : 'Cancelar assinatura'}
          </Link>
        ) : null}
      </section>

      {escolhido ? (
        <Checkout
          key={escolhido}
          plano={escolhido}
          ciclo={ciclo}
          onCiclo={setCiclo}
          emailInicial={user?.email ?? ''}
          onVoltar={() => escolher(null)}
        />
      ) : (
        <section>
          <div className="plano__topo">
            <h2 className="adm-section-title">{billing.plan === 'GRATIS' ? 'Escolha um plano' : 'Trocar de plano'}</h2>
            <CicloToggle ciclo={ciclo} onChange={setCiclo} />
          </div>
          <div className="plano__opcoes">
            {PLANOS.filter((p) => p.id !== 'GRATIS').map((p) => {
              const id = p.id as PaidPlan;
              const atual = billing.plan === id && sub?.cycle === ciclo && sub.status === 'ATIVA';
              return (
                <article key={id} className={`cartaz cartaz--${id.toLowerCase()}`}>
                  <h3 className="adm-section-title">{NOME_PLANO[id]}</h3>
                  <PrecoCartaz centavos={PRECO_CENTAVOS[id][ciclo]} prazo={ciclo === 'ANUAL' ? 'por ano' : 'por mês'} />
                  <p className="cartaz__conta">
                    {condicoes(id, ciclo).map((frase) => <span key={frase}>{frase} </span>)}
                  </p>
                  <button type="button" className="adm-btn plano__assinar" disabled={atual} onClick={() => escolher(id)}>
                    {atual ? 'Seu plano atual' : `Assinar o ${NOME_PLANO[id]}`}
                  </button>
                  <ul>
                    {p.itens.map((i) => <li key={i}>{i}</li>)}
                  </ul>
                </article>
              );
            })}
          </div>
          {billing.plan !== 'GRATIS' ? (
            <p className="adm-help">Ao trocar de um plano anual para outro anual, o que sobrou vira dias a mais. No mensal, o mês já pago continua valendo e a assinatura antiga para de cobrar.</p>
          ) : null}
        </section>
      )}

      {billing.payments.length > 0 ? (
        <section className="adm-card">
          <h2 className="adm-section-title">Pagamentos</h2>
          <ul className="plano__pagamentos">
            {billing.payments.map((p) => (
              <li key={p.id}>
                <span>{data(p.date)}</span>
                <span>{NOME_PLANO[p.plan]} {p.cycle === 'ANUAL' ? 'anual' : 'mensal'}</span>
                <span>R$ {(p.amountCents / 100).toFixed(2).replace('.', ',')}</span>
                <span>{PAGAMENTO[p.status] ?? 'Aguardando'}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Situacao({ sub, plan, cedido }: { sub: BillingResponse['subscription']; plan: BillingResponse['plan']; cedido: boolean }) {
  if (cedido && !sub) return null;
  if (!sub || sub.status === 'REEMBOLSADA' || sub.status === 'SUBSTITUIDA') {
    return <p className="adm-section-help">{plan === 'GRATIS' ? 'Sua página fica no ar sem pagar nada.' : 'Plano liberado.'}</p>;
  }
  const fim = sub.periodEnd ? data(sub.periodEnd) : null;
  const texto = sub.confirming
    ? 'O Mercado Pago autorizou sua assinatura e está confirmando a primeira cobrança.'
    : sub.status === 'PENDENTE'
      ? 'Há um pagamento começado e ainda não concluído. Se já pagou, ele aparece aqui em instantes.'
      : sub.status === 'ATRASADA'
        ? 'A última cobrança não passou. O Mercado Pago tenta de novo; confira o cartão por lá para não perder o plano.'
        : sub.status === 'CANCELADA'
          ? plan === 'GRATIS' ? 'Sua assinatura foi cancelada.' : `Cancelado. Continua valendo até ${fim}.`
          : sub.renews ? `Renova em ${fim}.` : `Vale até ${fim} e não renova sozinho.`;
  return <p className="adm-section-help">{texto}</p>;
}

/** O Mercado Pago recusa sem dizer o motivo exato: explicamos o que dá para fazer. */
function Recusado({ mensal, onPix }: { mensal: boolean; onPix: () => void }) {
  return (
    <div role="status">
      <p className="adm-section-help">
        <strong>O último pagamento foi recusado e nada foi cobrado.</strong> Pode ser o cartão ou a análise de segurança do
        Mercado Pago. Espere um pouco antes de tentar de novo: várias tentativas seguidas também são recusadas.
      </p>
      {mensal ? (
        <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={onPix}>Pagar o plano anual por Pix</button>
      ) : null}
    </div>
  );
}

interface CheckoutProps {
  plano: PaidPlan;
  ciclo: Cycle;
  onCiclo: (c: Cycle) => void;
  emailInicial: string;
  onVoltar: () => void;
}

function Checkout({ plano, ciclo, onCiclo, emailInicial, onVoltar }: CheckoutProps) {
  const [email, setEmail] = useState(emailInicial);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function pagar(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErro(null);
    try {
      const { url } = await api.openCheckout(plano, ciclo, email.trim());
      window.location.assign(url);
    } catch (err) {
      setErro(mensagem(err));
      setBusy(false);
    }
  }

  return (
    <form className="adm-card adm-panel plano__checkout" onSubmit={pagar}>
      <div className="plano__topo">
        <h2 className="adm-section-title">Assinar o {NOME_PLANO[plano]}</h2>
        <CicloToggle ciclo={ciclo} onChange={onCiclo} />
      </div>
      <p className="plano__preco">
        R$ <strong>{reais(PRECO_CENTAVOS[plano][ciclo])}</strong> {ciclo === 'ANUAL' ? 'uma vez, por 12 meses' : 'todo mês'}
      </p>
      <div className="adm-field">
        <label className="adm-label" htmlFor="mp-email">E-mail da sua conta Mercado Pago</label>
        <input id="mp-email" className="adm-input" type="email" required autoComplete="email" value={email}
          aria-describedby="mp-email-dica" onChange={(e) => setEmail(e.target.value)} />
        <p className="adm-help" id="mp-email-dica">
          {ciclo === 'MENSAL'
            ? 'Precisa ser o mesmo e-mail com que você entra no Mercado Pago. Se for outro, o pagamento é recusado.'
            : 'Se não tiver conta lá, use o seu e-mail de sempre.'}
        </p>
      </div>
      <p className="adm-help">
        {ciclo === 'ANUAL' ? 'Não renova sozinho. ' : 'Renova todo mês, até você cancelar. '}
        Você tem 7 dias a partir do primeiro pagamento para desistir e receber tudo de volta. Ao continuar, você aceita os{' '}
        <a href="/termos" target="_blank" rel="noopener">termos de uso</a>.
      </p>
      {erro ? <p className="adm-error-text" role="alert">{erro}</p> : null}
      <div className="plano__botoes">
        <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>
          {busy ? 'Abrindo o Mercado Pago…' : 'Ir para o pagamento'}
        </button>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={onVoltar}>Voltar</button>
      </div>
    </form>
  );
}

type EstadoEspera = 'conferindo' | 'aprovado' | 'demorando';
const INTERVALO_MS = 3000;
const TENTATIVAS = 20;

/** De volta do Mercado Pago: pergunta à API até a assinatura valer, por cerca de um minuto. */
function useRetornoDoPagamento(id: string | null, onBilling: (b: BillingResponse) => void, onAprovado: () => void): EstadoEspera | null {
  const [estado, setEstado] = useState<EstadoEspera | null>(id ? 'conferindo' : null);
  const cb = useRef({ onBilling, onAprovado });
  cb.current = { onBilling, onAprovado };

  useEffect(() => {
    if (!id) {
      setEstado((e) => (e === 'aprovado' ? e : null));
      return;
    }
    setEstado('conferindo');
    let vivo = true;
    let timer: ReturnType<typeof setTimeout>;
    let n = 0;
    const conferir = async () => {
      const b = await api.syncBilling().catch(() => null);
      if (!vivo) return;
      if (b) cb.current.onBilling(b);
      if (b?.plan !== 'GRATIS' && b?.subscription?.id === id && b.subscription.status === 'ATIVA') {
        setEstado('aprovado');
        cb.current.onAprovado();
      } else if (++n >= TENTATIVAS) setEstado('demorando');
      else timer = setTimeout(conferir, INTERVALO_MS);
    };
    void conferir();
    return () => {
      vivo = false;
      clearTimeout(timer);
    };
  }, [id]);

  return estado;
}

function Espera({ estado, onVoltar }: { estado: EstadoEspera; onVoltar: () => void }) {
  return (
    <div className={`plano__espera plano__espera--${estado}`} role="status">
      {estado === 'aprovado' ? (
        <p><strong>Pagamento confirmado.</strong> Seu plano já está valendo.</p>
      ) : estado === 'conferindo' ? (
        <p><strong>Conferindo seu pagamento com o Mercado Pago.</strong> Costuma levar alguns segundos.</p>
      ) : (
        <>
          <p>
            <strong>Ainda não recebemos a confirmação.</strong> Se você pagou, o plano entra sozinho assim que o Mercado Pago
            avisar. Se o pagamento foi recusado, é só tentar de novo.
          </p>
          <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={onVoltar}>Entendi</button>
        </>
      )}
    </div>
  );
}
