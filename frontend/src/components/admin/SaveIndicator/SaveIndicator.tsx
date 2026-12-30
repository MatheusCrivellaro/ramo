import type { SaveStatus } from '../../../hooks/useAutosave';
import './SaveIndicator.css';

interface SaveIndicatorProps {
  status: SaveStatus;
  onRetry?: () => void;
}

const LABEL: Record<Exclude<SaveStatus, object>, string> = {
  idle: 'Tudo salvo',
  saving: 'Salvando…',
  saved: 'Salvo',
  error: 'Erro ao salvar',
};

/** Indicador persistente de autosave — substitui toasts a cada tecla. */
export function SaveIndicator({ status, onRetry }: SaveIndicatorProps) {
  const motivo = typeof status === 'object' ? status.motivo : null;
  return (
    <div className={`save-indicator save-indicator--${motivo ? 'motivo' : status}`} role="status" aria-live="polite">
      <span className="save-indicator__dot" aria-hidden="true" />
      <span>{typeof status === 'object' ? motivo : LABEL[status]}</span>
      {status === 'error' && onRetry ? (
        <button type="button" className="save-indicator__retry" onClick={onRetry}>
          Tentar de novo
        </button>
      ) : null}
    </div>
  );
}
