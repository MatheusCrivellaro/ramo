import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Fone, Fone3D } from '../../../components/marketing/Fone';
import { QR_PIX } from '../../../components/marketing/qrs';
import { useCena } from '../../../hooks/useCena';
import { usePonteiro } from '../../../hooks/usePonteiro';
import { aberta, loja } from './loja';

const CAFE = aberta(loja('cafe'));

/** O que é, para quem é e o botão. Ao lado, a dona, a página dela e o pedido que chegou. */
export function Abertura() {
  const secao = useRef<HTMLElement>(null);
  useCena(secao, 'sai');
  usePonteiro(secao);
  return (
    <section ref={secao} className="lp-abertura mk-largura">
      <div className="lp-abertura__texto">
        <h1>Seu negócio inteiro em um link só</h1>
        <p>
          O Ramo cria a página que você coloca na bio do Instagram. Nela o cliente vê seus produtos, pede no WhatsApp,
          paga por Pix e sabe se você está aberto.
        </p>
        <div className="lp-abertura__acoes">
          <Link className="mk-btn mk-btn--azul mk-btn--g" to="/criar">
            Criar minha página grátis
          </Link>
          <Link className="mk-btn mk-btn--claro mk-btn--g" to="/cafejardim">
            Ver uma página pronta
          </Link>
        </div>
        <p className="lp-abertura__nota">Sem cartão e sem precisar saber fazer site.</p>
      </div>
      <div className="lp-abertura__cena">
        <div className="lp-abertura__foto">
          <img src="/fotos/dona.webp" srcSet="/fotos/dona-800.webp 800w, /fotos/dona.webp 1400w" sizes="(max-width: 860px) 533px, 853px" alt="Dona de uma loja, de avental, em frente às prateleiras" width="1400" height="1050" fetchPriority="high" />
        </div>
        <Fone3D>
          <Fone data={CAFE} />
        </Fone3D>
        <div className="lp-qr" aria-hidden="true">
          <svg viewBox={`0 0 ${QR_PIX.lado} ${QR_PIX.lado}`}>
            <path d={QR_PIX.d} />
          </svg>
          <strong>Pague com Pix</strong>
        </div>
        <div className="lp-pedido" aria-hidden="true">
          <img src="/fotos/bolo.webp" alt="" />
          <div>
            <small>Pedido no WhatsApp</small>
            <strong>1 Bolo de nozes</strong>
            <span>R$ 14,00</span>
          </div>
        </div>
      </div>
    </section>
  );
}
