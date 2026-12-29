import { Fecho } from '../../components/marketing/Fecho';
import { Planos } from '../../components/marketing/Planos';
import { TABELA } from '../../data/plans';
import { Perguntas } from './Perguntas';

function Valor({ v }: { v: string | boolean }) {
  if (v === true) return <span className="mk-sim">Sim</span>;
  if (v === false) return <span className="mk-nao">Não</span>;
  return <>{v}</>;
}

/** Planos, tabela completa e dúvidas de pagamento. */
export function PricingPage() {
  return (
    <>
      <div className="mk-largura mk-abre">
        <h1>Comece grátis. Cresça com R$&nbsp;4,90 por mês</h1>
      </div>
      <div className="mk-largura">
        <h2 className="sr-only">Planos</h2>
        <Planos />
      </div>

      <section className="mk-secao mk-largura">
        <h2>Tudo, lado a lado</h2>
        <div className="mk-tabela" role="region" aria-label="Comparação dos planos" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Recurso</th>
                <th scope="col">Grátis</th>
                <th scope="col">Pro</th>
                <th scope="col">Negócios</th>
              </tr>
            </thead>
            <tbody>
              {TABELA.map(([nome, ...valores]) => (
                <tr key={nome}>
                  <th scope="row">{nome}</th>
                  {valores.map((v, i) => (
                    <td key={i}>
                      <Valor v={v} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mk-secao mk-largura mk-duvidas">
        <h2>Sobre pagamento</h2>
        <Perguntas ids={['formas', 'cancelar', 'volta', 'pix', 'dominio']} />
      </section>
      <Fecho />
    </>
  );
}
