import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MagneticWrap, STUDIO_EASE, useMotionCapabilities } from '../hooks/useMotionConfig';
import type { SiteSettings } from '../types/portfolio';
import { isSafeDisplayUrl } from '../utils/appearance';

const FALLBACK_NAV_ITEMS = [
  { id: 'nav-home', label: 'Home', sectionId: 'home', visible: true },
  { id: 'nav-about', label: 'About', sectionId: 'about', visible: true },
  { id: 'nav-services', label: 'Services', sectionId: 'services', visible: true },
  { id: 'nav-skills', label: 'Skills', sectionId: 'skills', visible: true },
  { id: 'nav-work', label: 'Work', sectionId: 'work', visible: true },
  { id: 'nav-contact', label: 'Contact', sectionId: 'contact', visible: true },
];

export function PublicHeader({
  settings,
  introReady = true,
  introDelay = 0,
}: {
  settings: SiteSettings;
  introReady?: boolean;
  introDelay?: number;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('home');
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { reducedMotion, isMobile } = useMotionCapabilities();
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest > 36;
    if (next !== scrolled) setScrolled(next);
  });

  const navItems = useMemo(() => {
    const items = (settings.navigationItems || []).filter((item) => item.visible);
    return items.length > 0 ? items : FALLBACK_NAV_ITEMS;
  }, [settings.navigationItems]);

  useEffect(() => {
    if (location.pathname !== '/') {
      if (location.pathname.startsWith('/work')) {
        setActiveSection('work');
      } else {
        setActiveSection('');
      }
      return;
    }

    const sectionIds = navItems.map((i) => i.sectionId);
    let rafId = 0;

    const updateActiveOnScroll = () => {
      rafId = 0;
      const scrollTop = window.scrollY;
      const viewportHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;

      if (scrollTop + viewportHeight >= docHeight - 80 && sectionIds.length > 0) {
        const last = sectionIds[sectionIds.length - 1];
        setActiveSection((prev) => (prev === last ? prev : last));
        return;
      }

      const probeY = scrollTop + viewportHeight * 0.32;
      let current = sectionIds[0] || 'home';

      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.offsetTop <= probeY) {
          current = id;
        }
      }

      setActiveSection((prev) => (prev === current ? prev : current));
    };

    const onScrollOrResize = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateActiveOnScroll);
    };

    updateActiveOnScroll();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [location.pathname, navItems]);

  const handleNavClick = (sectionId: string) => {
    setMobileOpen(false);
    setActiveSection(sectionId);
    if (location.pathname !== '/') {
      navigate(`/#${sectionId}`);
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      }, 120);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const baseDelay = reducedMotion ? 0 : introDelay;

  return (
    <motion.header
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
      animate={introReady ? { opacity: 1, y: 0 } : { opacity: 0, y: -8 }}
      transition={{ duration: reducedMotion ? 0.2 : 0.5, delay: baseDelay, ease: STUDIO_EASE }}
      className={`sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-300 ${
        scrolled
          ? 'border-[var(--svk-border)] bg-[var(--svk-bg)]/94 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]'
          : 'border-[var(--svk-border)]/80 bg-[var(--svk-bg)]/80 backdrop-blur-md'
      }`}
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 sm:h-[68px] flex items-center justify-between gap-8">
        {/* Zone 1: Studio Wordmark */}
        <motion.a
          href="/#home"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('home');
          }}
          data-cursor="link"
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={introReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
          transition={{ duration: 0.45, delay: baseDelay + 0.04, ease: STUDIO_EASE }}
          className="inline-flex items-center gap-2.5 font-editorial text-lg font-extrabold tracking-tight text-[var(--svk-text)] whitespace-nowrap shrink-0 hover:text-[var(--svk-accent)] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--svk-accent)]"
        >
          {settings.logoUrl && isSafeDisplayUrl(settings.logoUrl) && (
            <img
              src={settings.logoUrl}
              alt={settings.siteName}
              referrerPolicy="no-referrer"
              className="w-6 h-6 object-contain"
            />
          )}
          <span className="uppercase">{settings.siteName}</span>
        </motion.a>

        {/* Zone 2: Single-line Nav Links with Sliding Mint Underline */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-xs font-mono-tabular uppercase tracking-[0.14em]">
          {navItems.map((item, idx) => {
            const isActive = activeSection === item.sectionId;
            return (
              <motion.a
                key={item.id}
                href={`/#${item.sectionId}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.sectionId);
                }}
                data-cursor="link"
                aria-current={isActive ? 'location' : undefined}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={introReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
                transition={{
                  duration: 0.42,
                  delay: baseDelay + 0.06 + idx * 0.04,
                  ease: STUDIO_EASE,
                }}
                className={`group relative py-1.5 transition-[color,opacity,transform] duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--svk-accent)] ${
                  isActive
                    ? 'text-[var(--svk-accent)] font-semibold'
                    : 'text-[#FFFFFF]/80 hover:text-[#FFFFFF] hover:-translate-y-[1px]'
                }`}
              >
                <span>{item.label}</span>
                {isActive ? (
                  <motion.span
                    layoutId="headerNavUnderline"
                    transition={{ duration: 0.35, ease: STUDIO_EASE }}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 right-0 bottom-0 h-[1.5px] bg-[var(--svk-accent)] shadow-[0_0_10px_rgba(0,246,172,0.65)]"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 right-0 bottom-0 h-[1.5px] bg-[var(--svk-accent)]/60 scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  />
                )}
              </motion.a>
            );
          })}
        </nav>

        {/* Zone 3: Magnetic Primary CTA + Mobile trigger */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
          animate={introReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.45, delay: baseDelay + (isMobile ? 0.08 : 0.28), ease: STUDIO_EASE }}
          className="flex items-center gap-3 shrink-0"
        >
          <MagneticWrap strength={4} className="hidden sm:inline-block">
            <button
              type="button"
              onClick={() => handleNavClick('contact')}
              data-cursor="button"
              className="group inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] bg-[var(--svk-accent)] text-[var(--svk-accent-ink)] hover:bg-[var(--svk-accent-2)] hover:scale-[1.02] hover:-translate-y-[2px] active:scale-[0.98] shadow-[0_0_16px_rgba(0,246,172,0.16)] hover:shadow-[0_0_24px_rgba(0,246,172,0.32)] transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--svk-accent)]"
              style={{ borderRadius: 'var(--svk-btn-radius)' }}
            >
              <span>Let&apos;s Work</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform duration-200" />
            </button>
          </MagneticWrap>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 border border-[var(--svk-border)] bg-[var(--svk-surface)] text-[var(--svk-text)] cursor-pointer"
            style={{ borderRadius: 'var(--svk-btn-radius)' }}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </motion.div>
      </div>

      {/* Smooth Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: STUDIO_EASE }}
            className="md:hidden border-t border-[var(--svk-border)] bg-[var(--svk-bg)] px-5 py-6"
          >
            <nav aria-label="Mobile Primary" className="flex flex-col gap-1">
              {navItems.map((item, idx) => {
                const isActive = activeSection === item.sectionId;
                return (
                  <motion.a
                    key={item.id}
                    href={`/#${item.sectionId}`}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item.sectionId);
                    }}
                    aria-current={isActive ? 'location' : undefined}
                    initial={reducedMotion ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.24, delay: idx * 0.03, ease: STUDIO_EASE }}
                    className={`py-3 px-3 text-sm font-mono-tabular uppercase tracking-[0.14em] border-b border-[var(--svk-border)]/60 transition-colors flex items-center justify-between ${
                      isActive
                        ? 'text-[var(--svk-accent)]'
                        : 'text-[var(--svk-text)] hover:text-[var(--svk-accent)]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="text-[10px] text-[var(--svk-muted)]">{String(idx + 1).padStart(2, '0')}</span>
                  </motion.a>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={() => handleNavClick('contact')}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 text-xs font-semibold uppercase tracking-[0.14em] bg-[var(--svk-accent)] text-[var(--svk-accent-ink)] hover:bg-[var(--svk-accent-2)] shadow-[0_0_16px_rgba(0,246,172,0.16)] transition-all cursor-pointer"
              style={{ borderRadius: 'var(--svk-btn-radius)' }}
            >
              <span>Let&apos;s Work</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
