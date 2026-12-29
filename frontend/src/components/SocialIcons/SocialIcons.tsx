import type { SocialLink } from '../../types/page';
import { SiteIcon, socialIconMap } from './icons';
import './SocialIcons.css';

const labels: Record<string, string> = {
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  x: 'X (Twitter)',
  site: 'Site',
};

/** Linha discreta de ícones sociais. */
export function SocialIcons({ social }: { social: SocialLink[] }) {
  if (social.length === 0) return null;

  return (
    <nav className="social-icons" aria-label="Redes sociais">
      {social.map((item) => {
        const Icon = socialIconMap[item.platform] ?? SiteIcon;
        const label = labels[item.platform] ?? item.platform;
        return (
          <a
            key={item.platform + item.url}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="social-icons__link"
            aria-label={label}
            title={label}
          >
            <Icon />
          </a>
        );
      })}
    </nav>
  );
}
