import { useMemo } from 'react';
import { motion } from 'motion/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { HorizontalLineDraw, STUDIO_EASE, useMotionCapabilities } from '../hooks/useMotionConfig';
import type { SiteSettings } from '../types/portfolio';
import { getActiveSocialLinks, SocialLinksBar } from './SocialLinksBar';

const FALLBACK_LINKS = [
  { id: 'nav-home', label: 'Home', sectionId: 'home', visible: true },
  { id: 'nav-about', label: 'About', sectionId: 'about', visible: true },
  { id: 'nav-services', label: 'Services', sectionId: 'services', visible: true },
  { id: 'nav-skills', label: 'Skills', sectionId: 'skills', visible: true },
  { id: 'nav-work', label: 'Work', sectionId: 'work', visible: true },
  { id: 'nav-contact', label: 'Contact', sectionId: 'contact', visible: true },
];

export function PublicFooter({ settings }: { settings: SiteSettings }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { reducedMotion } = useMotionCapabilities();
  const activeSocials = getActiveSocialLinks(settings.socialLinks);

  const navItems = useMemo(() => {
    const items = (settings.navigationItems || []).filter((i) => i.visible);
    return items.length > 0 ? items : FALLBACK_LINKS;
  }, [settings.navigationItems]);

  const handleLink = (id: string) => {
    if (location.pathname !== '/') {
      navigate(`/#${id}`);
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      }, 120);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <footer className="border-t border-[var(--svk-border)] bg-[var(--svk-surface)]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-16 pb-12">
        {/* Navigation + Social Columns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-10 pb-14">
            <div className="space-y-4">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--svk-accent)]">
                Navigation
              </p>
              <nav className="grid grid-cols-2 gap-y-3 gap-x-6">
                {navItems.map((item, idx) => (
                  <motion.a
                    key={item.id}
                    href={`/#${item.sectionId}`}
                    onClick={(e) => {
                      e.preventDefault();
                      handleLink(item.sectionId);
                    }}
                    data-cursor="link"
                    initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.45, delay: 0.1 + idx * 0.04, ease: STUDIO_EASE }}
                    className="text-sm text-[var(--svk-text)]/85 hover:text-[var(--svk-accent)] hover:translate-x-0.5 transition-[color,transform] duration-200 w-fit"
                  >
                    {item.label}
                  </motion.a>
                ))}
              </nav>
            </div>

            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.55, delay: 0.2, ease: STUDIO_EASE }}
              className="space-y-4"
            >
              {activeSocials.length > 0 && (
                <>
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--svk-accent)]">
                    Connect
                  </p>
                  <SocialLinksBar links={settings.socialLinks} />
                </>
              )}
              <div className="pt-2 space-y-1">
                <p className="font-mono-tabular text-xs text-[var(--svk-text)]/85">{settings.location}</p>
                <a
                  href={`mailto:${settings.email}`}
                  data-cursor="link"
                  className="block text-xs text-[var(--svk-muted)] hover:text-[var(--svk-accent)] transition-colors break-all"
                >
                  {settings.email}
                </a>
              </div>
            </motion.div>
        </div>

        <HorizontalLineDraw />

        <motion.div
          initial={reducedMotion ? false : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.55, delay: 0.25, ease: STUDIO_EASE }}
          className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[var(--svk-muted)]"
        >
          <p>© {new Date().getFullYear()} {settings.siteName}. All rights reserved.</p>
          <p>Nilambur · Kerala · India</p>
        </motion.div>
      </div>
    </footer>
  );
}
