import { useEffect, useId, useState } from 'react';
import type { ComponentProps, Dispatch, ReactElement, SetStateAction } from 'react';
import { usePainelApi } from '../../../admin/PainelContext';
import type { CreateLinkRequest, GroupResponse, LinkResponse } from '../../../types/admin';
import type { GroupLayout } from '../../../types/page';
import { isoDateLocal } from '../../../utils/date';
import { useArrastar } from '../../../hooks/useArrastar';
import { normalizeBrPhone } from '../../../utils/waMe';
import { useAutosave } from '../../../hooks/useAutosave';
import { SaveIndicator } from '../SaveIndicator/SaveIndicator';
import { ChipGroup } from '../ChipGroup/ChipGroup';
import { NovoItem } from './NovoItem';
import { LinkEditorCard } from './LinkEditorCard';
import { Icone } from '../Icone';
import './sections.css';

interface LinksSectionProps {
  groups: GroupResponse[];
  setGroups: Dispatch<SetStateAction<GroupResponse[] | null>>;
  defaultWhatsPhone?: string;
  orderPhone?: string;
  /** Liga o cartão de contato com este telefone, para os produtos receberem pedidos. */
  onOrderPhone: (phone: string) => void;
  /** Item tocado na prévia. `vez` muda a cada toque, mesmo no mesmo item. */
  foco?: { alvo?: string; vez: number };
}

function sortedLinks(group: GroupResponse): LinkResponse[] {
  return group.links.slice().sort((a, b) => a.position - b.position);
}

function flatIds(groups: GroupResponse[]): string[] {
  return groups
    .slice()
    .sort((a, b) => a.position - b.position)
    .flatMap((g) => sortedLinks(g).map((l) => l.id));
}

