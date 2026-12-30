import { useState } from 'react';
import './ProfileHeader.css';

interface ProfileHeaderProps {
  displayName: string;
  bio: string;
  avatarUrl?: string | null;
  /** O dono preferiu a página sem foto nem iniciais. */
  semFoto?: boolean;
  /** Dentro de um celular de demonstração, o nome da loja não é o título da página. */
  demonstracao?: boolean;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('');
}

/** Cabeçalho de perfil: avatar com anel no acento, nome e bio. */
export function ProfileHeader({ displayName, bio, avatarUrl, semFoto = false, demonstracao = false }: ProfileHeaderProps) {
  const Nome = demonstracao ? 'div' : 'h1';
  // Se a imagem do avatar falhar (URL quebrada), cai para as iniciais.
  const [avatarFalhou, setAvatarFalhou] = useState(false);
  const mostraImagem = Boolean(avatarUrl) && !avatarFalhou;

  return (
    <header className="profile-header">
      {semFoto ? null : (
        <div className="profile-header__avatar">
          {mostraImagem ? (
            <img src={avatarUrl!} alt="" loading={demonstracao ? 'lazy' : undefined} onError={() => setAvatarFalhou(true)} />
          ) : (
            <span aria-hidden="true">{initials(displayName)}</span>
          )}
        </div>
      )}
      <Nome className="profile-header__name">{displayName}</Nome>
      {bio ? <p className="profile-header__bio">{bio}</p> : null}
    </header>
  );
}
