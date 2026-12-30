import { forwardRef, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type { LinkItem } from '../../types/page';
import { formatBRL } from '../../utils/money';
import { detectEmbed } from '../../utils/embed';
import { EmbedFrame } from '../EmbedFrame/EmbedFrame';
import { Quantidade } from '../Sacola/Sacola';
import { LockedLinkCard } from '../LockedLinkCard/LockedLinkCard';
import './LinkCard.css';

interface LinkCardProps {
  link: LinkItem;
  isOpenNow: boolean;
  index: number;
  onOpen: (link: LinkItem) => void;
  /** Desbloqueio de link protegido (ausente no preview — abre direto). */
  onUnlock?: (link: LinkItem, code: string) => Promise<string | null>;
}

/** Um cartão de link — o "nó" que o Caule conecta. */
export const LinkCard = forwardRef<HTMLDivElement, LinkCardProps>(function LinkCard(
  { link, isOpenNow, index, onOpen, onUnlock },
  ref,
) {
  // Imagem quebrada: qualquer apresentação degrada para o cartão padrão.
  const [imagemFalhou, setImagemFalhou] = useState(false);
  // Se a URL mudar (ex.: dono corrige a imagem no preview do painel, com a
  // instância reaproveitada), zera a falha para a nova imagem ser tentada.
  useEffect(() => setImagemFalhou(false), [link.imageUrl]);
  const highlightActive = link.highlighted && (!link.highlightOnlyWhenOpen || isOpenNow);
  const style = { '--stagger-i': index } as CSSProperties;
  const temImagem = Boolean(link.imageUrl) && !imagemFalhou;
  const apresentacao = temImagem ? (link.appearance ?? 'padrao') : 'padrao';
  const classeBase = `link-card${highlightActive ? ' link-card--destaque' : ''}`;

  // Link protegido tem prioridade sobre qualquer apresentação/embed:
  // sem URL no payload, não há o que detectar nem navegar.
  if (link.kind === 'link' && link.locked) {
    return (
      <div ref={ref} className="link-card-slot" data-item={link.id} style={style}>
        <LockedLinkCard link={link} onUnlock={onUnlock} />
      </div>
    );
  }

  // Bloco de texto: não tem URL, não é clicável, ignora imagem/apresentação —
  // herda só os tokens de tema do dono (cartão/tipografia), como qualquer link.
  if (link.kind === 'texto') {
    return (
      <div ref={ref} className="link-card-slot" data-item={link.id} style={style}>
        <div className="page-text-block">
          {link.title ? (
            <h3 className="page-text-block__title">
              {link.emoji ? `${link.emoji} ` : ''}
              {link.title}
            </h3>
          ) : null}
          <p className="page-text-block__body">{link.body}</p>
        </div>
      </div>
    );
  }

  if (link.kind === 'produto') {
    return (
      <div ref={ref} className="link-card-slot" data-item={link.id} style={style}>
        <div className="page-product-card">
          {link.imageUrl && !imagemFalhou ? (
            <img
              className="page-product-card__foto"
              src={link.imageUrl}
              alt=""
              loading="lazy"
              onError={() => setImagemFalhou(true)}
            />
          ) : null}
          <div className="page-product-card__info">
            <h3 className="page-product-card__nome">
              {link.emoji ? `${link.emoji} ` : ''}
              {link.title}
            </h3>
            {link.priceCents != null ? (
              <p className="page-product-card__preco">{formatBRL(link.priceCents)}</p>
            ) : null}
            {link.badge ? <span className="link-card__badge">{link.badge}</span> : null}
          </div>
          <Quantidade link={link} />
        </div>
      </div>
    );
  }

  // Embed sob demanda: cartão vira player/mapa que só carrega após o toque.
  // URL não reconhecida degrada para o cartão normal (o toggle fica sem efeito).
  if (link.embedEnabled) {
    const embed = detectEmbed(link.url);
    if (embed) {
      return (
        <div ref={ref} className="link-card-slot" data-item={link.id} style={style}>
          <div className="link-card-embed">
            <div className="link-card-embed__head">
              <h3 className="link-card-embed__title">
                {link.emoji ? `${link.emoji} ` : ''}
                {link.title}
              </h3>
              <a
                className="link-card-embed__abrir"
                href={link.url ?? ''}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir ${link.title} em nova aba`}
                onClick={() => onOpen(link)}
              >
                Abrir ↗
              </a>
            </div>
            <EmbedFrame embed={embed} title={link.title} onActivate={() => onOpen(link)} />
          </div>
        </div>
      );
    }
  }

  if (apresentacao === 'post') {
    return (
      <div ref={ref} className="link-card-slot" data-item={link.id} style={style}>
        <a
          className={`${classeBase} link-card--post`}
          href={link.url ?? ''}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOpen(link)}
        >
          <img
            className="link-card__capa"
            src={link.imageUrl!}
            alt=""
            loading="lazy"
            onError={() => setImagemFalhou(true)}
          />
          <span className="link-card__rodape">
            <span className="link-card__title">{link.title}</span>
            {link.badge ? <span className="link-card__badge">{link.badge}</span> : null}
          </span>
        </a>
      </div>
    );
  }

  if (apresentacao === 'destaque') {
    return (
      <div ref={ref} className="link-card-slot" data-item={link.id} style={style}>
        <a
          className={`${classeBase} link-card--imagem-cheia`}
          href={link.url ?? ''}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOpen(link)}
        >
          <img
            className="link-card__fundo"
            src={link.imageUrl!}
            alt=""
            loading="lazy"
            onError={() => setImagemFalhou(true)}
          />
          <span className="link-card__veu-imagem" aria-hidden="true" />
          <span className="link-card__title">{link.title}</span>
          {link.badge ? <span className="link-card__badge">{link.badge}</span> : null}
        </a>
      </div>
    );
  }

  return (
    <div ref={ref} className="link-card-slot" data-item={link.id} style={style}>
      <a
        className={classeBase}
        href={link.url ?? ''}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => onOpen(link)}
      >
        {apresentacao === 'miniatura' ? (
          <img
            className="link-card__thumb"
            src={link.imageUrl!}
            alt=""
            loading="lazy"
            onError={() => setImagemFalhou(true)}
          />
        ) : link.emoji ? (
          <span className="link-card__emoji" aria-hidden="true">
            {link.emoji}
          </span>
        ) : null}
        <span className="link-card__title">{link.title}</span>
        {link.badge ? <span className="link-card__badge">{link.badge}</span> : <Seta />}
      </a>
    </div>
  );
});

function Seta() {
  return (
    <svg className="link-card__seta" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m7 4 5 5-5 5" />
    </svg>
  );
}
