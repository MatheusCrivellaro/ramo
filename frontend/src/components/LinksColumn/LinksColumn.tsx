import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { LinkGroupData, LinkItem, StemStyle } from '../../types/page';
import { LinkGroup } from '../LinkGroup/LinkGroup';
import { Stem } from '../Stem/Stem';
import './LinksColumn.css';

interface LinksColumnProps {
  groups: LinkGroupData[];
  isOpenNow: boolean;
  showStem: boolean;
  stemStyle: StemStyle;
  reducedMotion: boolean;
  onOpenLink: (link: LinkItem) => void;
  /** Desbloqueio de link protegido (ausente no preview — abre direto). */
  onUnlock?: (link: LinkItem, code: string) => Promise<string | null>;
}

/** Orquestra o Caule e a lista de grupos/links, medindo a posição de cada nó. */
export function LinksColumn({
  groups,
  isOpenNow,
  showStem,
  stemStyle,
  reducedMotion,
  onOpenLink,
  onUnlock,
}: LinksColumnProps) {
  const columnRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef(new Map<string, HTMLElement>());
  const [layout, setLayout] = useState<{ ys: number[]; height: number }>({ ys: [], height: 0 });
  // Estado dobrável mora aqui (não em LinkGroup): o Caule precisa dele para saber
  // que uma aba fechada é UM nó, no cabeçalho, em vez dos N links empilhados.
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [growKey, setGrowKey] = useState(0);
  const [rebuilding, setRebuilding] = useState(false);
  const reconcileTimer = useRef<number | undefined>(undefined);

  const isCollapsible = (g: LinkGroupData) => g.collapsible && !!g.title && (g.layout ?? 'lista') === 'lista';
  const isOpen = (g: LinkGroupData) => (isCollapsible(g) ? openGroups[g.id] ?? true : true);

  // Âncoras do Caule (ids em ordem de leitura) + índice inicial de cada grupo
  // (para o stagger de entrada dos cartões). Grades ficam fora do Caule.
  const anchorIds: string[] = [];
  const startIndexByGroup: Record<string, number> = {};
  let linkCounter = 0;
  for (const g of groups) {
    if ((g.layout ?? 'lista') !== 'lista') {
      startIndexByGroup[g.id] = 0;
      continue;
    }
    startIndexByGroup[g.id] = linkCounter;
    linkCounter += g.links.length;
    if (isCollapsible(g) && !isOpen(g)) anchorIds.push(`${g.id}::header`);
    else for (const l of g.links) anchorIds.push(l.id);
  }
  const anchorKey = anchorIds.join(',');

  const measure = useCallback(() => {
    const column = columnRef.current;
    if (!column) return;
    const columnTop = column.getBoundingClientRect().top;
    const ys: number[] = [];
    for (const id of anchorIds) {
      const el = nodesRef.current.get(id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      ys.push(rect.top - columnTop + rect.height / 2);
    }
    setLayout({ ys, height: column.offsetHeight });
    // (dependência intencional: só recria quando o conjunto de âncoras muda —
    // o que inclui abrir/fechar uma aba)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorKey]);

  // Sempre a última `measure` para os callbacks atrasados (reconstrução).
  const measureRef = useRef(measure);
  measureRef.current = measure;

  const registerNode = useCallback((id: string, el: HTMLElement | null) => {
    if (el) nodesRef.current.set(id, el);
    else nodesRef.current.delete(id);
  }, []);

  useLayoutEffect(() => {
    measure();
    const column = columnRef.current;
    if (!column) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(column);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  const toggleGroup = useCallback((id: string) => {
    setOpenGroups((o) => ({ ...o, [id]: !(o[id] ?? true) }));
    // some o Caule, deixa a transição de altura terminar e reconstrói já no
    // tamanho/marcadores certos (growKey) — sem re-desenhar em laço durante a dobra.
    setRebuilding(true);
    window.clearTimeout(reconcileTimer.current);
    reconcileTimer.current = window.setTimeout(() => {
      measureRef.current();
      setGrowKey((k) => k + 1);
      setRebuilding(false);
    }, 300);
  }, []);

  useEffect(() => () => window.clearTimeout(reconcileTimer.current), []);

  return (
    <div
      className="links-column"
      ref={columnRef}
      style={{ '--stem-gutter': showStem ? 'var(--space-6)' : '0px' } as CSSProperties}
    >
      {showStem && (
        <Stem
          nodeYs={layout.ys}
          height={layout.height}
          style={stemStyle}
          reducedMotion={reducedMotion}
          growKey={growKey}
          rebuilding={rebuilding}
        />
      )}
      <div className="links-column__groups">
        {groups.map((group) => (
          <LinkGroup
            key={group.id}
            group={group}
            isOpenNow={isOpenNow}
            startIndex={startIndexByGroup[group.id] ?? 0}
            open={isOpen(group)}
            onToggle={toggleGroup}
            onOpenLink={onOpenLink}
            registerNode={registerNode}
            onUnlock={onUnlock}
          />
        ))}
      </div>
    </div>
  );
}
