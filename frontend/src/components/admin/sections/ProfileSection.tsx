import { useId } from 'react';
import type { SaveStatus } from '../../../hooks/useAutosave';
import { ImageField } from '../ImageField/ImageField';
import { SaveIndicator } from '../SaveIndicator/SaveIndicator';
import './sections.css';

export interface ProfileSlice {
  displayName: string;
  bio: string;
  avatarUrl: string;
  published: boolean;
  seoTitle: string;
  seoDescription: string;
}

interface ProfileSectionProps {
  value: ProfileSlice;
  onChange: (patch: Partial<ProfileSlice>) => void;
  status: SaveStatus;
  onRetry: () => void;
}

/** Seção Perfil: nome, bio, foto e como a página aparece no Google. */
export function ProfileSection({ value, onChange, status, onRetry }: ProfileSectionProps) {
  const nameId = useId();
  const bioId = useId();
  const seoTitleId = useId();
  const seoDescriptionId = useId();

  return (
    <div className="adm-card adm-panel">
      <div className="section-header">
        <div>
          <h2 className="adm-section-title">Perfil</h2>
          <p className="adm-section-help">Nome, foto e descrição, no alto da página.</p>
        </div>
        <SaveIndicator status={status} onRetry={onRetry} />
      </div>

      <div className="adm-field">
        <label className="adm-label" htmlFor={nameId}>
          Nome do negócio
        </label>
        <input
          id={nameId}
          className="adm-input"
          value={value.displayName}
          maxLength={80}
          onChange={(e) => onChange({ displayName: e.target.value })}
        />
      </div>

      <div className="adm-field">
        <label className="adm-label" htmlFor={bioId}>
          Descrição curta
        </label>
        <textarea
          id={bioId}
          className="adm-textarea"
          value={value.bio}
          maxLength={500}
          onChange={(e) => onChange({ bio: e.target.value })}
        />
        <p className="adm-help">{value.bio.length}/500</p>
      </div>

      <ImageField
        label="Foto ou logo"
        value={value.avatarUrl}
        onChange={(avatarUrl) => onChange({ avatarUrl })}
        help="Sem foto, mostramos as iniciais do nome."
      />

      <details className="mais-campos">
        <summary>Como você aparece no Google</summary>
        <p className="adm-help">Vale para os planos Pro e Negócios.</p>

      <div className="adm-field">
        <label className="adm-label" htmlFor={seoTitleId}>
          Título nos buscadores
        </label>
        <input
          id={seoTitleId}
          className="adm-input"
          value={value.seoTitle}
          maxLength={70}
          onChange={(e) => onChange({ seoTitle: e.target.value })}
        />
        <p className="adm-help">{value.seoTitle.length}/70</p>
      </div>

      <div className="adm-field">
        <label className="adm-label" htmlFor={seoDescriptionId}>
          Descrição nos buscadores
        </label>
        <textarea
          id={seoDescriptionId}
          className="adm-textarea"
          value={value.seoDescription}
          maxLength={160}
          onChange={(e) => onChange({ seoDescription: e.target.value })}
        />
        <p className="adm-help">{value.seoDescription.length}/160</p>
      </div>
      </details>
    </div>
  );
}