/** Aba Conteúdo: as seções da página e os itens de cada uma, um aberto por vez. */
export function LinksSection({ groups, setGroups, defaultWhatsPhone, orderPhone, onOrderPhone, foco }: LinksSectionProps) {
  const api = usePainelApi();
  const [aberto, setAberto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [clicksByLink, setClicksByLink] = useState<Record<string, number>>({});
  const [analyticsLoaded, setAnalyticsLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    const to = isoDateLocal(new Date());
    const from = isoDateLocal(new Date(Date.now() - 6 * 86_400_000));
    api
      .getAnalytics(from, to)
      .then((data) => {
        if (!alive) return;
        const sums: Record<string, number> = {};
        for (const c of data.clicks) sums[c.linkId] = (sums[c.linkId] ?? 0) + c.count;
        setClicksByLink(sums);
        setAnalyticsLoaded(true);
      })
      .catch(() => {
        /* métricas são acessório: falha silenciosa, sem quebrar o editor */
      });
    return () => {
      alive = false;
    };
  }, [api]);

  useEffect(() => {
    if (!foco?.alvo) return;
    setAberto(foco.alvo);
    // Espera o item abrir para rolar até o lugar certo.
    const t = window.setTimeout(() => document.getElementById(`item-${foco.alvo}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60);
    return () => window.clearTimeout(t);
  }, [foco]);

  async function reload() {
    const fresh = await api.getMyGroups();
    setGroups(fresh);
  }

  async function addGroup() {
    setBusy(true);
    try {
      await api.createGroup({});
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function deleteGroupById(id: string) {
    setBusy(true);
    try {
      await api.deleteGroup(id);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function criarItem(item: CreateLinkRequest) {
    setBusy(true);
    try {
      await api.createLink(item);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  /** Conta nova não tem grupo: ele nasce junto com o primeiro item. */
  async function criarPrimeiro(item: Omit<CreateLinkRequest, 'groupId'>) {
    const grupo = await api.createGroup({});
    await criarItem({ ...item, groupId: grupo.id });
  }

  async function deleteLinkById(id: string) {
    setBusy(true);
    try {
      await api.deleteLink(id);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function moverItem(groupId: string, de: number, para: number) {
    const group = groups.find((g) => g.id === groupId);
    if (!group) return;
    const links = sortedLinks(group);
    if (!links[de] || !links[para]) return;
    links.splice(para, 0, ...links.splice(de, 1));

    // A tela muda na hora; o servidor confirma em seguida.
    const novos = groups.map((g) => (g.id === groupId ? { ...g, links: links.map((l, position) => ({ ...l, position })) } : g));
    setGroups(novos);
    try {
      await api.reorderLinks({ orderedIds: flatIds(novos) });
    } catch {
      await reload();
    }
  }

  async function moveLinkToGroup(link: LinkResponse, newGroupId: string) {
    if (newGroupId === link.groupId) return;
    setBusy(true);
    try {
      await api.updateLink(link.id, { groupId: newGroupId });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  function changeLinkLocal(groupId: string, linkId: string, patch: Partial<LinkResponse>) {
    setGroups((prev) =>
      prev
        ? prev.map((g) =>
            g.id === groupId ? { ...g, links: g.links.map((l) => (l.id === linkId ? { ...l, ...patch } : l)) } : g,
          )
        : prev,
    );
  }

  function saveLinkResult(updated: LinkResponse) {
    // Updater funcional: um save assíncrono não pode reverter a edição local de
    // outro link/grupo feita depois do closure desta render (corrida entre autosaves).
    setGroups((prev) =>
      prev
        ? prev.map((g) =>
            g.id === updated.groupId ? { ...g, links: g.links.map((l) => (l.id === updated.id ? updated : l)) } : g,
          )
        : prev,
    );
  }

  const groupOptions = groups
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((g) => ({ id: g.id, label: g.title || 'Sem título' }));

  const semPedidos = !orderPhone && groups.some((g) => g.links.some((l) => l.kind === 'produto'));

  return (
    <div className="conteudo">
      {semPedidos ? <TelefoneDosPedidos inicial={defaultWhatsPhone ?? ''} onSalvar={onOrderPhone} /> : null}

      {groups
        .slice()
        .sort((a, b) => a.position - b.position)
        .map((group) => (
          <section className="adm-card secao" key={group.id} aria-label={group.title || 'Seção sem título'}>
            <GroupHeader
              group={group}
              onSaved={(updated) =>
                setGroups((prev) => (prev ? prev.map((g) => (g.id === updated.id ? { ...g, ...updated, links: g.links } : g)) : prev))
              }
              onDelete={() => deleteGroupById(group.id)}
            />
            <Itens
              group={group}
              aberto={aberto}
              setAberto={setAberto}
              onMover={(de, para) => moverItem(group.id, de, para)}
              card={(link) => ({
                clicks7d: link.kind !== 'texto' && analyticsLoaded ? (clicksByLink[link.id] ?? 0) : undefined,
                defaultWhatsPhone,
                orderPhone,
                groupOptions,
                onChangeLocal: (patch) => changeLinkLocal(group.id, link.id, patch),
                onSaved: saveLinkResult,
                onMoveGroup: (novo) => moveLinkToGroup(link, novo),
                onDelete: () => deleteLinkById(link.id),
              })}
            />
            <NovoItem compacto telefone={defaultWhatsPhone} busy={busy} onCriar={(item) => criarItem({ ...item, groupId: group.id })} />
          </section>
        ))}

      {groups.length === 0 ? (
        <div className="adm-card secao">
          <h2 className="adm-section-title">O que você quer mostrar primeiro?</h2>
          <p className="adm-section-help">Escolha um. Você muda tudo depois.</p>
          <NovoItem telefone={defaultWhatsPhone} busy={busy} onCriar={criarPrimeiro} />
        </div>
      ) : (
        <button type="button" className="adm-btn adm-btn--secondary conteudo__nova-secao" disabled={busy} onClick={addGroup}>
          <Icone nome="adicionar" size={18} />
          Nova seção
        </button>
      )}
    </div>
  );
}

type DoCartao = Omit<ComponentProps<typeof LinkEditorCard>, 'link' | 'isFirst' | 'isLast' | 'onMoveUp' | 'onMoveDown' | 'aberto' | 'onAlternar' | 'alca' | 'naMao' | 'estilo'>;

function Itens({
  group,
  aberto,
  setAberto,
  onMover,
  card,
}: {
  group: GroupResponse;
  aberto: string | null;
  setAberto: (id: string | null) => void;
  onMover: (de: number, para: number) => void;
  card: (link: LinkResponse) => DoCartao;
}) {
  const links = sortedLinks(group);
  const { alca, estilo, naMao } = useArrastar(onMover);
  if (links.length === 0) return <p className="adm-help secao__vazia">Nada aqui ainda. Seção vazia não aparece na página.</p>;
  return (
    <div className="secao__itens" data-lista="">
      {links.map((link, i) => (
        <LinkEditorCard
          key={link.id}
          link={link}
          {...card(link)}
          aberto={aberto === link.id}
          onAlternar={() => setAberto(aberto === link.id ? null : link.id)}
          alca={links.length > 1 ? alca(i) : undefined}
          naMao={naMao === i}
          estilo={estilo(i)}
          isFirst={i === 0}
          isLast={i === links.length - 1}
          onMoveUp={() => onMover(i, i - 1)}
          onMoveDown={() => onMover(i, i + 1)}
        />
      ))}
    </div>
  );
}

/** Produto sem telefone só mostra preço. Em vez de mandar a pessoa a outra aba, o campo vem até aqui. */
function TelefoneDosPedidos({ inicial, onSalvar }: { inicial: string; onSalvar: (phone: string) => void }) {
  const [fone, setFone] = useState(inicial);
  const [erro, setErro] = useState(false);
  const id = useId();
  return (
    <form
      className="pedidos-aviso"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (normalizeBrPhone(fone)) onSalvar(fone.trim());
        else setErro(true);
      }}
    >
      <label htmlFor={id}>
        <strong>Em qual WhatsApp você recebe os pedidos?</strong>
        <span>Com ele, seus produtos ganham o botão Pedir.</span>
      </label>
      <div>
        <input id={id} className="adm-input" type="tel" autoComplete="tel" placeholder="(11) 99999-0000" maxLength={20} value={fone} aria-invalid={erro} onChange={(e) => { setFone(e.target.value); setErro(false); }} />
        <button type="submit" className="adm-btn adm-btn--primary">Receber pedidos</button>
      </div>
      {erro ? <p role="alert">Confira o DDD e o número. Exemplo: (11) 99999-0000.</p> : null}
    </form>
  );
}

const LAYOUTS: { value: GroupLayout; label: string; icon: ReactElement }[] = [
  {
    value: 'lista',
    label: 'Lista',
    icon: (
      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
        <rect x="1" y="2" width="12" height="2.5" rx="1" />
        <rect x="1" y="5.75" width="12" height="2.5" rx="1" />
        <rect x="1" y="9.5" width="12" height="2.5" rx="1" />
      </svg>
    ),
  },
  {
    value: 'grade-2',
    label: '2 por linha',
    icon: (
      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
        <rect x="1" y="1" width="5.5" height="5.5" rx="1" />
        <rect x="7.5" y="1" width="5.5" height="5.5" rx="1" />
        <rect x="1" y="7.5" width="5.5" height="5.5" rx="1" />
        <rect x="7.5" y="7.5" width="5.5" height="5.5" rx="1" />
      </svg>
    ),
  },
  {
    value: 'grade-3',
    label: '3 por linha',
    icon: (
      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
        <rect x="1" y="2.5" width="3.4" height="3.4" rx="0.8" />
        <rect x="5.3" y="2.5" width="3.4" height="3.4" rx="0.8" />
        <rect x="9.6" y="2.5" width="3.4" height="3.4" rx="0.8" />
        <rect x="1" y="8.1" width="3.4" height="3.4" rx="0.8" />
        <rect x="5.3" y="8.1" width="3.4" height="3.4" rx="0.8" />
        <rect x="9.6" y="8.1" width="3.4" height="3.4" rx="0.8" />
      </svg>
    ),
  },
];

function GroupHeader({
  group,
  onSaved,
  onDelete,
}: {
  group: GroupResponse;
  onSaved: (updated: GroupResponse) => void;
  onDelete: () => void;
}) {
  const api = usePainelApi();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [opcoes, setOpcoes] = useState(false);
  const titleId = useId();
  const slice = { title: group.title ?? '', collapsible: group.collapsible, layout: group.layout ?? 'lista' };

  const { status, retry } = useAutosave(slice, async (v) => {
    await api.updateGroup(group.id, { title: v.title, collapsible: v.collapsible, layout: v.layout });
  }, { chave: `secao:${group.id}` });

  return (
    <div className="secao__cabeca">
      <div className="secao__titulo">
        <label className="sr-only" htmlFor={titleId}>
          Título da seção
        </label>
        <input
          id={titleId}
          placeholder="Título da seção (opcional)"
          value={group.title ?? ''}
          maxLength={80}
          onChange={(e) => onSaved({ ...group, title: e.target.value })}
        />
        <SaveIndicator status={status} onRetry={retry} />
        <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" aria-expanded={opcoes} onClick={() => setOpcoes((v) => !v)}>
          Opções
        </button>
      </div>
      {opcoes ? (
        <div className="secao__opcoes">
          <ChipGroup
            label="Como mostrar"
            options={LAYOUTS.map((l) => ({
              value: l.value,
              label: (
                <>
                  {l.icon}
                  {l.label}
                </>
              ),
              ariaLabel: l.label,
            }))}
            selected={group.layout ?? 'lista'}
            onSelect={(v) => onSaved({ ...group, layout: v })}
          />
          <label className="adm-toggle">
            <input type="checkbox" checked={group.collapsible} onChange={(e) => onSaved({ ...group, collapsible: e.target.checked })} />
            <span>O visitante pode abrir e fechar esta seção</span>
          </label>
          {confirmingDelete ? (
            <span className="link-editor-card__delete-confirm">
              <span>{group.links.length > 0 ? 'Os itens dela somem junto.' : 'Excluir a seção?'}</span>
              <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" onClick={onDelete}>
                Excluir
              </button>
              <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setConfirmingDelete(false)}>
                Cancelar
              </button>
            </span>
          ) : (
            <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => setConfirmingDelete(true)}>
              <Icone nome="lixeira" size={18} />
              Excluir seção
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
