import type { ReactNode } from 'react';
import type { RamoId } from '../../data/exemplos';

const N = '#141a3a';
const prateleira = <path d="M0 108h212v7H0z" fill="#fff" />;

/** O que cada negócio põe na vitrine. Área útil: 212 por 176. */
const VITRINES: Record<RamoId, ReactNode> = {
  cafe: (
    <>
      <path d="M46 0v22M106 0v14M166 0v22" stroke={N} strokeWidth="3" />
      <path d="M30 40a16 16 0 0 1 32 0ZM90 32a16 16 0 0 1 32 0ZM150 40a16 16 0 0 1 32 0Z" fill="#ffc933" />
      {prateleira}
      <path d="M22 78h30v14a15 15 0 0 1-30 0Z" fill="#fff" />
      <path d="M52 82h4a7 7 0 0 1 0 14h-5" fill="none" stroke="#fff" strokeWidth="5" />
      <path d="M78 104V88q0-10 24-10t24 10v16Z" fill="#e8a33d" />
      <path d="M78 90q0-12 24-12t24 12q-8 7-16 1-8 7-16 0-8 5-16-1Z" fill="#8a4a1b" />
      <path d="M148 66h34l4 42h-42Z" fill="#6b3f22" />
      <path d="M154 80h22v16h-22z" fill="#fff3d6" />
      <path d="M0 146h212v30H0z" fill="#1f6b4a" />
      <circle cx="30" cy="142" r="16" fill="#2f8f63" />
      <circle cx="58" cy="146" r="13" fill="#3aa876" />
      <circle cx="184" cy="144" r="15" fill="#2f8f63" />
      <path d="M84 146h54l-6 18H90Z" fill="#ffc2cf" />
    </>
  ),
  barbearia: (
    <>
      <rect x="22" y="14" width="78" height="86" rx="39" fill="#fff" />
      <rect x="28" y="20" width="66" height="74" rx="33" fill="#b9c6f5" />
      <path d="M40 78 76 34" stroke="#fff" strokeWidth="7" opacity=".7" />
      <rect x="166" y="16" width="26" height="86" rx="4" fill="#fff" />
      <path d="m166 40 26-20v16l-26 20ZM166 84l26-20v16l-26 20Z" fill="#d8352a" />
      <path d="m166 62 26-20v14l-26 20Z" fill="#2340e0" />
      <path d="M162 10h34v10h-34zM162 98h34v10h-34z" fill={N} />
      <path d="M96 52h40a8 8 0 0 1 8 8v44H90V60a8 8 0 0 1 6-8Z" fill="#b3261e" />
      <path d="M94 92h54a8 8 0 0 1 8 8v26H90v-26a8 8 0 0 1 4-8Z" fill="#d8352a" />
      <path d="M78 104h90v12H78z" fill={N} />
      <path d="M118 126h12v32h-12zM98 158h52v10H98z" fill={N} />
    </>
  ),
  manicure: (
    <>
      <path d="M50 84h8v24h-8z" fill="#fff" />
      <circle cx="54" cy="50" r="34" fill="#fff" />
      <circle cx="54" cy="50" r="27" fill="#f3e9ff" />
      {prateleira}
      {['#c2185b', '#ff5a3c', '#ffc933', '#7c4dff'].map((c, i) => (
        <g key={c} transform={`translate(${104 + i * 25} 0)`}>
          <path d="M4 58h10l2 20H2Z" fill={N} />
          <rect x="0" y="78" width="18" height="30" rx="4" fill={c} />
        </g>
      ))}
      <path d="M20 176v-26a16 16 0 0 1 16-16h56a16 16 0 0 1 16 16v26Z" fill="#c2185b" />
      <path d="M126 146h72v30h-72z" fill="#fff" />
      <path d="M140 146q0-16 12-16 4-12 14-6 14-4 14 10 10 2 8 12Z" fill="#ff8fb3" />
    </>
  ),
  confeitaria: (
    <>
      {prateleira}
      <path d="M20 104h66" stroke={N} strokeWidth="5" strokeLinecap="round" />
      <rect x="26" y="72" width="54" height="30" rx="3" fill="#ff8fa6" />
      <rect x="36" y="46" width="34" height="26" rx="3" fill="#fff4e0" />
      <path d="M26 78q7 10 13.5 0 7 10 13.5 0 7 10 13.5 0 7 10 13.5 0v-6H26Z" fill="#fff" />
      <path d="M53 46V32" stroke="#2340e0" strokeWidth="4" />
      <path d="M53 20q7 7 0 12-7-5 0-12Z" fill="#ffc933" />
      {[112, 146, 180].map((x) => (
        <g key={x}>
          <path d={`M${x - 14} 88h28l-4 20h-20Z`} fill="#b3261e" />
          <path d={`M${x - 16} 88q0-12 8-12 2-12 9-12t8 12q8 0 7 12Z`} fill="#fff4e0" />
          <circle cx={x + 1} cy="60" r="4.5" fill="#d8352a" />
        </g>
      ))}
      {[24, 52, 80, 108, 136, 164, 192].map((x) => (
        <circle key={x} cx={x} cy="142" r="11" fill="#4a2114" />
      ))}
      <path d="M0 150h212v26H0z" fill="#b3261e" />
    </>
  ),
  personal: (
    <>
      <path d="M0 150h212v26H0z" fill={N} />
      <circle cx="54" cy="56" r="34" fill="none" stroke={N} strokeWidth="10" />
      <path d="M54 0v24" stroke={N} strokeWidth="4" />
      <path d="M118 40v110M182 40v110" stroke="#fff" strokeWidth="6" />
      <path d="M104 40h92" stroke={N} strokeWidth="6" />
      <path d="M116 26h10v28h-10zM174 26h10v28h-10z" fill="#ff5a3c" />
      <path d="M106 32h9v16h-9zM185 32h9v16h-9z" fill="#ffc933" />
      <path d="M142 106q0-14 8-14t8 14" fill="none" stroke="#2340e0" strokeWidth="7" />
      <path d="M138 104h24a14 14 0 0 1 11 22l-6 24h-34l-6-24a14 14 0 0 1 11-22Z" fill="#2340e0" />
      <path d="M20 128h64v14H20z" fill="#2f8f63" />
      <path d="M20 142h64v8H20z" fill="#3aa876" />
    </>
  ),
  musica: (
    <>
      <path d="M0 148h212v28H0z" fill="#1b1440" />
      <path d="M34 0h28l-6 16H40ZM150 0h28l-6 16h-16Z" fill={N} />
      <path d="m40 16-30 132h76L56 16ZM156 16l-30 132h76L172 16Z" fill="#ffc933" opacity=".35" />
      <path d="M36 84h26v52H36zM92 84h26v52H92z" fill="#d8352a" />
      <path d="M62 84h30v52H62z" fill="#ffc933" />
      <path d="M69 84v52M77 84v52M85 84v52" stroke="#d8352a" strokeWidth="3" />
      <path d="M98 92h14M98 101h14M98 110h14M98 119h14M98 128h14" stroke="#fff" strokeWidth="3.5" />
      <path d="M170 74v72M152 148h36" stroke={N} strokeWidth="5" strokeLinecap="round" />
      <rect x="161" y="50" width="18" height="30" rx="9" fill={N} />
      <path d="M161 62h18" stroke="#ffc933" strokeWidth="3" />
    </>
  ),
};

export function VitrineDoRamo({ ramo }: { ramo: RamoId }) {
  return VITRINES[ramo];
}
