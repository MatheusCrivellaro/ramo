import { useState } from 'react';
import type { CSSProperties } from 'react';
import type { GroupResponse, MyPageResponse, MySocialLink } from '../../../types/admin';
import './SetupChecklist.css';

const DISMISS_KEY = 'ramo.checklist.dismissed';

/** Espelha o default de tema usado no editor (ver DEFAULT_THEME em EditorPage). */
const DEFAULT_PRESET = 'vitrine';
const DEFAULT_ACCENT = '#2340e0';

export type ChecklistAnchor = 'secao-perfil' | 'secao-links' | 'secao-aparencia' | 'secao-extras';

export interface ChecklistStep {
  key: string;
  label: string;
  done: boolean;
  anchor: ChecklistAnchor;
}

/** Deriva os 6 passos do checklist a partir do estado já carregado no editor — sem persistência própria. */
export function buildChecklistSteps(
  page: MyPageResponse,
  groups: GroupResponse[],
  socials: MySocialLink[],
): ChecklistStep[] {
  const totalLinks = groups
    .flatMap((g) => g.links ?? [])
    .filter((l) => l.kind !== 'texto').length;

  const accent = (page.theme.accentColor ?? '').toLowerCase();
  const temToqueDeEstilo =
    page.theme.namedTheme != null ||
    page.theme.preset !== DEFAULT_PRESET ||
    (accent !== '' && accent !== DEFAULT_ACCENT);

  return [
    { key: 'foto', label: 'Foto do perfil', done: !!page.avatarUrl?.trim(), anchor: 'secao-perfil' },
    { key: 'bio', label: 'Descrição curta', done: !!page.bio?.trim(), anchor: 'secao-perfil' },
    { key: 'links', label: 'Pelo menos 3 itens', done: totalLinks >= 3, anchor: 'secao-links' },
    { key: 'social', label: 'Uma rede social conectada', done: socials.some((s) => s.url.trim() !== ''), anchor: 'secao-extras' },
    { key: 'estilo', label: 'Um toque de estilo', done: temToqueDeEstilo, anchor: 'secao-aparencia' },
    { key: 'publicada', label: 'Página publicada', done: page.published, anchor: 'secao-perfil' },
  ];
}

interface SetupChecklistProps {
  page: MyPageResponse;
  groups: GroupResponse[];
  socials: MySocialLink[];
  /** Navegação para a seção correspondente (o editor usa abas, não rolagem). */
  onNavigate?: (anchor: ChecklistAnchor) => void;
  /** Põe a página no ar ali mesmo. */
  onPublicar?: () => void;
}

/** Faixa com o próximo passo da configuração inicial; a lista inteira abre no toque. */
export function SetupChecklist({ page, groups, socials, onNavigate, onPublicar }: SetupChecklistProps) {
  const [dismissed, setDismissed] = useState<boolean>(
    () => typeof localStorage !== 'undefined' && localStorage.getItem(DISMISS_KEY) === '1',
  );

  const [aberto, setAberto] = useState(false);
  const steps = buildChecklistSteps(page, groups, socials);
  const doneCount = steps.filter((s) => s.done).length;
  const complete = doneCount === steps.length;

  if (dismissed || complete) return null;

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
  }

  function handleStepClick(e: React.MouseEvent<HTMLAnchorElement>, anchor: ChecklistAnchor) {
    if (!onNavigate) return;
    e.preventDefault();
    onNavigate(anchor);
  }

  const proximo = steps.find((s) => !s.done)!;
  const link = (step: ChecklistStep) => step.key === 'publicada' && onPublicar ? (
    <button type="button" className="passos__publicar" onClick={onPublicar}>
      Pôr a página no ar
    </button>
  ) : (
    <a href={`#${step.anchor}`} onClick={(e) => handleStepClick(e, step.anchor)}>
      {step.label}
    </a>
  );

  return (
    <div className="passos" role="region" aria-label="Primeiros passos da página">
      <div className="passos__faixa">
        <div
          className="passos__anel"
          role="progressbar"
          aria-valuenow={doneCount}
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-label="Progresso da configuração"
          style={{ '--feito': `${(doneCount / steps.length) * 360}deg` } as CSSProperties}
        />
        <p>
          <span>{doneCount} de {steps.length} passos</span>
          {aberto ? <strong>{page.published ? 'Complete sua página' : 'Falta pouco para abrir'}</strong> : <strong>Próximo: {link(proximo)}</strong>}
        </p>
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
          {aberto ? 'Fechar' : 'Ver todos'}
        </button>
      </div>
      {aberto ? (
        <>
          <ul className="passos__lista">
            {steps.map((step) => (
              <li key={step.key} className={step.done ? 'is-done' : undefined}>
                <span aria-hidden="true">{step.done ? '✓' : ''}</span>
                {step.done ? step.label : link(step)}
              </li>
            ))}
          </ul>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={dismiss}>
            Dispensar os passos
          </button>
        </>
      ) : null}
    </div>
  );
}
