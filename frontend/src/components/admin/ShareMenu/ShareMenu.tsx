import { useRef, useState } from 'react';
import { publicPageUrl, qrCodeUrl } from '../../../api/adminClient';
import { useFecharFora } from '../../../hooks/useFecharFora';
import './ShareMenu.css';

interface ShareMenuProps {
  slug: string | null;
  published: boolean;
}

/** Ação no topo do painel: URL pública, copiar e QR para baixar. */
export function ShareMenu({ slug, published }: ShareMenuProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useFecharFora(panelRef, open, () => setOpen(false));

  if (!slug) return null;

  const url = publicPageUrl(slug);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // clipboard indisponível — a URL segue visível para copiar manualmente
    }
  }

  return (
    <div className="share-menu" ref={panelRef}>
      <button
        type="button"
        className="adm-btn adm-btn--secondary adm-btn--sm"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        Compartilhar
      </button>
      {open ? (
        <div className="share-menu__panel adm-card" role="dialog" aria-label="Compartilhar página">
          {!published ? (
            <p className="adm-help share-menu__warning">
              Sua página está fora do ar. O link só funciona depois que você a puser no ar.
            </p>
          ) : null}
          <div className="adm-field">
            <span className="adm-label" id="share-url-label">
              Link público
            </span>
            <div className="share-menu__url-row">
              <input
                className="adm-input adm-input--mono"
                readOnly
                value={url}
                aria-labelledby="share-url-label"
                onFocus={(e) => e.currentTarget.select()}
              />
              <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={handleCopy}>
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          </div>
          <div className="share-menu__qr">
            <img src={qrCodeUrl(slug, 'svg')} alt={`QR Code da página pública de ${slug}`} width={140} height={140} />
            <a
              className="adm-btn adm-btn--secondary adm-btn--sm"
              href={qrCodeUrl(slug, 'png')}
              download={`ramo-${slug}-qr.png`}
            >
              Baixar QR Code
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
