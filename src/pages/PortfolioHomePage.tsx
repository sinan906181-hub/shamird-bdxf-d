import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Eye,
  Mail,
  MapPin,
  Phone,
  Send,
  X,
} from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { Link } from 'react-router-dom';
import { CinematicIntro } from '../components/CinematicIntro';
import { DynamicIcon } from '../components/DynamicIcon';
import { ProjectVisual } from '../components/ProjectVisual';
import { PublicFooter } from '../components/PublicFooter';
import { PublicHeader } from '../components/PublicHeader';
import { getActiveSocialLinks, SocialLinksBar } from '../components/SocialLinksBar';
import {
  AnimatedCounter,
  ClipRevealHeading,
  CornerFrameDraw,
  CursorShiftHeading,
  ExhibitionDistortionFrame,
  GiantBgWord,
  HorizontalLineDraw,
  ImageMaskReveal,
  MaskedLineReveal,
  MagneticWrap,
  RevealBlock,
  STUDIO_EASE,
  WordSplitReveal,
  useMotionCapabilities,
} from '../hooks/useMotionConfig';
import type { Project, PublicPortfolioData } from '../types/portfolio';
import { isSafeDisplayUrl } from '../utils/appearance';

const PROJECT_FILTER_CATEGORIES = ['All', 'Branding', 'Poster', 'Logo', 'Video', 'Motion', 'Print', 'UI', 'Other'] as const;

let introPlayedOnCurrentLoad = false;

