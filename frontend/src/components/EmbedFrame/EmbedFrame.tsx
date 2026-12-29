import { useState } from 'react';
import type { EmbedInfo } from '../../utils/embed';
import './EmbedFrame.css';

interface EmbedFrameProps {
  embed: EmbedInfo;
  title: string;
  /** Chamado no toque que carrega o conteúdo (conta como clique no analytics). */
  onActivate?: () => void;
}

/**
 * Contêiner de embed sob demanda: um placeholder neutro (tokens do tema do
 * dono, zero rede) que só injeta o iframe do YouTube/Maps após o toque —
 * nenhum tracker de terceiro carrega sem gesto do visitante (LGPD).
 */
export function EmbedFrame({ embed, title, onActivate }: EmbedFrameProps) {
  // null = placeholder; string = iframe montado com esta src.
  const [activeSrc, setActiveSrc] = useState<string | null>(null);

  if (activeSrc) {
    return (
      <div className="embed-frame embed-frame--active">
        <iframe
          className="embed-frame__iframe"
          src={activeSrc}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }

  const isVideo = embed.type === 'youtube';

  function activate() {
    // Autoplay pós-gesto: o toque no placeholder JÁ é o gesto — sem isso o
    // visitante clicaria duas vezes. Reduced motion desliga o autoplay.
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    setActiveSrc(isVideo && !reduced ? `${embed.src}?autoplay=1` : embed.src);
    onActivate?.();
  }

  return (
    <button
      type="button"
      className="embed-frame embed-frame--placeholder"
      onClick={activate}
    >
      <span className="embed-frame__icone" aria-hidden="true">
        {isVideo ? (
          <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
            <circle cx="22" cy="22" r="21" stroke="currentColor" strokeWidth="2" />
            <path d="M18 15.5v13l11-6.5-11-6.5Z" fill="currentColor" />
          </svg>
        ) : (
          <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
            <path d="M22 5c-6.6 0-12 5.2-12 11.7C10 25.5 22 39 22 39s12-13.5 12-22.3C34 10.2 28.6 5 22 5Z" stroke="currentColor" strokeWidth="2" />
            <circle cx="22" cy="17" r="4" fill="currentColor" />
          </svg>
        )}
      </span>
      <span className="embed-frame__label">
        {isVideo ? 'Toque para carregar o vídeo' : 'Toque para carregar o mapa'}
      </span>
      <span className="embed-frame__origem">
        {isVideo ? 'Conteúdo do YouTube' : 'Conteúdo do Google Maps'}
      </span>
    </button>
  );
}
