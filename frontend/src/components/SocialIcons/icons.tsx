import type { JSX } from 'react';
import { FaWhatsapp } from 'react-icons/fa6';

// Ícones sociais minimalistas, desenhados como traços simples (stroke),
// coerentes com a linha fina do Caule. Exceção: o WhatsApp usa o símbolo
// oficial (react-icons) — o desenho próprio não era reconhecível como a marca.

const common = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function InstagramIcon() {
  return (
    <svg {...common} aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function WhatsAppIcon() {
  return <FaWhatsapp size={18} aria-hidden="true" />;
}

export function TikTokIcon() {
  return (
    <svg {...common} aria-hidden="true">
      <path d="M13 3v10.8a3 3 0 1 1-2.4-2.94" />
      <path d="M13 3c.4 2.2 2 3.8 4.2 4.1" />
    </svg>
  );
}

export function YouTubeIcon() {
  return (
    <svg {...common} aria-hidden="true">
      <rect x="3" y="6" width="18" height="12" rx="3.5" />
      <path d="M10.5 9.7v4.6L14.7 12Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function XIcon() {
  return (
    <svg {...common} aria-hidden="true">
      <path d="M4.5 4.5 19.5 19.5" />
      <path d="M19.5 4.5 4.5 19.5" />
    </svg>
  );
}

export function SiteIcon() {
  return (
    <svg {...common} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.2 2.4 3.4 5.4 3.4 8.5s-1.2 6.1-3.4 8.5c-2.2-2.4-3.4-5.4-3.4-8.5S9.8 5.9 12 3.5Z" />
    </svg>
  );
}

export const socialIconMap: Record<string, () => JSX.Element> = {
  instagram: InstagramIcon,
  whatsapp: WhatsAppIcon,
  tiktok: TikTokIcon,
  youtube: YouTubeIcon,
  x: XIcon,
  site: SiteIcon,
};
