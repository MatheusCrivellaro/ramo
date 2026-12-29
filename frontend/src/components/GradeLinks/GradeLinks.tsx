import { useEffect, useState } from 'react';
import type { LinkItem } from '../../types/page';
import { formatBRL } from '../../utils/money';
import { LockedLinkCard } from '../LockedLinkCard/LockedLinkCard';
import { Quantidade } from '../Sacola/Sacola';
import './GradeLinks.css';

interface GradeLinksProps {
  links: LinkItem[];
  colunas: 2 | 3;
  onOpenLink: (link: LinkItem) => void;
  onUnlock?: (link: LinkItem, code: string) => Promise<string | null>;
}

function Celula({
  link,
  onOpen,
  onUnlock,
}: {
  link: LinkItem;
  onOpen: (l: LinkItem) => void;
  onUnlock: GradeLinksProps['onUnlock'];
}) {
  const [falhou, setFalhou] = useState(false);
  // Espelha o LinkCard: se a URL mudar, tenta a nova imagem (preview do painel).
  useEffect(() => setFalhou(false), [link.imageUrl]);
  const temImagem = Boolean(link.imageUrl) && !falhou;

  // Link com código precisa do campo para abrir: ocupa a linha inteira, como o bloco de texto.
  if (link.kind === 'link' && link.locked) {
    return (
      <div className="grade-links__inteira" data-item={link.id}>
        <LockedLinkCard link={link} onUnlock={onUnlock} />
      </div>
    );
  }

  // Bloco de texto movido para um grupo em grade: sem URL, não é clicável —
  // e não cabe numa célula quadrada (o corpo pode ter várias linhas). Ocupa
  // a linha inteira, com altura natural e sem cortar o texto do dono.
  if (link.kind === 'texto') {
    return (
      <div className="grade-links__celula grade-links__celula--texto" data-item={link.id}>
        <p className="grade-links__texto-corpo">{link.body}</p>
      </div>
    );
  }

  if (link.kind === 'produto') {
    return (
      <div className={`produto-grade${temImagem ? '' : ' produto-grade--sem-foto'}`} data-item={link.id}>
        {temImagem ? <img src={link.imageUrl!} alt="" loading="lazy" onError={() => setFalhou(true)} /> : null}
        <div className="produto-grade__texto">
          <h3 className="produto-grade__nome">
            {link.emoji && !temImagem ? `${link.emoji} ` : ''}
            {link.title}
          </h3>
          {link.priceCents != null ? <p className="produto-grade__preco">{formatBRL(link.priceCents)}</p> : null}
          {link.badge ? <span className="link-card__badge">{link.badge}</span> : null}
        </div>
        <Quantidade link={link} curto />
      </div>
    );
  }

  return (
    <a
      data-item={link.id}
      className={`grade-links__celula${temImagem ? '' : ' grade-links__celula--sem-imagem'}`}
      href={link.url ?? ''}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => onOpen(link)}
    >
      {temImagem ? (
        <img src={link.imageUrl!} alt="" loading="lazy" onError={() => setFalhou(true)} />
      ) : link.emoji ? (
        <span className="grade-links__emoji" aria-hidden="true">
          {link.emoji}
        </span>
      ) : null}
      <span className="grade-links__titulo">{link.title}</span>
    </a>
  );
}

/** Grupo em grade de imagens (layout 'grade-2'/'grade-3') — mini-feed. Fica fora do Caule. */
export function GradeLinks({ links, colunas, onOpenLink, onUnlock }: GradeLinksProps) {
  return (
    <div className={`grade-links grade-links--${colunas}`}>
      {links.map((link) => (
        <Celula key={link.id} link={link} onOpen={onOpenLink} onUnlock={onUnlock} />
      ))}
    </div>
  );
}
