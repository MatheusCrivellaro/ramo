import { reais } from '../../data/plans';
import './Planos.css';

/** Preço de cartaz de oferta: real grande, centavos no alto e o prazo embaixo. */
export function PrecoCartaz({ centavos, prazo }: { centavos: number; prazo: string }) {
  const [inteiro, resto] = reais(centavos).split(',');
  return (
    <p className="cartaz__preco" key={`${centavos}`}>
      <span className="cartaz__moeda">R$</span>
      <strong>{inteiro}</strong>
      <span className="cartaz__resto">
        {resto ? (
          <b>
            <span className="sr-only">,</span>
            {resto}
          </b>
        ) : null}
        <span>{prazo}</span>
      </span>
    </p>
  );
}
