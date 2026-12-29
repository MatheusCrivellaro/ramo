import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { QR_PAGINA } from '../../../components/marketing/qrs';
import { useEntrada } from '../../../hooks/useEntrada';

const LINKS = [
  ['Pedir pelo WhatsApp', true],
  ['Cardápio de hoje', false],
  ['Reservar uma mesa', true],
] as const;
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

/** Cada cartão mostra o recurso acontecendo; o texto só dá o nome. */
function Cartao({ tipo, titulo, texto, children }: { tipo: string; titulo: string; texto: string; children: ReactNode }) {
  const li = useRef<HTMLLIElement>(null);
  useEntrada(li);
  return (
    <li ref={li} className={`cuida cuida--${tipo}`}>
      <div className="cuida__cena">{children}</div>
      <div className="cuida__texto">
        <h3>{titulo}</h3>
        <p>{texto}</p>
      </div>
    </li>
  );
}

function Verificacao() {
  return (
    <ul className="cuida-links" aria-hidden="true">
      {LINKS.map(([nome, ok]) => (
        <li key={nome} className={ok ? '' : 'is-quebrado'}>
          {nome}
          <span>{ok ? 'Funcionando' : 'Parou de abrir'}</span>
        </li>
      ))}
    </ul>
  );
}

function Ferias() {
  const [ligado, setLigado] = useState(true);
  return (
    <div className="cuida-ferias">
      <button type="button" role="switch" aria-checked={ligado} onClick={() => setLigado((v) => !v)}>
        Modo férias
        <span aria-hidden="true" />
      </button>
      <div aria-live="polite">
        <strong>Café Jardim</strong>
        {ligado ? <p className="is-pausa">Fomos ver o mar. Voltamos dia 12.</p> : <p>Aberto · fecha às 19h</p>}
      </div>
    </div>
  );
}

function Cartaz() {
  return (
    <div className="cuida-cartaz" aria-hidden="true">
      <div>
        <strong>Café Jardim</strong>
        <svg viewBox={`0 0 ${QR_PAGINA.lado} ${QR_PAGINA.lado}`}>
          <path d={QR_PAGINA.d} />
        </svg>
        <span>Aponte a câmera</span>
      </div>
    </div>
  );
}

const SABADO = 5;

/** A semana passa sozinha: a promoção entra na sexta e continua até domingo. */
function Promocao() {
  const el = useRef<HTMLDivElement>(null);
  const [hoje, setHoje] = useState(SABADO);
  const [andando, setAndando] = useState(false);
  useEntrada(el, {
    margem: 25,
    aoMudar: (entrou) => {
      setAndando(entrou);
      if (!entrou) setHoje(0);
    },
  });
  useEffect(() => {
    if (!andando || hoje >= SABADO) return;
    const espera = setTimeout(() => setHoje(hoje + 1), hoje === 0 ? 700 : 340);
    return () => clearTimeout(espera);
  }, [andando, hoje]);
  const noAr = hoje >= 4;
  return (
    <div ref={el} className="cuida-promo" aria-hidden="true">
      <p className={noAr ? 'is-no-ar' : ''}>
        Leve 2, pague 1 <span>{noAr ? 'No ar' : 'Agendada'}</span>
      </p>
      <ol>
        {DIAS.map((d, i) => (
          <li key={d} className={`${i >= 4 ? 'is-marcado' : ''}${i === hoje ? ' is-hoje' : ''}`}>
            {d}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Cuidados() {
  return (
    <>
      <h2 className="cuidados__titulo">E deixe o resto por conta do Ramo</h2>
      <ul className="cuidados">
        <Cartao tipo="links" titulo="Aviso de link quebrado" texto="O Ramo testa seus links ao longo do dia e avisa quando um para de abrir.">
          <Verificacao />
        </Cartao>
        <Cartao tipo="ferias" titulo="Modo férias" texto="Um toque e a página avisa quando você volta.">
          <Ferias />
        </Cartao>
        <Cartao tipo="cartaz" titulo="Cartaz com QR Code" texto="Pronto para imprimir e pôr no balcão.">
          <Cartaz />
        </Cartao>
        <Cartao tipo="promo" titulo="Promoção com data" texto="Escolha os dias. Ela entra no ar e sai sozinha. No Pro.">
          <Promocao />
        </Cartao>
      </ul>
    </>
  );
}
