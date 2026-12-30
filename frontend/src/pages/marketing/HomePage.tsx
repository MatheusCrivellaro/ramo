import { useRef } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Planos } from '../../components/marketing/Planos';
import { useEntrada } from '../../hooks/useEntrada';
import { Abertura } from './home/Abertura';
import { ComoFunciona } from './home/ComoFunciona';
import { Frase } from './home/Frase';
import { Negocios } from './home/Negocios';
import { Numeros } from './home/Numeros';
import { Personalizar } from './home/Personalizar';
import { Respostas } from './home/Respostas';
import { Perguntas } from './Perguntas';
import './HomePage.css';

const PASSOS = [
  ['Crie sua conta', 'Diga o nome do negócio e o que você faz. A página já nasce com um visual que combina.'],
  ['Coloque o que é seu', 'Links, produtos com foto e preço, chave Pix e horário. Você vê tudo mudando na hora.'],
  ['Cole o link na bio', 'No Instagram, no TikTok, no cartão ou no balcão, com QR Code pronto para imprimir.'],
];

function Passo({ ordem, titulo, texto }: { ordem: number; titulo: string; texto: string }) {
  const li = useRef<HTMLLIElement>(null);
  useEntrada(li);
  return (
    <li ref={li} style={{ '--i': ordem } as CSSProperties}>
      <h3>{titulo}</h3>
      <p>{texto}</p>
    </li>
  );
}

/** A home explica o produto na primeira frase e mostra a página funcionando antes de pedir a conta. */
export function HomePage() {
  const passos = useRef<HTMLOListElement>(null);
  const fecho = useRef<HTMLElement>(null);
  const planos = useRef<HTMLDivElement>(null);
  useEntrada(planos, { margem: 25 });
  useEntrada(passos);
  useEntrada(fecho, { margem: 25 });
  return (
    <div className="lp">
      <Abertura />
      <ComoFunciona />
      <Respostas />
      <Personalizar />
      <Negocios />
      <Numeros />

      <section className="lp-passos">
        <div className="mk-largura">
          <Frase>Sua página pronta em três passos</Frase>
          <ol ref={passos}>
            {PASSOS.map(([titulo, texto], i) => (
              <Passo key={titulo} ordem={i} titulo={titulo} texto={texto} />
            ))}
          </ol>
          <Link className="mk-btn mk-btn--azul mk-btn--g" to="/criar">
            Criar minha página grátis
          </Link>
        </div>
      </section>

      <section className="mk-secao mk-largura" id="planos">
        <div className="lp-titulo">
          <Frase>Comece grátis. Pague só se quiser mais</Frase>
          <p>O plano grátis não tem prazo e não pede cartão.</p>
        </div>
        <div ref={planos} className="lp-planos">
          <Planos />
        </div>
      </section>

      <section className="mk-secao mk-largura mk-duvidas">
        <h2>Perguntas frequentes</h2>
        <div>
          <Perguntas ids={['ramo', 'o-que-e', 'custa', 'site', 'instagram', 'gratis', 'pix', 'cancelar']} />
          <Link className="mk-link" to="/ajuda">
            Ver todas as perguntas
          </Link>
        </div>
      </section>

      <section ref={fecho} className="lp-final">
        <div className="lp-final__foto">
          <img src="/fotos/balcao.webp" alt="" loading="lazy" width="1700" height="900" />
        </div>
        <div className="mk-largura">
          <h2>Seu próximo cliente já está no seu perfil</h2>
          <p>Dê a ele um lugar para pedir, pagar e chegar até você.</p>
          <Link className="mk-btn mk-btn--branco mk-btn--g" to="/criar">
            Criar minha página grátis
          </Link>
        </div>
      </section>
    </div>
  );
}
