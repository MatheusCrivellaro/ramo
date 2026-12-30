import { Link } from 'react-router-dom';
import { Fecho } from '../../components/marketing/Fecho';
import { Fone } from '../../components/marketing/Fone';
import { EXEMPLOS } from '../../data/exemplos';
import { aberta } from './home/loja';
import './ExamplesPage.css';

/** Seis negócios fictícios, com a foto do ofício e a página de verdade por cima. */
export function ExamplesPage() {
  return (
    <>
      <div className="mk-largura mk-abre">
        <h1>Veja como fica no seu tipo de negócio</h1>
        <p className="mk-lead">Os negócios são inventados; as páginas funcionam. Abra uma, ou comece com o visual dela.</p>
      </div>
      <ul className="mk-largura mostra">
        {EXEMPLOS.map((e) => (
          <li key={e.slug}>
            <div className="mostra__cena">
              <img src={e.foto} alt="" loading="lazy" width="900" height="1125" />
              <Fone data={aberta(e)} />
            </div>
            <h2>{e.rotulo}</h2>
            <p>{e.bio}</p>
            <div className="mostra__acoes">
              <Link className="mk-btn mk-btn--p mk-btn--azul" to={`/criar?ramo=${e.ramo}`} aria-label={`Usar este visual, de ${e.rotulo}`}>
                Usar este visual
              </Link>
              <Link className="mk-btn mk-btn--p mk-btn--claro" to={`/${e.slug}`} aria-label={`Abrir a página ${e.displayName}`}>
                Abrir a página
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <Fecho />
    </>
  );
}