export function PortfolioHomePage({ data }: { data: PublicPortfolioData }) {
  const { settings, projects, services, skills } = data;
  const { reducedMotion, isMobile, isFinePointer } = useMotionCapabilities();

  const [isRepeatVisit] = useState<boolean>(() => introPlayedOnCurrentLoad);
  const [showIntro, setShowIntro] = useState<boolean>(() => !introPlayedOnCurrentLoad);
  const [introRevealing, setIntroRevealing] = useState<boolean>(() => introPlayedOnCurrentLoad);

  const handleIntroTransitionStart = useCallback(() => {
    setIntroRevealing(true);
  }, []);

  const handleIntroComplete = useCallback(() => {
    introPlayedOnCurrentLoad = true;
    setIntroRevealing(true);
    setShowIntro(false);
  }, []);

  // Hard safety net: homepage is guaranteed visible even if intro timers/animations fail
  useEffect(() => {
    if (!showIntro || typeof window === 'undefined') return;
    const failsafe = window.setTimeout(() => {
      introPlayedOnCurrentLoad = true;
      setIntroRevealing(true);
      setShowIntro(false);
    }, 3800);
    return () => window.clearTimeout(failsafe);
  }, [showIntro]);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSkillCategory, setSelectedSkillCategory] = useState<string>('All');
  const [expandedServiceId, setExpandedServiceId] = useState<string | null>(null);
  const [lightboxProject, setLightboxProject] = useState<Project | null>(null);

  // Desktop-only subtle cursor-reactive ambient spotlight inside Hero
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(42);
  const smoothPointerX = useSpring(pointerX, { stiffness: 120, damping: 28 });
  const smoothPointerY = useSpring(pointerY, { stiffness: 120, damping: 28 });
  const heroSpotlightBg = useMotionTemplate`radial-gradient(640px circle at ${smoothPointerX}% ${smoothPointerY}%, rgba(0, 246, 172, 0.085), rgba(0, 246, 172, 0.02) 40%, transparent 72%)`;
  const allowCursorGlow = !reducedMotion && !isMobile && isFinePointer;

  const handleHeroPointerMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!allowCursorGlow) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX.set(((e.clientX - rect.left) / rect.width) * 100);
    pointerY.set(((e.clientY - rect.top) / rect.height) * 100);
  };

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [submittingContact, setSubmittingContact] = useState(false);
  const [contactSuccess, setContactSuccess] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);
  const [sentTick, setSentTick] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Scroll parallax refs (desktop/tablet non-reduced-motion)
  const heroSectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const heroTextY = useTransform(heroProgress, [0, 1], [0, -12]);
  const heroImageY = useTransform(heroProgress, [0, 1], [0, 14]);

  const aboutSectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress: aboutProgress } = useScroll({
    target: aboutSectionRef,
    offset: ['start end', 'end start'],
  });
  const aboutImageScale = useTransform(aboutProgress, [0, 0.5, 1], [1.06, 1.01, 1]);

  useEffect(() => {
    if (!lightboxProject) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxProject(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxProject]);

  const activeSocials = useMemo(() => getActiveSocialLinks(settings.socialLinks), [settings.socialLinks]);

  const availableCategories = useMemo(() => {
    const used = new Set(projects.map((p) => p.category));
    return PROJECT_FILTER_CATEGORIES.filter((cat) => cat === 'All' || used.has(cat));
  }, [projects]);

  const filteredProjects = useMemo(() => {
    if (selectedCategory === 'All') return projects;
    return projects.filter((p) => p.category === selectedCategory);
  }, [projects, selectedCategory]);

  const availableSkillCategories = useMemo(() => {
    const seen = new Set<string>();
    const cats = ['All'];
    for (const sk of skills) {
      const cat = (sk.category || '').trim();
      if (cat && !seen.has(cat)) {
        seen.add(cat);
        cats.push(cat);
      }
    }
    return cats;
  }, [skills]);

  const filteredSkills = useMemo(() => {
    if (selectedSkillCategory === 'All') return skills;
    return skills.filter((s) => s.category === selectedSkillCategory);
  }, [skills, selectedSkillCategory]);

  const handleLearnMoreService = (serviceTitle: string, url: string) => {
    if (url && url !== '#contact' && !url.startsWith('#') && isSafeDisplayUrl(url)) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    setContactSubject(`Inquiry: ${serviceTitle}`);
    document.getElementById('contact')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setContactSuccess(null);
    setSentTick(false);
    setSubmittingContact(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          subject: contactSubject,
          message: contactMessage,
          website: honeypot,
        }),
      });
      const isJson = (res.headers.get('content-type') || '').includes('application/json');
      const payload = isJson ? ((await res.json()) as { error?: string; message?: string }) : {};
      if (!res.ok) {
        setContactError(payload.error || 'Could not send message. Please check your details.');
      } else {
        setContactSuccess(payload.message || 'Your message has been sent.');
        setSentTick(true);
        setContactName('');
        setContactEmail('');
        setContactSubject('');
        setContactMessage('');
        setTimeout(() => setSentTick(false), 4500);
      }
    } catch {
      setContactError('Network error while sending message. Please try again.');
    } finally {
      setSubmittingContact(false);
    }
  };

  const heroTextDelay = reducedMotion || isRepeatVisit ? 0.04 : isMobile ? 0.08 : 0.14;
  const heroImgDelay = reducedMotion || isRepeatVisit ? 0.08 : isMobile ? 0.18 : 0.42;
  const headerDelay = reducedMotion || isRepeatVisit ? 0.06 : isMobile ? 0.16 : 0.36;

  const enableParallax = !reducedMotion && !isMobile;

  return (
    <div className="min-h-screen bg-[var(--svk-bg)] text-[var(--svk-text)] overflow-x-clip">
      {showIntro && (
        <CinematicIntro
          heroImage={settings.heroImage}
          heroHeading={settings.heroHeading}
          tagline={settings.tagline}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          isRepeatVisit={isRepeatVisit}
          onTransitionStart={handleIntroTransitionStart}
          onComplete={handleIntroComplete}
        />
      )}

      <PublicHeader settings={settings} introReady={introRevealing} introDelay={headerDelay} />

      <main>
        {/* ==================== 1. EDITORIAL STUDIO HERO ==================== */}
        <section
          ref={heroSectionRef}
          id="home"
          onMouseMove={allowCursorGlow ? handleHeroPointerMove : undefined}
          className="relative overflow-hidden border-b border-[var(--svk-border)] min-h-[calc(100vh-72px)] flex flex-col justify-between"
        >
          {/* Slow Ambient Architectural Grid Canvas */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 opacity-75 ${
              reducedMotion ? 'bg-editorial-grid' : 'bg-editorial-grid-animated'
            }`}
          />

          {/* Soft Ambient Mint Depth + Desktop Cursor-Reactive Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 74% 48%, rgba(0,246,172,0.045) 0%, rgba(2,2,2,0) 56%)',
            }}
          />
          {allowCursorGlow && (
            <motion.div
              aria-hidden="true"
              style={{ background: heroSpotlightBg }}
              className="pointer-events-none absolute inset-0"
            />
          )}

          {/* Subtle Oversized Background Typography */}
          <GiantBgWord
            word="SHAMIR"
            direction={1}
            className="absolute inset-x-0 top-8 sm:top-4 z-0 text-[20vw] sm:text-[15vw]"
          />

          <div className="relative z-10 w-full max-w-[1200px] mx-auto px-5 sm:px-8 pt-6 pb-5 sm:pt-7 sm:pb-6 lg:pt-8 lg:pb-6 flex-1 flex flex-col justify-between">
            {/* 1. Hero Top Information Strip */}
            <motion.div
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
              animate={introRevealing ? { opacity: 1, clipPath: 'inset(0 0% 0 0)' } : { opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
              transition={{ duration: 0.52, delay: heroTextDelay, ease: STUDIO_EASE }}
              className="mb-8 lg:mb-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 font-mono-tabular text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[var(--svk-muted)]"
            >
              <span>BRAND IDENTITY • POSTERS • VISUAL DESIGN</span>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--svk-accent)]/55 bg-[var(--svk-surface)] text-[10px] font-semibold tracking-[0.16em] text-[var(--svk-accent)]">
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[var(--svk-accent)] animate-pulse" />
                <span>{(settings.heroBadge || 'Available for Freelance').toUpperCase()}</span>
              </span>
            </motion.div>

            {/* Two-Column Editorial Hero Composition */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center my-auto">
              {/* Left Column: Staggered Order 2 -> 6 */}
              <motion.div
                style={enableParallax ? { y: heroTextY } : undefined}
                className="lg:col-span-7 flex flex-col items-start lg:border-r lg:border-[var(--svk-border)] lg:pr-10"
              >
                {/* 2. Section Label */}
                <motion.p
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                  animate={introRevealing ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                  transition={{ duration: 0.45, delay: heroTextDelay + 0.06, ease: STUDIO_EASE }}
                  className="font-mono-tabular text-[11px] sm:text-xs uppercase tracking-[0.22em] text-[var(--svk-muted)] mb-4"
                >
                  <span className="text-[var(--svk-accent)] font-semibold">01</span> // VISUAL STUDIO • KERALA, IN
                </motion.p>

                {/* 3. Main Name: Clean Line-by-Line Mask Reveal */}
                <CursorShiftHeading strength={2} className="w-full">
                  <h1 className="font-editorial not-italic font-extrabold tracking-[-0.03em]">
                    <span className="block text-[clamp(2.2rem,6.8vw,3.15rem)] md:text-[clamp(2.9rem,5vw,3.75rem)] lg:text-[clamp(3.25rem,4.4vw,4.15rem)] leading-[0.96] tracking-[-0.03em] text-[#FFFFFF]">
                      <MaskedLineReveal trigger="controlled" active={introRevealing} delay={heroTextDelay + 0.12}>
                        <span>Hey, I&apos;m</span>
                      </MaskedLineReveal>
                    </span>
                    <span className="block mt-1.5 text-[clamp(2.65rem,8.8vw,3.9rem)] md:text-[clamp(3.55rem,6.2vw,4.65rem)] lg:text-[clamp(4rem,5.4vw,5.25rem)] leading-[0.94] uppercase tracking-[-0.03em] text-[var(--svk-accent)] whitespace-nowrap">
                      <MaskedLineReveal trigger="controlled" active={introRevealing} delay={heroTextDelay + 0.2}>
                        <span>{(settings.heroHeading || 'SHAMIR VK').toUpperCase()}</span>
                      </MaskedLineReveal>
                    </span>
                  </h1>
                </CursorShiftHeading>

                {/* 4. Introduction & 5. Focus/Role */}
                <div className="mt-6 space-y-2">
                  <motion.p
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                    animate={introRevealing ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                    transition={{ duration: 0.48, delay: heroTextDelay + 0.28, ease: STUDIO_EASE }}
                    className="font-mono-tabular text-xs sm:text-[13px] uppercase tracking-[0.18em] text-[#FFFFFF] font-medium"
                  >
                    <span className="text-[var(--svk-accent)] mr-2">+</span>
                    {(settings.heroRole || 'VISUAL IDENTITIES BUILT TO REMEMBER.').toUpperCase()}
                  </motion.p>

                  <motion.p
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                    animate={introRevealing ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                    transition={{ duration: 0.48, delay: heroTextDelay + 0.34, ease: STUDIO_EASE }}
                    className="font-mono-tabular text-xs sm:text-sm tracking-[0.02em] text-[var(--svk-muted)]"
                  >
                    Focus:{' '}
                    <span className="text-[#FFFFFF] font-medium">
                      {settings.tagline || 'Graphic Designer & Visual Creator'}
                    </span>
                  </motion.p>
                </div>

                {/* 6. Primary + Secondary CTAs */}
                <motion.div
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                  animate={introRevealing ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                  transition={{ duration: 0.5, delay: heroTextDelay + 0.42, ease: STUDIO_EASE }}
                  className="mt-7 sm:mt-8 flex flex-wrap items-center gap-4"
                >
                  <MagneticWrap strength={3}>
                    <button
                      type="button"
                      data-cursor="button"
                      onClick={() =>
                        document.getElementById('contact')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' })
                      }
                      className="group inline-flex items-center gap-2 px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] bg-[var(--svk-accent)] text-[#020202] hover:bg-[var(--svk-accent-2)] hover:-translate-y-[2px] hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_18px_rgba(0,246,172,0.18)] hover:shadow-[0_0_28px_rgba(0,246,172,0.38)] transition-[transform,background-color,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer whitespace-nowrap"
                      style={{ borderRadius: 'var(--svk-btn-radius)' }}
                    >
                      <span>HIRE ME</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-200" />
                    </button>
                  </MagneticWrap>

                  <a
                    href="#work"
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById('work')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
                    }}
                    data-cursor="link"
                    className="group inline-flex items-center gap-2 px-4 py-3 border border-[var(--svk-border)] hover:border-[var(--svk-accent)]/70 bg-transparent hover:bg-[var(--svk-accent)]/8 hover:scale-[1.02] active:scale-[0.98] font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#FFFFFF] hover:text-[var(--svk-accent)] transition-[transform,background-color,border-color,color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] whitespace-nowrap"
                    style={{ borderRadius: 'var(--svk-btn-radius)' }}
                  >
                    <span>SELECTED WORK</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[var(--svk-accent)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200" />
                  </a>
                </motion.div>
              </motion.div>

              {/* 7. Right Column: Profile Card with Slide + Mask + Scale Entrance & Tilt Hover */}
              <motion.div
                style={enableParallax ? { y: heroImageY } : undefined}
                className="lg:col-span-5"
              >
                <motion.div
                  initial={
                    reducedMotion
                      ? { opacity: 1 }
                      : {
                          opacity: 0,
                          x: 32,
                          scale: 1.04,
                          clipPath: 'inset(0% 0% 0% 10%)',
                        }
                  }
                  animate={
                    introRevealing
                      ? {
                          opacity: 1,
                          x: 0,
                          scale: 1,
                          clipPath: 'inset(0% 0% 0% 0%)',
                        }
                      : { opacity: 0, x: 32, scale: 1.04, clipPath: 'inset(0% 0% 0% 10%)' }
                  }
                  transition={{ duration: 0.78, delay: heroImgDelay, ease: STUDIO_EASE }}
                  className="w-full max-w-[350px] sm:max-w-[385px] lg:max-w-[410px] mx-auto lg:ml-auto"
                >
                  <ExhibitionDistortionFrame tilt>
                    <motion.div
                      animate={
                        !reducedMotion && introRevealing
                          ? { y: [0, -5, 0] }
                          : undefined
                      }
                      transition={
                        !reducedMotion && introRevealing
                          ? { duration: 6.5, repeat: Infinity, ease: 'easeInOut' }
                          : undefined
                      }
                      data-cursor="explore"
                      className="group relative p-2 bg-[#0B0B0B] border border-[var(--svk-accent)]/60 hover:border-[var(--svk-accent)] shadow-[0_0_28px_rgba(0,246,172,0.12)] hover:shadow-[0_0_44px_rgba(0,246,172,0.28)] transition-[border-color,box-shadow] duration-300"
                      style={{ borderRadius: 'var(--svk-radius)' }}
                    >
                      {!reducedMotion && (
                        <motion.div
                          aria-hidden="true"
                          animate={{ opacity: [0.22, 0.52, 0.22] }}
                          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                          className="pointer-events-none absolute -inset-[1px] -z-10 blur-md bg-[var(--svk-accent)]/18 group-hover:bg-[var(--svk-accent)]/30 transition-colors duration-300"
                          style={{ borderRadius: 'var(--svk-radius)' }}
                        />
                      )}
                      <div
                        className="relative h-[410px] sm:h-[465px] lg:h-[505px] overflow-hidden bg-[var(--svk-surface)]"
                        style={{ borderRadius: 'calc(var(--svk-radius) - 2px)' }}
                      >
                        <CornerFrameDraw controlled active={introRevealing} delay={heroImgDelay + 0.22} />
                        <div className="w-full h-full">
                          <ProjectVisual
                            src={settings.heroImage}
                            alt="Shamir VK — Graphic Designer & Visual Creator"
                            title="Shamir VK"
                            subtitle={settings.heroRole}
                            className="object-top transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                            priority
                          />
                        </div>
                        {/* Dark cinematic treatment + subtle edge mint tint */}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#020202]/92 via-[#020202]/18 to-transparent shadow-[inset_0_0_48px_rgba(0,246,172,0.08)]" />

                        {/* Top-Right Location Badge Reacts on Hover */}
                        <div className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#020202]/85 border border-[var(--svk-accent)]/40 group-hover:border-[var(--svk-accent)] group-hover:-translate-y-0.5 backdrop-blur-sm font-mono-tabular text-[9px] uppercase tracking-[0.16em] text-[#FFFFFF] transition-[transform,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
                          <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[var(--svk-accent)] animate-pulse" />
                          <span>KERALA, IN</span>
                        </div>

                        {/* Bottom Portfolio ID Card Metadata Slides Gently on Hover */}
                        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1">
                          <div>
                            <p className="font-mono-tabular text-[9px] uppercase tracking-[0.2em] text-[var(--svk-accent)]">
                              PORTFOLIO &apos;26
                            </p>
                            <p className="font-editorial text-sm sm:text-base font-extrabold uppercase tracking-tight text-[#FFFFFF] mt-0.5">
                              GRAPHIC DESIGNER
                            </p>
                          </div>
                          <span className="font-mono-tabular text-[9px] uppercase tracking-[0.16em] text-[#FFFFFF]/80 group-hover:text-[var(--svk-accent)] transition-colors duration-300">
                            NILAMBUR
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  </ExhibitionDistortionFrame>
                </motion.div>
              </motion.div>
            </div>

            {/* Bottom Navigation & Scroll Transition Strip */}
            <motion.div
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={introRevealing ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
              transition={{ duration: 0.5, delay: heroTextDelay + 0.44, ease: STUDIO_EASE }}
              className="mt-7 lg:mt-8 pt-4 border-t border-[var(--svk-border)] flex items-center justify-between gap-4 font-mono-tabular text-[10px] sm:text-[11px] uppercase tracking-[0.2em]"
            >
              <a
                href="#about"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('about')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
                }}
                data-cursor="link"
                className="text-[var(--svk-muted)] hover:text-[var(--svk-accent)] transition-colors whitespace-nowrap"
              >
                <span className="text-[var(--svk-accent)]">#02</span> // ABOUT
              </a>

              <a
                href="#about"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('about')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
                }}
                data-cursor="link"
                className="inline-flex items-center gap-2 text-[var(--svk-muted)] hover:text-[var(--svk-accent)] transition-colors whitespace-nowrap"
              >
                <span className={!reducedMotion ? 'animate-pulse text-[var(--svk-accent)]' : 'text-[var(--svk-accent)]'}>
                  •
                </span>
                <span>SCROLL</span>
                {reducedMotion ? (
                  <ArrowDown className="w-3 h-3 text-[var(--svk-accent)]" />
                ) : (
                  <motion.span
                    animate={{ y: [0, 3, 0] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="inline-flex text-[var(--svk-accent)]"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </motion.span>
                )}
              </a>

              <a
                href="#services"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('services')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
                }}
                data-cursor="link"
                className="inline-flex items-center gap-1.5 text-[#FFFFFF] hover:text-[var(--svk-accent)] transition-colors whitespace-nowrap"
              >
                <span>SERVICES</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--svk-accent)]" />
              </a>
            </motion.div>
          </div>
        </section>

        {/* ==================== 2. ABOUT SECTION ==================== */}
        <section ref={aboutSectionRef} id="about" className="relative overflow-hidden py-24 sm:py-32 border-b border-[var(--svk-border)]">
          <GiantBgWord
            word="CREATE."
            direction={-1}
            className="absolute inset-x-0 top-10 z-0 text-[18vw] sm:text-[15vw]"
          />

          <div className="relative z-10 max-w-[1200px] mx-auto px-5 sm:px-8">
            {/* Editorial Header Stack: LABEL -> MEDIUM-LARGE HEADING -> GENEROUS WHITESPACE */}
            <div className="pb-10 mb-14 sm:mb-18 border-b border-[var(--svk-border)]">
              <RevealBlock distance={12} delay={0}>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] mb-5">
                  <span className="text-[var(--svk-accent)]">01</span>{' '}
                  <span className="text-[var(--svk-muted)]">/ ABOUT • BASED IN KERALA</span>
                </p>
              </RevealBlock>

              <ClipRevealHeading direction="left" delay={0.08}>
                <h2 className="font-editorial text-[clamp(2.625rem,4.5vw,3.25rem)] md:text-[clamp(3.5rem,6.2vw,4.5rem)] lg:text-[clamp(4.5rem,6.2vw,6rem)] leading-[0.94] font-extrabold uppercase tracking-[-0.03em] text-[var(--svk-text)]">
                  WHAT I{' '}
                  <motion.span
                    initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 'some' }}
                    transition={{ duration: 0.55, delay: 0.22, ease: STUDIO_EASE }}
                    className="inline-block text-[var(--svk-accent)]"
                  >
                    CREATE.
                  </motion.span>
                </h2>
              </ClipRevealHeading>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-stretch">
              {/* Featured Image Area */}
              <div className="lg:col-span-5 lg:border-r lg:border-[var(--svk-border)] lg:pr-12">
                <ImageMaskReveal delay={0.1} className="h-[360px] sm:h-[420px] lg:h-full lg:min-h-[400px]">
                  <div
                    data-cursor="image"
                    className="group relative h-full overflow-hidden border border-[var(--svk-accent)]/35 hover:border-[var(--svk-accent)] hover:shadow-[0_0_28px_rgba(0,246,172,0.16)] transition-[border-color,box-shadow] duration-300 bg-[var(--svk-surface)]"
                    style={{ borderRadius: 'var(--svk-radius)' }}
                  >
                    <CornerFrameDraw delay={0.18} />
                    <motion.div
                      style={enableParallax ? { scale: aboutImageScale } : undefined}
                      className="w-full h-full"
                    >
                      <ProjectVisual
                        src={settings.aboutImage}
                        alt="Shamir VK Studio Portrait"
                        title="Shamir VK"
                        subtitle={settings.location}
                        className="object-[50%_72%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                      />
                    </motion.div>
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#020202]/85 to-transparent flex items-center justify-between translate-y-1 opacity-85 group-hover:translate-y-0 group-hover:opacity-100 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
                      <span className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[var(--svk-accent)]">
                        {settings.heroHeading || 'SHAMIR VK'}
                      </span>
                      <span className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#FFFFFF]/80">
                        KERALA, IN
                      </span>
                    </div>
                  </div>
                </ImageMaskReveal>
              </div>

              {/* Supporting Content aligned to strong left-side grid */}
              <div className="lg:col-span-7 flex flex-col justify-between">
                <div>
                  <h3 className="font-editorial text-2xl sm:text-3xl leading-[1.08] font-extrabold uppercase tracking-[-0.02em] text-[var(--svk-text)] [text-wrap:balance]">
                    <WordSplitReveal text={settings.aboutStatement} delay={0.12} stagger={0.04} />
                  </h3>

                  <div className="mt-7 space-y-4 text-base sm:text-lg leading-relaxed text-[var(--svk-muted)] max-w-2xl">
                    <RevealBlock delay={0.2} distance={14}>
                      <p className="text-[var(--svk-text)]/90 font-medium">{settings.aboutBody1}</p>
                    </RevealBlock>
                    {settings.aboutBody2 && (
                      <RevealBlock delay={0.26} distance={14}>
                        <p>{settings.aboutBody2}</p>
                      </RevealBlock>
                    )}
                  </div>

                  {/* Core Disciplines & Tools */}
                  <RevealBlock delay={0.3} distance={14} className="mt-8 pt-6 border-t border-[var(--svk-border)]">
                    <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--svk-muted)] mb-3">
                      Core Disciplines &amp; Tools
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono-tabular text-xs uppercase tracking-[0.1em] text-[var(--svk-text)]">
                      {settings.aboutTools.map((tool, idx) => (
                        <span key={tool} className="inline-flex items-center gap-3">
                          <span>{tool}</span>
                          {idx < settings.aboutTools.length - 1 && (
                            <span aria-hidden="true" className="text-[var(--svk-accent)]">
                              /
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </RevealBlock>
                </div>

                {/* 4-Column Statistics with Animated Counters */}
                <div className="mt-10 pt-8 border-t border-[var(--svk-border)] grid grid-cols-2 sm:grid-cols-4 gap-6">
                  {settings.aboutStats.map((stat, idx) => (
                    <RevealBlock key={stat.label} delay={0.06 * idx} distance={14}>
                      <p className="font-editorial text-4xl sm:text-5xl font-extrabold text-[var(--svk-text)] tabular-nums">
                        <AnimatedCounter value={stat.value} />
                      </p>
                      <p className="mt-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[var(--svk-muted)]">
                        {stat.label}
                      </p>
                    </RevealBlock>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 3. SERVICES SECTION ==================== */}
        <section id="services" className="relative overflow-hidden py-24 sm:py-32 border-b border-[var(--svk-border)]">
          <GiantBgWord
            word="BUILD."
            direction={1}
            className="absolute inset-x-0 top-10 z-0 text-[18vw] sm:text-[15vw]"
          />

          <div className="relative z-10 max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-16">
              <div>
                <RevealBlock distance={12} delay={0}>
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] mb-5">
                    <span className="text-[var(--svk-accent)]">02</span>{' '}
                    <span className="text-[var(--svk-muted)]">/ SERVICES • CREATIVE DIRECTION</span>
                  </p>
                </RevealBlock>
                <ClipRevealHeading direction="left" delay={0.08}>
                  <h2 className="font-editorial text-[clamp(2.625rem,4.5vw,3.25rem)] md:text-[clamp(3.5rem,6.2vw,4.5rem)] lg:text-[clamp(4.5rem,6.2vw,6rem)] leading-[0.94] font-extrabold uppercase tracking-[-0.03em] text-[var(--svk-text)]">
                    WHAT I{' '}
                    <motion.span
                      initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 'some' }}
                      transition={{ duration: 0.55, delay: 0.22, ease: STUDIO_EASE }}
                      className="inline-block text-[var(--svk-accent)]"
                    >
                      BUILD.
                    </motion.span>
                  </h2>
                </ClipRevealHeading>
              </div>

              <RevealBlock delay={0.2} distance={14} className="max-w-sm">
                <p className="text-sm sm:text-base leading-relaxed text-[var(--svk-muted)]">
                  Focused visual disciplines crafted to make brands and campaigns unmistakable.
                </p>
              </RevealBlock>
            </div>

            <div className="border-t border-[var(--svk-border)] divide-y divide-[var(--svk-border)]">
              {services.map((srv, idx) => {
                const isExpanded = expandedServiceId === srv.id;
                const previewProject = projects[idx % Math.max(1, projects.length)];
                return (
                  <motion.article
                    key={srv.id}
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: isMobile ? 14 : 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.18 }}
                    transition={{
                      duration: isMobile ? 0.42 : 0.6,
                      delay: idx * (isMobile ? 0.04 : 0.08),
                      ease: STUDIO_EASE,
                    }}
                    onClick={() => {
                      if (isMobile) {
                        setExpandedServiceId((prev) => (prev === srv.id ? null : srv.id));
                      } else {
                        handleLearnMoreService(srv.title, srv.learnMoreUrl);
                      }
                    }}
                    data-cursor="button"
                    className="group relative py-6 sm:py-9 px-3 sm:px-6 -mx-3 sm:-mx-6 hover:bg-[var(--svk-surface)] transition-[background-color] duration-300 cursor-pointer overflow-hidden"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 items-start md:items-center gap-4 md:gap-8">
                      {/* Number + Icon */}
                      <div className="md:col-span-2 flex items-center justify-between md:justify-start gap-4">
                        <span className="font-editorial text-4xl sm:text-5xl font-extrabold text-[var(--svk-muted)]/55 group-hover:text-[var(--svk-accent)] group-hover:translate-x-1.5 transition-[color,transform] duration-300 tabular-nums">
                          {srv.number}
                        </span>
                        <div className="flex items-center gap-2">
                          <div
                            className="w-9 h-9 inline-flex items-center justify-center border border-[var(--svk-border)] text-[var(--svk-accent)] group-hover:border-[var(--svk-accent)] group-hover:rotate-6 transition-[border-color,transform] duration-300"
                            style={{ borderRadius: 'var(--svk-btn-radius)' }}
                          >
                            <DynamicIcon name={srv.icon} className="w-4 h-4" />
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 md:hidden text-[var(--svk-muted)] transition-transform duration-300 ${
                              isExpanded ? 'rotate-180 text-[var(--svk-accent)]' : ''
                            }`}
                          />
                        </div>
                      </div>

                      {/* Bold Uppercase Title & Smooth Description Reveal */}
                      <div className="md:col-span-7">
                        <h3 className="font-editorial text-2xl sm:text-4xl font-extrabold uppercase tracking-tight text-[var(--svk-text)]/90 group-hover:text-[var(--svk-text)] group-hover:translate-x-2 transition-[color,transform] duration-300">
                          {srv.title}
                        </h3>

                        {/* Desktop description */}
                        <p className="hidden md:block mt-2 text-sm sm:text-base leading-relaxed text-[var(--svk-muted)] group-hover:text-[var(--svk-text)]/80 max-w-2xl transition-colors duration-300">
                          {srv.description}
                        </p>

                        {/* Mobile clean expandable row */}
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.24, ease: STUDIO_EASE }}
                              className="md:hidden mt-3 space-y-3"
                            >
                              <p className="text-sm leading-relaxed text-[var(--svk-muted)]">{srv.description}</p>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleLearnMoreService(srv.title, srv.learnMoreUrl);
                                }}
                                className="inline-flex items-center gap-2 font-mono-tabular text-xs uppercase tracking-[0.14em] text-[var(--svk-accent)] cursor-pointer"
                              >
                                <span>Inquire About {srv.title}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Desktop Optional Mini Visual Preview + Action Arrow */}
                      <div className="hidden md:flex md:col-span-3 items-center justify-end gap-4">
                        {previewProject && previewProject.coverImage && (
                          <div
                            aria-hidden="true"
                            className="w-16 h-11 overflow-hidden border border-[var(--svk-accent)]/50 bg-[#020202] opacity-0 scale-90 translate-x-2 group-hover:opacity-100 group-hover:scale-100 group-hover:translate-x-0 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0"
                            style={{ borderRadius: 'var(--svk-btn-radius)' }}
                          >
                            <ProjectVisual
                              src={previewProject.coverImage}
                              alt=""
                              title={previewProject.title}
                              className="object-cover"
                            />
                          </div>
                        )}
                        <span className="inline-flex items-center gap-2 font-mono-tabular text-xs uppercase tracking-[0.16em] text-[var(--svk-muted)] group-hover:text-[var(--svk-accent)] transition-colors whitespace-nowrap">
                          <span>INQUIRE</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform duration-300" />
                        </span>
                      </div>
                    </div>

                    {/* Growing Horizontal Accent Line on Hover */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none hidden md:block absolute left-0 right-0 bottom-0 h-[1.5px] bg-[var(--svk-accent)] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    />
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ==================== 4. SKILLS SECTION ==================== */}
        <section id="skills" className="relative overflow-hidden py-24 sm:py-32 border-b border-[var(--svk-border)] bg-[var(--svk-surface)]/55">
          <GiantBgWord
            word="ARSENAL."
            direction={-1}
            className="absolute inset-x-0 top-10 z-0 text-[16vw] sm:text-[14vw]"
          />

          <div className="relative z-10 max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="pb-10 mb-14 sm:mb-16 border-b border-[var(--svk-border)]">
              <RevealBlock distance={12} delay={0}>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] mb-5">
                  <span className="text-[var(--svk-accent)]">03</span>{' '}
                  <span className="text-[var(--svk-muted)]">/ SKILLS • CREATIVE ARSENAL</span>
                </p>
              </RevealBlock>
              <ClipRevealHeading direction="left" delay={0.08}>
                <h2 className="font-editorial text-[clamp(2.625rem,4.5vw,3.25rem)] md:text-[clamp(3.5rem,6.2vw,4.5rem)] lg:text-[clamp(4.5rem,6.2vw,6rem)] leading-[0.94] font-extrabold uppercase tracking-[-0.03em] text-[var(--svk-text)]">
                  MY SKILLS &amp;{' '}
                  <motion.span
                    initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 'some' }}
                    transition={{ duration: 0.55, delay: 0.22, ease: STUDIO_EASE }}
                    className="inline-block text-[var(--svk-accent)]"
                  >
                    ARSENAL.
                  </motion.span>
                </h2>
              </ClipRevealHeading>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
              <RevealBlock delay={0.14} className="lg:col-span-4 lg:border-r lg:border-[var(--svk-border)] lg:pr-10 space-y-6">
                <div>
                  <p className="font-editorial text-xl sm:text-2xl font-bold uppercase tracking-tight text-[var(--svk-text)] leading-snug">
                    TOOLS MASTERED. CRAFT REFINED.
                  </p>
                  <p className="mt-4 text-sm sm:text-base leading-relaxed text-[var(--svk-muted)]">
                    Five years of studio production across Adobe Creative Cloud, precision typesetting, and motion pipelines.
                  </p>
                </div>

                {/* Animated Category Filter Pills */}
                {availableSkillCategories.length > 1 && (
                  <div className="pt-4 border-t border-[var(--svk-border)]">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[var(--svk-muted)] mb-3">
                      Filter Discipline
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {availableSkillCategories.map((cat) => {
                        const active = selectedSkillCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            data-cursor="button"
                            onClick={() => setSelectedSkillCategory(cat)}
                            className={`relative px-3.5 py-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.14em] transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                              active ? 'text-[#020202] font-semibold' : 'text-[var(--svk-muted)] hover:text-[#FFFFFF]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="skillsCategoryIndicator"
                                transition={{ duration: 0.3, ease: STUDIO_EASE }}
                                className="absolute inset-0 bg-[var(--svk-accent)] shadow-[0_0_12px_rgba(0,246,172,0.28)]"
                                style={{ borderRadius: 'var(--svk-btn-radius)' }}
                              />
                            )}
                            <span className="relative z-10">{cat}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </RevealBlock>

              <div className="lg:col-span-8 divide-y divide-[var(--svk-border)] border-t border-b border-[var(--svk-border)]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedSkillCategory}
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.28, ease: STUDIO_EASE }}
                    className="divide-y divide-[var(--svk-border)]"
                  >
                    {filteredSkills.map((skill, idx) => (
                      <motion.div
                        key={skill.id}
                        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{ duration: 0.48, delay: idx * 0.06, ease: STUDIO_EASE }}
                        className="group py-5 px-2 -mx-2 rounded-lg hover:bg-[var(--svk-bg)]/70 transition-colors duration-200 space-y-3"
                      >
                        <div className="flex items-end justify-between gap-4">
                          <div className="flex items-center gap-3.5">
                            <div
                              className="w-8 h-8 inline-flex items-center justify-center border border-[var(--svk-border)] bg-[var(--svk-bg)] text-[var(--svk-accent)] group-hover:border-[var(--svk-accent)] transition-colors duration-200 shrink-0"
                              style={{ borderRadius: 'var(--svk-btn-radius)' }}
                            >
                              <DynamicIcon name={skill.icon} className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="font-editorial text-lg sm:text-xl font-bold uppercase tracking-tight text-[var(--svk-text)] group-hover:text-[var(--svk-accent)] transition-colors duration-200">
                                {skill.name}
                              </span>
                              <span className="ml-3 hidden sm:inline font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--svk-muted)]">
                                {skill.category}
                              </span>
                            </div>
                          </div>

                          <AnimatedCounter
                            value={`${skill.percentage}%`}
                            durationMs={950}
                            className="font-editorial text-2xl sm:text-3xl font-extrabold text-[var(--svk-text)] group-hover:text-[var(--svk-accent)] transition-colors duration-200 tabular-nums"
                          />
                        </div>

                        {/* Thin Precision Track + GPU-Composited Indicator Dot */}
                        <div className="relative h-[2px] w-full bg-[var(--svk-border)]">
                          <motion.div
                            initial={{ scaleX: reducedMotion ? skill.percentage / 100 : 0 }}
                            whileInView={{ scaleX: skill.percentage / 100 }}
                            viewport={{ once: true, amount: 0.35 }}
                            transition={{
                              duration: 0.95,
                              delay: idx * 0.07,
                              ease: STUDIO_EASE,
                            }}
                            style={{ transformOrigin: 'left', backgroundColor: 'var(--svk-accent)' }}
                            className="h-full w-full"
                          />
                          <motion.div
                            aria-hidden="true"
                            initial={{ x: reducedMotion ? `${skill.percentage - 100}%` : '-100%' }}
                            whileInView={{ x: `${skill.percentage - 100}%` }}
                            viewport={{ once: true, amount: 0.35 }}
                            transition={{
                              duration: 0.95,
                              delay: idx * 0.07,
                              ease: STUDIO_EASE,
                            }}
                            className="pointer-events-none absolute inset-0"
                          >
                            <span className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-2 h-2 rounded-full bg-[var(--svk-accent)] shadow-[0_0_8px_rgba(0,246,172,0.75)]" />
                          </motion.div>
                        </div>
                      </motion.div>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 5. SELECTED WORK EXHIBITION COMPOSITIONS ==================== */}
        <section id="work" className="relative overflow-hidden py-16 sm:py-20 border-b border-[var(--svk-border)]">
          <GiantBgWord
            word="WORK."
            direction={1}
            className="absolute inset-x-0 top-8 z-0 text-[18vw] sm:text-[14vw]"
          />

          <div className="relative z-10 max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
              <div>
                <RevealBlock distance={12} delay={0}>
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] mb-4">
                    <span className="text-[var(--svk-accent)]">04</span>{' '}
                    <span className="text-[var(--svk-muted)]">/ SELECTED WORK • ARCHIVE</span>
                  </p>
                </RevealBlock>

                <ClipRevealHeading direction="left" delay={0.08}>
                  <h2 className="font-editorial text-[clamp(2.35rem,4.2vw,3rem)] md:text-[clamp(3.25rem,5.5vw,4.15rem)] lg:text-[clamp(4rem,5.2vw,5rem)] font-extrabold uppercase tracking-[-0.03em] leading-[0.94] text-[var(--svk-text)]">
                    SELECTED{' '}
                    <motion.span
                      initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 'some' }}
                      transition={{ duration: 0.55, delay: 0.22, ease: STUDIO_EASE }}
                      className="inline-block text-[var(--svk-accent)]"
                    >
                      WORK.
                    </motion.span>
                  </h2>
                </ClipRevealHeading>
              </div>

              <RevealBlock delay={0.18} distance={14} className="max-w-sm">
                <p className="text-xs sm:text-sm leading-relaxed text-[var(--svk-muted)]">
                  Posters, brand marks, film edits, motion graphics, print mementos, and product mockups.
                </p>
              </RevealBlock>
            </div>

            {/* Clean Hairline Filter Tabs */}
            <div className="mb-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[var(--svk-border)] pb-2.5">
              {availableCategories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    data-cursor="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`relative pb-1.5 font-mono-tabular text-xs uppercase tracking-[0.14em] transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'text-[var(--svk-accent)]'
                        : 'text-[var(--svk-muted)] hover:text-[var(--svk-text)]'
                    }`}
                  >
                    <span>{cat}</span>
                    {active && (
                      <motion.span
                        layoutId="workFilterUnderline"
                        className="absolute left-0 right-0 -bottom-[11px] h-[2px] bg-[var(--svk-accent)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {filteredProjects.length === 0 ? (
              <div
                className="p-10 text-center border border-[var(--svk-border)] bg-[var(--svk-surface)]"
                style={{ borderRadius: 'var(--svk-radius)' }}
              >
                <p className="text-sm text-[var(--svk-muted)]">No published projects in this category yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                {filteredProjects.map((project, rawIdx) => {
                  const displayIndex = String(rawIdx + 1).padStart(2, '0');
                  return (
                    <motion.article
                      key={`${selectedCategory}-${project.id}`}
                      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: isMobile ? 18 : 28 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.14 }}
                      transition={{
                        duration: isMobile ? 0.45 : 0.62,
                        delay: (rawIdx % 3) * (isMobile ? 0.04 : 0.09),
                        ease: STUDIO_EASE,
                      }}
                      className="group h-full flex flex-col border border-[var(--svk-border)] bg-[var(--svk-surface)] overflow-hidden hover:-translate-y-1 hover:scale-[1.015] hover:border-[var(--svk-accent)]/75 hover:shadow-[0_14px_34px_rgba(0,246,172,0.1)] transition-[transform,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{ borderRadius: 'var(--svk-radius)' }}
                    >
                      <div className="relative w-full aspect-[16/10] overflow-hidden bg-[var(--svk-bg)]">
                        <div className="absolute inset-0 w-full h-full">
                          <ExhibitionDistortionFrame tilt className="w-full h-full">
                            <Link
                              to={`/work/${project.slug}`}
                              data-cursor="project"
                              className="block w-full h-full focus-visible:outline-none"
                            >
                              <ProjectVisual
                                src={project.coverImage}
                                alt={project.title}
                                title={project.title}
                                subtitle={project.tool}
                                priority={rawIdx < 3}
                                className="object-contain p-2 bg-[var(--svk-bg)] group-hover:scale-[1.04] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                              />
                              {/* Smooth Studio Hover Caption */}
                              <div className="pointer-events-none hidden md:flex absolute inset-0 bg-gradient-to-t from-[#020202]/88 via-[#020202]/22 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex-col justify-end p-4">
                                <div className="translate-y-2 group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
                                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[var(--svk-accent)]">
                                    {project.category} · {project.year}
                                  </p>
                                  <div className="mt-0.5 flex items-center justify-between gap-2">
                                    <p className="font-editorial text-base font-extrabold uppercase tracking-tight text-[#FFFFFF] truncate">
                                      {project.title}
                                    </p>
                                    <ArrowRight className="w-3.5 h-3.5 text-[var(--svk-accent)] group-hover:translate-x-1 transition-transform duration-200 shrink-0" />
                                  </div>
                                </div>
                              </div>
                            </Link>
                          </ExhibitionDistortionFrame>
                        </div>

                        <button
                          type="button"
                          data-cursor="button"
                          onClick={() => setLightboxProject(project)}
                          aria-label={`Quick preview ${project.title}`}
                          className="absolute top-2.5 right-2.5 z-20 w-8 h-8 inline-flex items-center justify-center bg-[#020202]/85 backdrop-blur-sm text-[#FFFFFF] border border-[#1E1E1E] hover:border-[var(--svk-accent)] hover:text-[var(--svk-accent)] hover:scale-[1.06] active:scale-[0.94] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-[transform,opacity,border-color,color] duration-200 cursor-pointer"
                          style={{ borderRadius: 'var(--svk-btn-radius)' }}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-baseline justify-between gap-3 mb-2">
                            <span className="font-editorial text-2xl font-extrabold text-[var(--svk-accent)]/85 tabular-nums">
                              {displayIndex}
                            </span>
                            <span className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[var(--svk-muted)] truncate">
                              {project.category} · {project.tool}
                            </span>
                          </div>

                          <Link to={`/work/${project.slug}`} data-cursor="project">
                            <h3 className="font-editorial text-lg font-extrabold uppercase tracking-tight text-[var(--svk-text)] group-hover:text-[var(--svk-accent)] group-hover:translate-x-0.5 transition-[color,transform] duration-200">
                              {project.title}
                            </h3>
                          </Link>

                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--svk-muted)] line-clamp-2">
                            {project.description}
                          </p>
                        </div>

                        <div className="mt-4">
                          <div className="h-[1px] w-full bg-[var(--svk-border)] relative overflow-hidden mb-3">
                            <span className="block h-full w-full bg-[var(--svk-accent)] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" />
                          </div>
                          <div className="flex items-center justify-between">
                            <Link
                              to={`/work/${project.slug}`}
                              data-cursor="project"
                              className="group/cta inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.14em] font-semibold text-[var(--svk-text)] hover:text-[var(--svk-accent)] transition-colors"
                            >
                              <span>VIEW PROJECT</span>
                              <ArrowRight className="w-3 h-3 text-[var(--svk-accent)] group-hover/cta:translate-x-1 transition-transform duration-200" />
                            </Link>
                            <span className="font-mono-tabular text-[11px] text-[var(--svk-muted)]">
                              {project.year}
                            </span>
                          </div>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* ==================== 6. DRAMATIC EDITORIAL CONTACT SECTION ==================== */}
        <section id="contact" className="relative overflow-hidden py-24 sm:py-32">
          <GiantBgWord
            word="CREATE."
            direction={-1}
            className="absolute inset-x-0 top-10 z-0 text-[18vw] sm:text-[15vw]"
          />

          <div className="relative z-10 max-w-[1200px] mx-auto px-5 sm:px-8">
            {/* Editorial Contact Opener */}
            <div className="mb-14 pb-12 border-b border-[var(--svk-border)]">
              <RevealBlock distance={12} delay={0}>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] mb-5">
                  <span className="text-[var(--svk-accent)]">05</span>{' '}
                  <span className="text-[var(--svk-muted)]">/ CONTACT • AVAILABLE FOR FREELANCE</span>
                </p>
              </RevealBlock>

              <ClipRevealHeading direction="left" delay={0.08}>
                <h2 className="font-editorial text-[clamp(2.625rem,4.5vw,3.25rem)] md:text-[clamp(3.5rem,6.2vw,4.5rem)] lg:text-[clamp(4.5rem,6.2vw,6rem)] font-extrabold uppercase tracking-[-0.03em] leading-[0.94] text-[var(--svk-text)]">
                  LET&apos;S{' '}
                  <motion.span
                    initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 'some' }}
                    transition={{ duration: 0.55, delay: 0.22, ease: STUDIO_EASE }}
                    className="inline-block text-[var(--svk-accent)]"
                  >
                    CREATE.
                  </motion.span>
                </h2>
              </ClipRevealHeading>

              <RevealBlock delay={0.24} distance={14}>
                <p className="mt-6 text-base sm:text-xl text-[var(--svk-muted)] max-w-2xl">
                  Have a project in mind? Let&apos;s turn the idea into something people remember.
                </p>
              </RevealBlock>

              <div className="mt-8 flex flex-wrap items-center gap-6">
                <MagneticWrap strength={4}>
                  <button
                    type="button"
                    data-cursor="button"
                    onClick={() => nameInputRef.current?.focus()}
                    className="group inline-flex items-center gap-2.5 px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] bg-[var(--svk-accent)] text-[var(--svk-accent-ink)] hover:bg-[var(--svk-accent-2)] hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_18px_rgba(0,246,172,0.18)] hover:shadow-[0_0_24px_rgba(0,246,172,0.3)] transition-[transform,background-color,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
                    style={{ borderRadius: 'var(--svk-btn-radius)' }}
                  >
                    <span>LET&apos;S WORK</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </button>
                </MagneticWrap>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14">
              <div className="lg:col-span-5 flex flex-col justify-between">
                <div className="space-y-6">
                  <RevealBlock delay={0.08} distance={16}>
                    <div className="flex items-start gap-3.5 pb-5">
                      <Mail className="w-4 h-4 text-[var(--svk-accent)] mt-1 shrink-0" />
                      <div>
                        <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--svk-muted)]">
                          Direct Email
                        </p>
                        <a
                          href={`mailto:${settings.email}`}
                          data-cursor="link"
                          className="text-sm sm:text-base font-medium text-[var(--svk-text)] hover:text-[var(--svk-accent)] transition-colors break-all"
                        >
                          {settings.email}
                        </a>
                      </div>
                    </div>
                    <HorizontalLineDraw delay={0.1} />
                  </RevealBlock>

                  <RevealBlock delay={0.14} distance={16}>
                    <div className="flex items-start gap-3.5 pb-5">
                      <Phone className="w-4 h-4 text-[var(--svk-accent)] mt-1 shrink-0" />
                      <div>
                        <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--svk-muted)]">
                          Phone / WhatsApp
                        </p>
                        <a
                          href={`tel:${settings.phone}`}
                          data-cursor="link"
                          className="font-mono-tabular text-sm sm:text-base font-medium text-[var(--svk-text)] hover:text-[var(--svk-accent)] transition-colors"
                        >
                          {settings.phone}
                        </a>
                      </div>
                    </div>
                    <HorizontalLineDraw delay={0.15} />
                  </RevealBlock>

                  <RevealBlock delay={0.2} distance={16}>
                    <div className="flex items-start gap-3.5">
                      <MapPin className="w-4 h-4 text-[var(--svk-accent)] mt-1 shrink-0" />
                      <div>
                        <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--svk-muted)]">
                          Studio Base
                        </p>
                        <p className="text-sm sm:text-base font-medium text-[var(--svk-text)]">
                          {settings.location}
                        </p>
                      </div>
                    </div>
                  </RevealBlock>
                </div>

                {activeSocials.length > 0 && (
                  <RevealBlock delay={0.24} distance={16} className="mt-10 pt-8 border-t border-[var(--svk-border)]">
                    <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--svk-muted)] mb-3">
                      Connect
                    </p>
                    <SocialLinksBar links={settings.socialLinks} />
                  </RevealBlock>
                )}
              </div>

              {/* Contact Inquiry Form */}
              <RevealBlock delay={0.12} className="lg:col-span-7">
                <form
                  onSubmit={handleContactSubmit}
                  className="p-7 sm:p-10 border border-[var(--svk-border)] bg-[var(--svk-surface)] space-y-5"
                  style={{ borderRadius: 'var(--svk-radius)' }}
                >
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="contact-website">Website</label>
                    <input
                      id="contact-website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label
                        htmlFor="contact-name"
                        className={`block text-xs font-medium mb-2 transition-[color,transform] duration-200 ${
                          focusedField === 'name'
                            ? 'text-[var(--svk-accent)] -translate-y-0.5'
                            : 'text-[var(--svk-muted)]'
                        }`}
                      >
                        Your Name
                      </label>
                      <input
                        ref={nameInputRef}
                        id="contact-name"
                        type="text"
                        required
                        maxLength={120}
                        value={contactName}
                        onFocus={() => setFocusedField('name')}
                        onBlur={() => setFocusedField(null)}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Alex Mercer"
                        className="w-full px-4 py-3 text-sm bg-[var(--svk-bg)] border border-[var(--svk-border)] text-[var(--svk-text)] placeholder:text-[var(--svk-muted)]/60 focus:outline-none focus:border-[var(--svk-accent)] focus:shadow-[0_0_16px_rgba(0,246,172,0.14)] transition-[border-color,box-shadow] duration-200"
                        style={{ borderRadius: 'var(--svk-btn-radius)' }}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contact-email"
                        className={`block text-xs font-medium mb-2 transition-[color,transform] duration-200 ${
                          focusedField === 'email'
                            ? 'text-[var(--svk-accent)] -translate-y-0.5'
                            : 'text-[var(--svk-muted)]'
                        }`}
                      >
                        Email
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        maxLength={160}
                        value={contactEmail}
                        onFocus={() => setFocusedField('email')}
                        onBlur={() => setFocusedField(null)}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="alex@studio.com"
                        className="w-full px-4 py-3 text-sm bg-[var(--svk-bg)] border border-[var(--svk-border)] text-[var(--svk-text)] placeholder:text-[var(--svk-muted)]/60 focus:outline-none focus:border-[var(--svk-accent)] focus:shadow-[0_0_16px_rgba(0,246,172,0.14)] transition-[border-color,box-shadow] duration-200"
                        style={{ borderRadius: 'var(--svk-btn-radius)' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-subject"
                      className={`block text-xs font-medium mb-2 transition-[color,transform] duration-200 ${
                        focusedField === 'subject'
                          ? 'text-[var(--svk-accent)] -translate-y-0.5'
                          : 'text-[var(--svk-muted)]'
                      }`}
                    >
                      Subject
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      required
                      maxLength={180}
                      value={contactSubject}
                      onFocus={() => setFocusedField('subject')}
                      onBlur={() => setFocusedField(null)}
                      onChange={(e) => setContactSubject(e.target.value)}
                      placeholder="Brand identity & packaging inquiry"
                      className="w-full px-4 py-3 text-sm bg-[var(--svk-bg)] border border-[var(--svk-border)] text-[var(--svk-text)] placeholder:text-[var(--svk-muted)]/60 focus:outline-none focus:border-[var(--svk-accent)] focus:shadow-[0_0_16px_rgba(0,246,172,0.14)] transition-[border-color,box-shadow] duration-200"
                      style={{ borderRadius: 'var(--svk-btn-radius)' }}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-message"
                      className={`block text-xs font-medium mb-2 transition-[color,transform] duration-200 ${
                        focusedField === 'message'
                          ? 'text-[var(--svk-accent)] -translate-y-0.5'
                          : 'text-[var(--svk-muted)]'
                      }`}
                    >
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={5}
                      required
                      minLength={10}
                      maxLength={4000}
                      value={contactMessage}
                      onFocus={() => setFocusedField('message')}
                      onBlur={() => setFocusedField(null)}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Tell me about your timeline, goals, and deliverables..."
                      className="w-full px-4 py-3 text-sm bg-[var(--svk-bg)] border border-[var(--svk-border)] text-[var(--svk-text)] placeholder:text-[var(--svk-muted)]/60 focus:outline-none focus:border-[var(--svk-accent)] focus:shadow-[0_0_16px_rgba(0,246,172,0.14)] transition-[border-color,box-shadow] duration-200 resize-y"
                      style={{ borderRadius: 'var(--svk-btn-radius)' }}
                    />
                  </div>

                  <AnimatePresence>
                    {contactError && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="p-3.5 text-xs border border-[var(--svk-border)] bg-[var(--svk-bg)] text-[#FFFFFF]"
                        style={{ borderRadius: 'var(--svk-btn-radius)' }}
                      >
                        {contactError}
                      </motion.div>
                    )}

                    {contactSuccess && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="p-3.5 text-xs border border-[var(--svk-accent)]/45 bg-[var(--svk-accent)]/10 text-[var(--svk-accent)]"
                        style={{ borderRadius: 'var(--svk-btn-radius)' }}
                      >
                        {contactSuccess}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <MagneticWrap strength={3} className="w-fit">
                    <button
                      type="submit"
                      data-cursor="button"
                      disabled={submittingContact}
                      className="group inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-sm font-semibold bg-[var(--svk-accent)] text-[var(--svk-accent-ink)] hover:bg-[var(--svk-accent-2)] hover:-translate-y-[2px] hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_18px_rgba(0,246,172,0.18)] hover:shadow-[0_0_28px_rgba(0,246,172,0.34)] disabled:opacity-60 transition-[transform,background-color,box-shadow,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
                      style={{ borderRadius: 'var(--svk-btn-radius)' }}
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {submittingContact ? (
                          <motion.span
                            key="sending"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.18 }}
                            className="inline-flex items-center gap-2"
                          >
                            <Send className="w-4 h-4 animate-pulse" />
                            <span>Sending...</span>
                          </motion.span>
                        ) : sentTick ? (
                          <motion.span
                            key="sent"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.18 }}
                            className="inline-flex items-center gap-2"
                          >
                            <Check className="w-4 h-4" />
                            <span>Message sent</span>
                          </motion.span>
                        ) : (
                          <motion.span
                            key="idle"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.18 }}
                            className="inline-flex items-center gap-2"
                          >
                            <Send className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200" />
                            <span>Send message</span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>
                  </MagneticWrap>
                </form>
              </RevealBlock>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter settings={settings} />

      {/* Animated Quick Preview Lightbox Modal */}
      <AnimatePresence>
        {lightboxProject && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={lightboxProject.title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: STUDIO_EASE }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#020202]/90 backdrop-blur-sm p-4 sm:p-8"
            onClick={() => setLightboxProject(null)}
          >
            <motion.div
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.28, ease: STUDIO_EASE }}
              className="relative max-w-4xl w-full bg-[var(--svk-surface)] border border-[var(--svk-border)] overflow-hidden"
              style={{ borderRadius: 'var(--svk-radius)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                data-cursor="button"
                aria-label="Close preview"
                onClick={() => setLightboxProject(null)}
                className="absolute top-4 right-4 z-10 w-10 h-10 inline-flex items-center justify-center bg-[#020202]/85 text-[#FFFFFF] border border-[#1E1E1E] hover:border-[var(--svk-accent)] hover:text-[var(--svk-accent)] transition-colors cursor-pointer"
                style={{ borderRadius: 'var(--svk-btn-radius)' }}
              >
                <X className="w-4 h-4" />
              </button>

              <div className="aspect-[16/10] bg-[#020202] flex items-center justify-center">
                {(lightboxProject.videoUrl || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(lightboxProject.coverImage)) &&
                isSafeDisplayUrl(lightboxProject.videoUrl || lightboxProject.coverImage) ? (
                  <video
                    src={lightboxProject.videoUrl || lightboxProject.coverImage}
                    controls
                    autoPlay
                    playsInline
                    className="w-full h-full object-contain bg-[#020202]"
                  />
                ) : (
                  <ProjectVisual
                    src={lightboxProject.coverImage}
                    alt={lightboxProject.title}
                    title={lightboxProject.title}
                    subtitle={lightboxProject.tool}
                    className="object-contain p-3 bg-[#020202]"
                  />
                )}
              </div>

              <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-mono-tabular text-xs text-[var(--svk-muted)]">
                    {lightboxProject.category} · {lightboxProject.tool} · {lightboxProject.year}
                  </p>
                  <h3 className="font-editorial text-2xl font-bold text-[var(--svk-text)] mt-1">
                    {lightboxProject.title}
                  </h3>
                  <p className="text-sm text-[var(--svk-muted)] mt-1">{lightboxProject.description}</p>
                </div>

                <Link
                  to={`/work/${lightboxProject.slug}`}
                  data-cursor="project"
                  onClick={() => setLightboxProject(null)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[var(--svk-accent)] text-[var(--svk-accent-ink)] hover:bg-[var(--svk-accent-2)] hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_18px_rgba(0,246,172,0.18)] hover:shadow-[0_0_24px_rgba(0,246,172,0.3)] transition-[transform,background-color,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 whitespace-nowrap"
                  style={{ borderRadius: 'var(--svk-btn-radius)' }}
                >
                  <span>Open Full Case Study</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
