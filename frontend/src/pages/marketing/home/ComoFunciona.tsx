import { useCallback, useEffect, useRef, useState } from 'react';
import { Fone, Fone3D } from '../../../components/marketing/Fone';
import { PageRenderer } from '../../../components/PageRenderer/PageRenderer';
import { limitar, trecho, useCena } from '../../../hooks/useCena';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';
import { aberta, loja } from './loja';

const CAFE = aberta(loja('cafe'));
const GRADE = ['cafe', 'mesa', 'bolo', 'grao', 'balcao', 'fatia', 'cupcake', 'torta', 'festa'];

function Perfil() {
  return (
    <div className="lp-perfil">
      <header>
        <img src="/fotos/cafe.webp" alt="" loading="lazy" />
        <div>
          <strong>cafejardim</strong>
          <span>Café e bolo do dia</span>
        </div>
      </header>
      <p className="lp-perfil__link">
        <svg viewBox="0 0 24 24">
          <path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l1-1" />
        </svg>
        ramo/cafejardim
        <i className="lp-toque" />
      </p>
      <div className="lp-perfil__fotos">
        {GRADE.map((f) => (
          <img key={f} src={`/fotos/${f}.webp`} alt="" loading="lazy" />
        ))}
      </div>
    </div>
  );
}

function Conversa() {
  return (
    <div className="lp-conversa">
      <header>
        <img src="/fotos/cafe.webp" alt="" loading="lazy" />
        <strong>Café Jardim</strong>
      </header>
      <div className="lp-conversa__miolo">
        <p className="is-cliente">
          Olá! Quero pedir: Bolo de nozes, R$ 14,00 <time>9:12</time>
        </p>
        <p>
          Oi! Já separo aqui. Vem buscar ou entregamos? <time>9:13</time>
        </p>
        <p className="is-cliente">
          Passo aí às 10h. Já paguei no Pix <time>9:14</time>
        </p>
      </div>
    </div>
  );
}

const ETAPAS = [
  { titulo: 'Ele vê o link no seu perfil', texto: 'Um endereço só, fácil de lembrar, na bio de qualquer rede.', tela: <Perfil /> },
  { titulo: 'Abre a sua página', texto: 'Tem produto com preço, horário, Pix e o caminho até você.', tela: <PageRenderer data={CAFE} demonstracao /> },
  { titulo: 'E o pedido chega pronto', texto: 'O WhatsApp abre com o produto e o valor já escritos.', tela: <Conversa /> },
];

/** O caminho do cliente, do perfil ao pedido: um celular que vira a cada etapa, no ritmo da rolagem. As mensagens chegam no tempo delas. */
export function ComoFunciona() {
  return usePrefersReducedMotion() ? <Parado /> : <Historia />;
}

function Titulo() {
  return (
    <>
      <h2>Do Instagram ao pedido em dois toques</h2>
      <p>É assim que o seu cliente usa a página:</p>
    </>
  );
}

/** Movimento reduzido: as três telas lado a lado. */
function Parado() {
  return (
    <section className="mk-secao lp-fundo">
      <div className="mk-largura">
        <div className="lp-titulo">
          <Titulo />
        </div>
        <ol className="lp-caminho">
          {ETAPAS.map((e) => (
            <li key={e.titulo}>
              <div className="lp-caminho__cena" aria-hidden="true">
                <Fone>{e.tela}</Fone>
              </div>
              <h3>{e.titulo}</h3>
              <p>{e.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Historia() {
  const secao = useRef<HTMLElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  /** Quanto a página rola dentro do celular até o botão "Pedir", em pixels da tela de 390. */
  const rola = useRef(0);
  const [etapa, setEtapa] = useState(0);

  useEffect(() => {
    const el = palco.current!;
    const medir = () => {
      el.style.setProperty('--escala', limitar((el.clientHeight - 48) / 812, 0.46, 0.86).toFixed(3));
      const tela = el.querySelector<HTMLElement>('.lp-tela--pagina')!;
      const botao = tela.querySelector<HTMLElement>('[aria-label^="Pedir no WhatsApp"]');
      if (!botao) return;
      let x = botao.offsetWidth / 2;
      let y = botao.offsetHeight / 2;
      for (let n: HTMLElement | null = botao; n && n !== tela; n = n.offsetParent as HTMLElement | null) {
        x += n.offsetLeft;
        y += n.offsetTop;
      }
      rola.current = limitar(y - 430, 0, Math.max(0, tela.scrollHeight - 790));
      tela.style.setProperty('--tx', `${x}px`);
      tela.style.setProperty('--ty', `${y}px`);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    void document.fonts?.ready.then(medir);
    return () => ro.disconnect();
  }, []);

  const desenhar = useCallback((p: number, el: HTMLElement) => {
    const volta1 = trecho(p, 0.18, 0.36);
    const volta2 = trecho(p, 0.6, 0.78);
    const giro = -20 + 398 * volta1 + 324 * volta2;
    const por = (nome: string, valor: string) => el.style.setProperty(nome, valor);
    por('--p', p.toFixed(4));
    por('--giro', `${giro.toFixed(2)}deg`);
    por('--inclina', `${(5 - 14 * (Math.sin(volta1 * Math.PI) + Math.sin(volta2 * Math.PI))).toFixed(2)}deg`);
    por('--rola', `${(-rola.current * trecho(p, 0.38, 0.5)).toFixed(1)}px`);
    por('--t1', trecho(p, 0.07, 0.17).toFixed(3));
    por('--t2', trecho(p, 0.51, 0.6).toFixed(3));
    por('--voo', trecho(p, 0.55, 0.66).toFixed(3));
    // A conversa toca sozinha quando a tela fica de frente.
    el.dataset.conversa = giro > 660 ? 'chegou' : 'espera';
    // A tela só troca quando o celular está de costas.
    setEtapa(giro > 540 ? 2 : giro > 180 ? 1 : 0);
  }, []);
  useCena(secao, 'presa', desenhar);

  return (
    <section ref={secao} className="lp-historia" data-etapa={etapa}>
      <div className="lp-historia__presa">
        <div className="lp-historia__fundo" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="mk-largura lp-historia__grade">
          <div className="lp-historia__texto">
            <Titulo />
            <ol>
              {ETAPAS.map((e, i) => (
                <li key={e.titulo} className={i === etapa ? 'is-atual' : ''}>
                  <h3>{e.titulo}</h3>
                  <p>{e.texto}</p>
                </li>
              ))}
            </ol>
          </div>
          <div ref={palco} className="lp-historia__palco">
            <Fone3D volta>
              <Fone>
                {ETAPAS.map((e, i) => (
                  <div key={e.titulo} className={`lp-tela${i === 1 ? ' lp-tela--pagina' : ''}${i === etapa ? ' is-atual' : ''}`}>
                    {e.tela}
                    {i === 1 && <i className="lp-toque" />}
                  </div>
                ))}
              </Fone>
              <div className="lp-voo">
                <img src="/fotos/bolo.webp" alt="" loading="lazy" />
                <span>
                  Bolo de nozes <strong>R$ 14,00</strong>
                </span>
              </div>
            </Fone3D>
          </div>
        </div>
      </div>
    </section>
  );
}
