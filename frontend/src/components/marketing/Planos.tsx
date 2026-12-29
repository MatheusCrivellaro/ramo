import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { condicoes, NOME_PLANO, PLANOS, PRECO_CENTAVOS, reais } from '../../data/plans';
import type { Cycle } from '../../types/admin';
import { CicloToggle } from './CicloToggle';
import './Precos.css';

/** Os três planos lado a lado, com o Pro em destaque. */
export function Planos() {
  const [ciclo, setCiclo] = useState<Cycle>('MENSAL');
  const { status } = useAuth();
  const dentro = status === 'signed-in';

  return (
    <>
      <CicloToggle ciclo={ciclo} onChange={setCiclo} />
      <div className="precos">
        {PLANOS.map(({ id, resumo, itens }) => {
          const cents = id === 'GRATIS' ? 0 : PRECO_CENTAVOS[id][ciclo];
          const destino =
            id === 'GRATIS'
              ? dentro
                ? '/painel'
                : '/criar'
              : dentro
                ? `/painel/plano?assinar=${id}&ciclo=${ciclo}`
                : `/criar?plano=${id}&ciclo=${ciclo}`;
          return (
            <article key={id} className={`preco${id === 'PRO' ? ' preco--pro' : ''}`}>
              <header>
                <h3>{NOME_PLANO[id]}</h3>
                <p>{resumo}</p>
              </header>
              <p className="preco__valor">
                <strong>R$ {reais(cents)}</strong> {id === 'GRATIS' ? 'para sempre' : ciclo === 'ANUAL' ? 'por ano' : 'por mês'}
              </p>
              <p className="preco__conta">
                {id === 'GRATIS'
                  ? 'Sem cartão de crédito.'
                  : condicoes(id, ciclo).map((frase) => <span key={frase}>{frase} </span>)}
              </p>
              <Link className={`mk-btn ${id === 'PRO' ? 'mk-btn--branco' : 'mk-btn--claro'}`} to={destino}>
                {id === 'GRATIS' ? 'Começar grátis' : `Assinar o ${NOME_PLANO[id]}`}
              </Link>
              <ul>
                {itens.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
      <p className="precos__nota">
        Pagamento pelo Mercado Pago. Desistiu em até 7 dias a partir do primeiro pagamento? Devolvemos tudo,
        direto pelo painel.
      </p>
    </>
  );
}
