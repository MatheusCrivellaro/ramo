import { useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { QR_PIX } from '../../../components/marketing/qrs';
import { useEntrada } from '../../../hooks/useEntrada';
import { Frase } from './Frase';

const RESPOSTAS: { pergunta: string; titulo: string; texto: string; peca: ReactNode }[] = [
  {
    pergunta: 'Vocês estão abertos agora?',
    titulo: 'Horário que se atualiza sozinho',
    texto: 'Você cadastra a semana uma vez. A página avisa se está aberto e a que horas fecha.',
    peca: (
      <span className="lp-aberto">
        <i /> Aberto · fecha às 19h
      </span>
    ),
  },
  {
    pergunta: 'Quanto é a tortinha?',
    titulo: 'Produtos com foto e preço',
    texto: 'O cliente escolhe e o pedido vai para o seu WhatsApp.',
    peca: (
      <span className="lp-produto">
        <img src="/fotos/torta.webp" alt="" loading="lazy" />
        <span>
          Tortinha de frutas <b>R$ 22,00</b>
        </span>
        <em>Pedir</em>
      </span>
    ),
  },
  {
    pergunta: 'Qual é o Pix?',
    titulo: 'Pix com QR Code e valor',
    texto: 'O dinheiro cai direto na sua conta. O Ramo não cobra taxa sobre a venda.',
    peca: (
      <span className="lp-pix">
        <svg viewBox={`0 0 ${QR_PIX.lado} ${QR_PIX.lado}`}>
          <path d={QR_PIX.d} />
        </svg>
        <span>
          Pagar com Pix <b>R$ 14,00</b>
        </span>
      </span>
    ),
  },
  {
    pergunta: 'Onde vocês ficam?',
    titulo: 'Mapa e contato num toque',
    texto: 'O cliente abre a rota e salva seu número na agenda.',
    peca: (
      <span className="lp-mapa">
        <svg viewBox="0 0 24 24">
          <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
        Como chegar
      </span>
    ),
  },
];

/** As mensagens repetidas do dia, cada uma com a peça da página que responde. */
export function Respostas() {
  return (
    <section className="mk-secao mk-largura lp-respostas">
      <div className="lp-titulo">
        <Frase>Pare de responder a mesma coisa o dia todo</Frase>
        <p>As perguntas que mais chegam no seu WhatsApp já ficam respondidas na página.</p>
      </div>
      <ul>
        {RESPOSTAS.map((r, i) => (
          <Resposta key={r.pergunta} ordem={i} {...r} />
        ))}
      </ul>
    </section>
  );
}

/** A carta sai do monte no meio da tela e cai no lugar dela. */
function Resposta({ pergunta, titulo, texto, peca, ordem }: (typeof RESPOSTAS)[number] & { ordem: number }) {
  const li = useRef<HTMLLIElement>(null);
  useEntrada(li);
  return (
    <li ref={li} style={{ '--i': ordem } as CSSProperties}>
      <div className="lp-carta">
        <p className="lp-balao">{pergunta}</p>
        <div className="lp-peca" aria-hidden="true">
          {peca}
        </div>
      </div>
      <h3>{titulo}</h3>
      <p>{texto}</p>
    </li>
  );
}
