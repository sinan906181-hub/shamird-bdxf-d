import {
  Dribbble,
  Facebook,
  Globe,
  Instagram,
  Linkedin,
  Palette,
  Pin,
  Youtube,
} from 'lucide-react';
import type { SocialLinks } from '../types/portfolio';
import { isSafeDisplayUrl } from '../utils/appearance';

interface SocialEntry {
  key: keyof SocialLinks;
  label: string;
  url: string;
}

function normalizeUrl(raw: string): string {
  const val = raw.trim();
  if (/^www\./i.test(val)) return `https://${val}`;
  return val;
}

export function getActiveSocialLinks(links: SocialLinks): SocialEntry[] {
  const map: Array<{ key: keyof SocialLinks; label: string }> = [
    { key: 'instagram', label: 'Instagram' },
    { key: 'behance', label: 'Behance' },
    { key: 'dribbble', label: 'Dribbble' },
    { key: 'linkedin', label: 'LinkedIn' },
    { key: 'youtube', label: 'YouTube' },
    { key: 'pinterest', label: 'Pinterest' },
    { key: 'facebook', label: 'Facebook' },
    { key: 'other', label: 'Portfolio' },
  ];

  return map
    .map((item) => ({ ...item, url: normalizeUrl(links[item.key] || '') }))
    .filter((item) => item.url.length > 0 && isSafeDisplayUrl(item.url));
}

function SocialIcon({ name }: { name: keyof SocialLinks }) {
  switch (name) {
    case 'instagram':
      return <Instagram className="w-4 h-4" />;
    case 'behance':
      return <Palette className="w-4 h-4" />;
    case 'dribbble':
      return <Dribbble className="w-4 h-4" />;
    case 'linkedin':
      return <Linkedin className="w-4 h-4" />;
    case 'youtube':
      return <Youtube className="w-4 h-4" />;
    case 'pinterest':
      return <Pin className="w-4 h-4" />;
    case 'facebook':
      return <Facebook className="w-4 h-4" />;
    default:
      return <Globe className="w-4 h-4" />;
  }
}

export function SocialLinksBar({
  links,
  showLabels = false,
}: {
  links: SocialLinks;
  showLabels?: boolean;
}) {
  const active = getActiveSocialLinks(links);
  if (active.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {active.map((item) => (
        <a
          key={item.key}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          title={item.label}
          data-cursor="link"
          className="group inline-flex items-center gap-2 min-h-[40px] px-3 border border-[var(--svk-border)] bg-[var(--svk-surface)] text-[var(--svk-text)] hover:-translate-y-0.5 hover:border-[var(--svk-accent)] hover:text-[var(--svk-accent)] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--svk-accent)]"
          style={{ borderRadius: 'var(--svk-btn-radius)' }}
        >
          <span className="w-6 h-6 rounded-full inline-flex items-center justify-center group-hover:bg-[var(--svk-accent)]/15 transition-colors duration-200">
            <SocialIcon name={item.key} />
          </span>
          {showLabels && <span className="text-xs font-medium whitespace-nowrap">{item.label}</span>}
        </a>
      ))}
    </div>
  );
}
