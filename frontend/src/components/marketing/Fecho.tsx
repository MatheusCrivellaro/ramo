import { Link } from 'react-router-dom';

/** A faixa que fecha as páginas do site com o convite para criar a conta. */
export function Fecho() {
  return (
    <section className="mk-final">
      <h2>Tudo começa no grátis</h2>
      <Link className="mk-btn mk-btn--branco mk-btn--g" to="/criar">
        Criar minha página grátis
      </Link>
    </section>
  );
}
