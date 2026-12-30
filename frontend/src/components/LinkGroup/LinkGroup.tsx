import { useEffect, useId, useRef, useState } from 'react';
import type { LinkGroupData, LinkItem } from '../../types/page';
import { LinkCard } from '../LinkCard/LinkCard';
import { GradeLinks } from '../GradeLinks/GradeLinks';
import './LinkGroup.css';

interface LinkGroupProps {
  group: LinkGroupData;
  isOpenNow: boolean;
  startIndex: number;
  /** Estado dobrável, controlado por LinksColumn (que precisa dele para o Caule). */
  open: boolean;
  onToggle: (groupId: string) => void;
  onOpenLink: (link: LinkItem) => void;
  registerNode: (id: string, el: HTMLElement | null) => void;
  /** Desbloqueio de link protegido (ausente no preview — abre direto). */
  onUnlock?: (link: LinkItem, code: string) => Promise<string | null>;
}

/** Um grupo de links — opcionalmente com título e dobrável. Componente controlado. */
export function LinkGroup({
  group,
  isOpenNow,
  startIndex,
  open,
  onToggle,
  onOpenLink,
  registerNode,
  onUnlock,
}: LinkGroupProps) {
  const bodyId = useId();
  const isCollapsible = group.collapsible && !!group.title;
  const layout = group.layout ?? 'lista';
  const headerNodeId = `${group.id}::header`;

  // overflow: hidden fixo cortava sombras e animações de hover dos cartões
  // (sombra-dura, flutuante, elevar…). O corte agora só vale enquanto a dobra
  // anima e enquanto está fechada — aberto em repouso, nada é cortado.
  const [animandoDobra, setAnimandoDobra] = useState(false);
  const dobraTimer = useRef<number | undefined>(undefined);
  const prevOpen = useRef(open);
  useEffect(() => {
    if (prevOpen.current === open) return;
    prevOpen.current = open;
    setAnimandoDobra(true);
    window.clearTimeout(dobraTimer.current);
    // --dur-base (260ms) + folga
    dobraTimer.current = window.setTimeout(() => setAnimandoDobra(false), 320);
  }, [open]);
  useEffect(() => () => window.clearTimeout(dobraTimer.current), []);

  const clip = isCollapsible && (!open || animandoDobra);

  return (
    <div className="link-group" data-grupo={group.id}>
      {group.title ? (
        isCollapsible ? (
          <button
            type="button"
            className="link-group__header"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => onToggle(group.id)}
            // registra o cabeçalho: quando a aba está fechada, ele vira o nó do Caule
            ref={(el) => registerNode(headerNodeId, el)}
          >
            <span>{group.title}</span>
            <svg
              className={`link-group__chevron${open ? ' is-open' : ''}`}
              width="14"
              height="14"
              viewBox="0 0 14 14"
              aria-hidden="true"
            >
              <path d="M3 5.5 7 9.5 11 5.5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : (
          <h2 className="link-group__title">{group.title}</h2>
        )
      ) : null}

      <div
        id={bodyId}
        className="link-group__body"
        style={isCollapsible ? { gridTemplateRows: open ? '1fr' : '0fr' } : undefined}
      >
        <div
          className={`link-group__inner${clip ? ' link-group__inner--clip' : ''}`}
          inert={isCollapsible && !open ? true : undefined}
        >
          {layout === 'lista' ? (
            <div className="link-group__list">
              {group.links.map((link, i) => (
                <LinkCard
                  key={link.id}
                  link={link}
                  isOpenNow={isOpenNow}
                  index={startIndex + i}
                  onOpen={onOpenLink}
                  onUnlock={onUnlock}
                  ref={(el) => registerNode(link.id, el)}
                />
              ))}
            </div>
          ) : (
            <GradeLinks
              links={group.links}
              colunas={layout === 'grade-2' ? 2 : 3}
              onOpenLink={onOpenLink}
              onUnlock={onUnlock}
            />
          )}
        </div>
      </div>
    </div>
  );
}
