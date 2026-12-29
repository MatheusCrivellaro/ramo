import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import * as api from '../../api/adminClient';
import { useAuth } from '../../auth/AuthContext';
import { SUPPORT_EMAIL } from '../../config';
import { NOME_PLANO, reais, TABELA } from '../../data/plans';
import { ApiError } from '../../types/admin';
import type { BillingResponse } from '../../types/admin';
import { Festa } from './Festa';
import './DesistirPage.css';

type Assinatura = NonNullable<BillingResponse['subscription']>;
type Fim = { tipo: 'ficou' | 'devolvido' | 'parou'; antes: Assinatura };

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
/** O prazo acaba à meia-noite seguinte, no horário de Brasília. */
const ultimoDia = (iso: string) => new Date(Date.parse(iso) - 1).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const mensagem = (e: unknown) => (e instanceof ApiError ? e.message : 'Algo falhou. Confira sua internet e tente de novo.');

/**
 * Desistir ou cancelar. Ficar é a escolha em destaque, mas sair continua à vista e com um clique só: a lei garante
 * os 7 dias sem obstáculo nem explicação. Não esconder, não pedir motivo e não acrescentar etapas aqui.
 */
export function DesistirPage() {
  const { refreshUser } = useAuth();
  const [sub, setSub] = useState<Assinatura | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [fim, setFim] = useState<Fim | null>(null);

  const carregar = useCallback(() => {
    setErro(null);
    api.getBilling().then((b) => setSub(b.subscription), (e) => setErro(mensagem(e)));
  }, []);
  useEffect(carregar, [carregar]);

  async function fazer(tipo: Fim['tipo'], antes: Assinatura) {
    setBusy(true);
    setErro(null);
    try {
      const b = await (tipo === 'ficou' ? api.acceptGift() : api.cancelBilling(tipo === 'devolvido'));
      setSub(b.subscription);
      setFim({ tipo, antes });
      void refreshUser();
    } catch (e) {
      setErro(mensagem(e));
    } finally {
      setBusy(false);
    }
  }

  if (fim) return <Final fim={fim} agora={sub ?? null} />;
  if (sub === undefined) {
    return erro ? (
      <div className="adm-empty">
        <p>{erro}</p>
        <button type="button" className="adm-btn adm-btn--secondary" onClick={carregar}>Tentar de novo</button>
      </div>
    ) : <p className="adm-help">Carregando seu plano…</p>;
  }
  if (!sub || (!sub.refundable && !sub.renews)) return <Navigate to="/painel/plano" replace />;

  const plano = NOME_PLANO[sub.plan];
  const coluna = sub.plan === 'PRO' ? 2 : 3;
  const perde = TABELA.filter((l) => l[1] !== l[coluna]).slice(0, 6);
  return (
    <div className="adm-panel desistir">
      <h1 className="adm-screen-title">{sub.gift ? 'Antes de ir, que tal um mês grátis?' : `Quer mesmo sair do ${plano}?`}</h1>

      {sub.gift ? (
        <section className="desistir__oferta" aria-label="Mês grátis">
          <p className="desistir__selo" aria-hidden="true"><b>+1</b> mês grátis</p>
          <div>
            <h2>Fique no {plano} e {sub.gift.refundCents > 0 ? 'este mês é' : 'ganhe um mês a mais,'} por nossa conta</h2>
            <p>
              {sub.gift.refundCents > 0
                ? `Devolvemos os R$ ${reais(sub.gift.refundCents)} desta mensalidade e o plano continua. A próxima cobrança é só em ${data(sub.gift.until)}, e você pode cancelar antes.`
                : `Seu plano passa a valer até ${data(sub.gift.until)}, sem pagar nada a mais. O prazo para desistir continua o mesmo.`}
            </p>
            <button type="button" className="adm-btn desistir__ficar" disabled={busy} onClick={() => fazer('ficou', sub)}>
              {busy ? 'Um momento…' : 'Ficar e ganhar 1 mês grátis'}
            </button>
            <p className="desistir__regra">Vale uma vez por pessoa.</p>
          </div>
        </section>
      ) : null}

      <section className="adm-card">
        <h2 className="adm-section-title">O que muda no Grátis</h2>
        <table className="desistir__tabela">
          <thead>
            <tr><th scope="col"><span className="sr-only">Recurso</span></th><th scope="col">{plano}</th><th scope="col">Grátis</th></tr>
          </thead>
          <tbody>
            {perde.map((l) => (
              <tr key={l[0]}><th scope="row">{l[0]}</th><td><Valor v={l[coluna]} /></td><td><Valor v={l[1]} /></td></tr>
            ))}
          </tbody>
        </table>
        <p className="adm-help">
          Nada da sua página é apagado. Algo não funcionou como você esperava? Escreva para{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </p>
      </section>

      <section className="desistir__sair" aria-label="Sair do plano">
        {sub.gift ? null : <Link to="/painel/plano" className="adm-btn adm-btn--primary desistir__continuar">Continuar com o {plano}</Link>}
        <p>
          {sub.refundable
            ? `Se preferir sair, devolvemos o valor inteiro pelo Mercado Pago e o plano termina agora. Você tem ${sub.refundUntil ? `até o fim do dia ${ultimoDia(sub.refundUntil)}` : '7 dias'} e não precisa explicar o motivo.`
            : `Se preferir sair, a renovação para e o plano continua até ${sub.periodEnd ? data(sub.periodEnd) : 'o fim do período já pago'}.`}
        </p>
        {erro ? <p className="adm-error-text" role="alert">{erro}</p> : null}
        <div className="plano__botoes">
          <button type="button" className="adm-btn adm-btn--secondary" disabled={busy} onClick={() => fazer(sub.refundable ? 'devolvido' : 'parou', sub)}>
            {sub.refundable ? `Desistir e receber R$ ${reais(sub.amountCents)} de volta` : 'Cancelar a renovação'}
          </button>
          {sub.refundable && sub.renews ? (
            <button type="button" className="adm-btn adm-btn--secondary" disabled={busy} onClick={() => fazer('parou', sub)}>
              Só parar a renovação
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function Valor({ v }: { v: string | boolean }) {
  return <>{v === true ? 'Sim' : v === false ? 'Não' : v}</>;
}

function Final({ fim: { tipo, antes }, agora }: { fim: Fim; agora: Assinatura | null }) {
  const plano = NOME_PLANO[antes.plan];
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => h1.current?.focus(), []);
  if (tipo === 'ficou') {
    const ate = agora?.periodEnd ?? antes.gift?.until;
    return (
      <Festa titulo="Que bom que você ficou!">
        <p className="festa__lead">
          {antes.gift?.refundCents
            ? `Este mês é por nossa conta: pedimos ao Mercado Pago a devolução de R$ ${reais(antes.gift.refundCents)}.`
            : 'Somamos um mês ao seu plano, sem nenhum custo.'}{' '}
          Os detalhes foram para o seu e-mail.
        </p>
        <dl className="festa__resumo">
          <div><dt>Plano</dt><dd>{plano} {antes.cycle === 'ANUAL' ? 'anual' : 'mensal'}</dd></div>
          {ate ? <div><dt>{antes.renews ? 'Próxima cobrança' : 'Vale até'}</dt><dd>{data(ate)}</dd></div> : null}
        </dl>
        <div className="festa__acoes">
          <Link to="/painel" className="adm-btn">Abrir minha página</Link>
          <Link to="/painel/plano" className="adm-btn festa__depois">Ver meu plano</Link>
        </div>
      </Festa>
    );
  }
  return (
    <div className="adm-panel desistir">
      <section className="adm-card desistir__fim">
        <h1 ref={h1} tabIndex={-1} className="adm-screen-title">{tipo === 'devolvido' ? 'Desistência confirmada' : 'Renovação cancelada'}</h1>
        <p>
          {tipo === 'devolvido'
            ? `Pedimos ao Mercado Pago a devolução de R$ ${reais(antes.amountCents)}. O prazo para aparecer depende do meio de pagamento.`
            : `Não haverá novas cobranças. O ${plano} continua até ${antes.periodEnd ? data(antes.periodEnd) : 'o fim do período já pago'}.`}
        </p>
        <p>Nada da sua página foi apagado, e a confirmação foi para o seu e-mail. Obrigado por experimentar o {plano}. Quando quiser voltar, ele está aqui.</p>
        <div className="plano__botoes">
          <Link to="/painel" className="adm-btn adm-btn--primary">Abrir minha página</Link>
          <Link to="/painel/plano" className="adm-btn adm-btn--secondary">Ver os planos</Link>
        </div>
      </section>
    </div>
  );
}
