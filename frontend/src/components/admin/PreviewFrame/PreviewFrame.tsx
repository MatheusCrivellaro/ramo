import { useEffect, useRef } from 'react';
import type { MouseEvent } from 'react';
import type { PublicPageData } from '../../../types/page';
import { PageRenderer } from '../../PageRenderer/PageRenderer';
import { destinoDoToque } from './destino';
import type { Aba } from './destino';
import './PreviewFrame.css';

interface PreviewFrameProps {
  data: PublicPageData;
  published: boolean;
  /** Tocar num pedaço da prévia leva ao lugar onde ele se edita. */
  onEditar: (aba: Aba, alvo?: string) => void;
  /** Tela cheia, no celular. */
  ampliada: boolean;
  onFechar: () => void;
}

/**
 * Quadro de celular com a página pública REAL renderizada dentro — o
 * coração do editor. Reaproveita o mesmo PageRenderer da rota /:slug,
 * alimentado pelo estado atual do formulário (ver adminPreviewMapper.ts).
 */
export function PreviewFrame({ data, published, onEditar, ampliada, onFechar }: PreviewFrameProps) {
  const voltar = useRef<HTMLButtonElement>(null);
  const fechar = useRef(onFechar);
  fechar.current = onFechar;

  useEffect(() => {
    if (!ampliada) return;
    voltar.current?.focus();
    // Ela cobre a tela: o que ficou atrás não pode receber o foco.
    const atras = document.querySelectorAll('.adm-topbar, .adm-bottomnav, .adm-sidebar, .aviso');
    atras.forEach((e) => e.setAttribute('inert', ''));
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar.current();
    };
    document.addEventListener('keydown', esc);
    return () => {
      atras.forEach((e) => e.removeAttribute('inert'));
      document.removeEventListener('keydown', esc);
    };
  }, [ampliada]);

  /** Na prévia nada navega: todo toque é "quero mudar isto". */
  function tocar(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const { aba, alvo } = destinoDoToque(e.target as Element);
    onEditar(aba, alvo);
  }

  return (
    <div className="phone-frame" role={ampliada ? 'dialog' : undefined} aria-label={ampliada ? 'Prévia da página' : undefined} aria-modal={ampliada || undefined}>
      <div className="phone-frame__topbar">
        <span>
          <strong>Prévia</strong>
          <span className="phone-frame__dica">Toque em algo para mudar</span>
        </span>
        {!published ? <span className="adm-badge adm-badge--warn">Só você vê</span> : null}
        <button type="button" ref={voltar} className="adm-btn adm-btn--primary adm-btn--sm phone-frame__voltar" onClick={onFechar}>
          Voltar a editar
        </button>
      </div>
      <div className="phone-frame__device" role="group" aria-label="Prévia da página pública">
        <div className="phone-frame__screen" onClickCapture={tocar}>
          <PageRenderer data={data} />
        </div>
      </div>
    </div>
  );
}
