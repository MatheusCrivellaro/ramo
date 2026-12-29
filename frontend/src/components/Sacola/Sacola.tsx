import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { LinkItem } from '../../types/page';
import { formatBRL } from '../../utils/money';
import { buildWaMeUrl } from '../../utils/waMe';
import { mensagemDoPedido } from './mensagem';
import { useSacola } from './SacolaContext';
import './Sacola.css';

/** "Pedir" que vira contador depois do primeiro toque. */
export function Quantidade({ link, curto = false }: { link: LinkItem; curto?: boolean }) {
  const sacola = useSacola();
  const grupo = useRef<HTMLSpanElement>(null);
  const pediu = useRef(false);
  const n = sacola?.quantidade(link.id) ?? 0;
  // O botão Pedir deu lugar ao contador: o foco vai junto, em vez de se perder.
  useEffect(() => {
    if (pediu.current && n > 0) grupo.current?.querySelector<HTMLElement>('button:last-child')?.focus({ preventScroll: true });
    pediu.current = false;
  }, [n]);
  if (!sacola || link.priceCents == null) return null;

  if (n === 0) {
    return (
      <button
        type="button"
        className={`pedir${curto ? ' pedir--curto' : ''}`}
        aria-label={`Pedir: ${link.title}`}
        onClick={() => {
          pediu.current = true;
          sacola.mudar(link.id, 1);
        }}
      >
        {curto ? <Sinal mais /> : 'Pedir'}
      </button>
    );
  }
  return (
    <span ref={grupo} className={`contador${curto ? ' contador--curto' : ''}`} role="group" aria-label={`Quantidade de ${link.title}`}>
      <button type="button" aria-label={`Tirar um: ${link.title}`} onClick={() => sacola.mudar(link.id, n - 1)}>
        <Sinal />
      </button>
      <b>{n}</b>
      <button type="button" aria-label={`Mais um: ${link.title}`} onClick={() => sacola.mudar(link.id, n + 1)}>
        <Sinal mais />
      </button>
    </span>
  );
}

function Sinal({ mais = false }: { mais?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d={mais ? 'M8 3v10M3 8h10' : 'M3 8h10'} />
    </svg>
  );
}

/** Barra que acompanha a página enquanto houver algo escolhido. Um toque envia, outro confere. */
export function BarraDoPedido({ phone, aviso, onEnviar }: { phone?: string; aviso?: string; onEnviar: (link: LinkItem) => void }) {
  const sacola = useSacola();
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const lista = useRef<HTMLDivElement>(null);
  const resumo = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (aberta) lista.current?.focus({ preventScroll: true });
  }, [aberta]);
  if (!sacola || !phone) return null;

  const { itens, total, obs, setObs } = sacola;
  const n = itens.reduce((s, i) => s + i.qtd, 0);
  const url = buildWaMeUrl(phone, mensagemDoPedido(itens, total, obs));

  // Sempre na página: leitor de tela só anuncia mudança numa região que já existia.
  const anuncio = <p className="sr-only" role="status">{n ? `${n === 1 ? '1 item' : `${n} itens`} no pedido, total ${formatBRL(total)}` : ''}</p>;
  if (n === 0) return anuncio;

  function fecharComEsc(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !aberta) return;
    setAberta(false);
    resumo.current?.focus();
  }

  return (
    <>
    {anuncio}
    <section className="sacola" aria-label="Seu pedido" onKeyDown={fecharComEsc}>
      {aberta ? (
        <div className="sacola__lista" id={id} ref={lista} tabIndex={-1} role="group" aria-label="Itens do pedido">
          <ul>
            {itens.map(({ link, qtd }) => (
              <li key={link.id}>
                <span>
                  {link.title}
                  <small>{formatBRL(qtd * (link.priceCents ?? 0))}</small>
                </span>
                <Quantidade link={link} />
              </li>
            ))}
          </ul>
          <label>
            Observação
            <textarea rows={2} maxLength={300} value={obs} placeholder="Sem açúcar, retirar às 15h" onChange={(e) => setObs(e.target.value)} />
          </label>
          <p>Entrega e pagamento você combina no WhatsApp.</p>
        </div>
      ) : null}
      {aviso ? <p className="sacola__aviso">{aviso}</p> : null}
      <div className="sacola__barra">
        <button type="button" ref={resumo} className="sacola__resumo" aria-expanded={aberta} aria-controls={aberta ? id : undefined} onClick={() => setAberta((v) => !v)}>
          <b>{formatBRL(total)}</b>
          <span>
            {n === 1 ? '1 item' : `${n} itens`} · {aberta ? 'fechar' : 'ver pedido'}
          </span>
        </button>
        <a
          className="sacola__enviar"
          href={url ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Enviar pedido no WhatsApp"
          onClick={() => itens.forEach((i) => onEnviar(i.link))}
        >
          Enviar pedido
        </a>
      </div>
    </section>
    </>
  );
}
