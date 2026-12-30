import { Link } from 'react-router-dom';
import { NOME_PLANO, reais } from '../../data/plans';
import type { BillingResponse, PaidPlan } from '../../types/admin';
import { Festa } from './Festa';

/** Por onde começar com o que acabou de ser liberado. Os mesmos passos vão no e-mail (billing.py). */
const PASSOS: Record<PaidPlan, [string, string, string][]> = {
  PRO: [
    ['Deixe com a sua cara', 'Fotos de fundo e de capa, fundos animados e botões especiais.', '/painel'],
    ['Mostre mais produtos', 'Agora cabem 50, com pedido direto no WhatsApp.', '/painel'],
    ['Descubra de onde vem cada visita', 'Um ano de números, e não só 7 dias.', '/painel/metricas'],
  ],
  NEGOCIOS: [
    ['Use seu próprio domínio', 'Sua página no endereço da sua marca.', '/painel/conta'],
    ['Coloque a vitrine inteira', 'Produtos e contatos sem limite.', '/painel'],
    ['Descubra de onde vem cada visita', 'E receba um resumo da semana por e-mail.', '/painel/metricas'],
  ],
};

interface Props {
  nome?: string;
  sub: NonNullable<BillingResponse['subscription']>;
  onVerPlano: () => void;
}

export function Obrigado({ nome, sub, onVerPlano }: Props) {
  return (
    <Festa titulo={nome ? `Obrigado, ${nome}!` : 'Obrigado!'}>
      <p className="festa__lead">
        <strong>Pagamento confirmado.</strong> O plano {NOME_PLANO[sub.plan]} é seu e já está valendo. Mandamos o recibo para o
        seu e-mail.
      </p>
      <dl className="festa__resumo">
        <div><dt>Plano</dt><dd>{NOME_PLANO[sub.plan]} {sub.cycle === 'ANUAL' ? 'anual' : 'mensal'}</dd></div>
        <div><dt>Valor</dt><dd>R$ {reais(sub.amountCents)}</dd></div>
        {sub.periodEnd && !sub.confirming ? (
          <div><dt>{sub.renews ? 'Renova em' : 'Vale até'}</dt><dd>{new Date(sub.periodEnd).toLocaleDateString('pt-BR')}</dd></div>
        ) : null}
      </dl>
      <ul className="festa__passos" aria-label="Por onde começar">
        {PASSOS[sub.plan].map(([titulo, texto, para]) => (
          <li key={titulo}><Link to={para}><strong>{titulo}</strong><span>{texto}</span></Link></li>
        ))}
      </ul>
      <div className="festa__acoes">
        <Link to="/painel" className="adm-btn">Abrir minha página</Link>
        <button type="button" className="adm-btn festa__depois" onClick={onVerPlano}>Ver meu plano</button>
      </div>
    </Festa>
  );
}
