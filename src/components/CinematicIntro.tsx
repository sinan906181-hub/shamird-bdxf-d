import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';

interface CinematicIntroProps {
  heroImage?: string;
  heroHeading?: string;
  tagline?: string;
  isMobile: boolean;
  reducedMotion: boolean;
  isRepeatVisit: boolean;
  onTransitionStart: () => void;
  onComplete: () => void;
}

const EASE_CINEMATIC = [0.22, 1, 0.36, 1] as const;

interface ParticleSpec {
  id: number;
  x: string;
  y: string;
  size: number;
  opacity: number;
  driftX: number;
  driftY: number;
  duration: number;
  delay: number;
  accent?: boolean;
}

// Deterministic particle coordinates (no Math.random in render) for clean hydration and smooth motion
const AMBIENT_PARTICLES: ParticleSpec[] = [
  { id: 1, x: '14%', y: '22%', size: 2, opacity: 0.38, driftX: 12, driftY: -18, duration: 6.2, delay: 0.1, accent: true },
  { id: 2, x: '26%', y: '68%', size: 1.5, opacity: 0.25, driftX: -10, driftY: -14, duration: 5.4, delay: 0.3 },
  { id: 3, x: '38%', y: '18%', size: 2, opacity: 0.3, driftX: 8, driftY: 14, duration: 7.0, delay: 0.2 },
  { id: 4, x: '62%', y: '20%', size: 2.5, opacity: 0.42, driftX: -12, driftY: -16, duration: 5.8, delay: 0.15, accent: true },
  { id: 5, x: '76%', y: '34%', size: 1.5, opacity: 0.28, driftX: 10, driftY: -12, duration: 6.4, delay: 0.25 },
  { id: 6, x: '84%', y: '70%', size: 2, opacity: 0.34, driftX: -14, driftY: -18, duration: 5.6, delay: 0.1, accent: true },
  { id: 7, x: '18%', y: '80%', size: 2, opacity: 0.22, driftX: 14, driftY: -10, duration: 6.8, delay: 0.35 },
  { id: 8, x: '50%', y: '82%', size: 1.5, opacity: 0.3, driftX: -8, driftY: -20, duration: 6.0, delay: 0.2 },
  { id: 9, x: '70%', y: '78%', size: 2, opacity: 0.26, driftX: 9, driftY: -15, duration: 5.9, delay: 0.3 },
  { id: 10, x: '44%', y: '36%', size: 1.5, opacity: 0.32, driftX: -9, driftY: 12, duration: 6.5, delay: 0.15, accent: true },
  { id: 11, x: '88%', y: '18%', size: 2, opacity: 0.24, driftX: -11, driftY: 14, duration: 6.7, delay: 0.2 },
  { id: 12, x: '10%', y: '50%', size: 1.5, opacity: 0.26, driftX: 11, driftY: -12, duration: 5.7, delay: 0.4 },
];

export function CinematicIntro({
  heroImage,
  heroHeading = 'SHAMIR VK',
  isMobile,
  reducedMotion,
  isRepeatVisit,
  onTransitionStart,
  onComplete,
}: CinematicIntroProps) {
  const [exiting, setExiting] = useState(false);
  const startedRef = useRef(false);
  const completedRef = useRef(false);

  const triggerTransition = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    setExiting(true);
    onTransitionStart();
  }, [onTransitionStart]);

  const triggerComplete = useCallback(() => {
    if (!startedRef.current) {
      triggerTransition();
    }
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete, triggerTransition]);

  const displayTitle = useMemo(() => {
    const clean = (heroHeading || 'SHAMIR VK').trim().toUpperCase();
    return clean || 'SHAMIR VK';
  }, [heroHeading]);

  const titleWords = useMemo(() => displayTitle.split(/\s+/).filter(Boolean), [displayTitle]);

  // Preload hero portrait silently so homepage reveals cleanly
  useEffect(() => {
    if (!heroImage || heroImage.startsWith('svg:') || typeof Image === 'undefined') return;
    const img = new Image();
    img.src = heroImage;
  }, [heroImage]);

  useEffect(() => {
    if (reducedMotion) {
      triggerTransition();
      const t = window.setTimeout(triggerComplete, 260);
      return () => window.clearTimeout(t);
    }

    if (isRepeatVisit) {
      triggerTransition();
      const t = window.setTimeout(triggerComplete, 320);
      return () => window.clearTimeout(t);
    }

    // Total intro choreography: ~2.6s mobile, ~3.1s desktop (within 2.5–3.5s window)
    const transitionAtMs = isMobile ? 2050 : 2450;
    const completeAtMs = isMobile ? 2650 : 3150;
    const failsafeMs = 3600;

    const t1 = window.setTimeout(triggerTransition, transitionAtMs);
    const t2 = window.setTimeout(triggerComplete, completeAtMs);
    const tFailsafe = window.setTimeout(() => {
      triggerTransition();
      triggerComplete();
    }, failsafeMs);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tFailsafe);
    };
  }, [isMobile, reducedMotion, isRepeatVisit, triggerTransition, triggerComplete]);

  const handleSkip = () => {
    triggerTransition();
    window.setTimeout(triggerComplete, 280);
  };

  if (reducedMotion || isRepeatVisit) {
    return (
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="fixed inset-0 z-50 bg-[#020202] pointer-events-none"
      />
    );
  }

  const visibleParticles = isMobile ? AMBIENT_PARTICLES.slice(0, 6) : AMBIENT_PARTICLES;
  const letterStagger = isMobile ? 0.048 : 0.062;
  const letterStartDelay = 0.34;
  const totalCharCount = titleWords.join('').length;
  const lineStartDelay = letterStartDelay + totalCharCount * letterStagger + 0.14;
  const subtitleDelay = lineStartDelay + 0.24;

  let charCursor = 0;

  return (
    <motion.div
      aria-label="Opening sequence"
      initial={{ opacity: 1 }}
      animate={exiting ? { opacity: 0 } : { opacity: 1 }}
      transition={{ duration: isMobile ? 0.56 : 0.68, ease: EASE_CINEMATIC }}
      className="fixed inset-0 z-50 bg-[#020202] text-[#FFFFFF] flex flex-col items-center justify-center px-6 sm:px-8 overflow-hidden select-none"
    >
      {/* Subtle Background Architectural Grid */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: exiting ? 0.2 : 0.42 }}
        transition={{ delay: 0.12, duration: 1.0, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 bg-editorial-grid"
      />

      {/* Subtle Ambient Soft Light Movement */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={
          exiting
            ? { opacity: 0, scale: 1.25 }
            : { opacity: [0, 0.9, 0.72, 0.95], scale: [0.85, 1.04, 1, 1.06] }
        }
        transition={
          exiting
            ? { duration: 0.6, ease: EASE_CINEMATIC }
            : { duration: 2.8, ease: 'easeInOut' }
        }
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(0,246,172,0.10) 0%, rgba(0,246,172,0.03) 28%, rgba(2,2,2,0) 64%)',
        }}
      />

      {/* Tiny Floating Background Particles */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {visibleParticles.map((p) => (
          <motion.span
            key={p.id}
            initial={{ opacity: 0, x: 0, y: 0 }}
            animate={
              exiting
                ? { opacity: 0, y: p.driftY - 12 }
                : {
                    opacity: [0, p.opacity, p.opacity * 0.55, p.opacity],
                    x: [0, p.driftX, 0],
                    y: [0, p.driftY, p.driftY * 0.4],
                  }
            }
            transition={
              exiting
                ? { duration: 0.45, ease: 'easeOut' }
                : {
                    duration: p.duration,
                    delay: p.delay,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }
            }
            style={{
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
            }}
            className={`absolute rounded-full ${
              p.accent
                ? 'bg-[#00F6AC] shadow-[0_0_8px_rgba(0,246,172,0.6)]'
                : 'bg-[#FFFFFF]/70'
            }`}
          />
        ))}
      </div>

      {/* Main Centered Intro Stage — Zooms & Dissolves Smoothly Into Homepage */}
      <motion.div
        animate={
          exiting
            ? {
                scale: 0.93,
                y: -12,
                opacity: 0,
                filter: isMobile ? 'blur(0px)' : 'blur(6px)',
              }
            : {
                scale: 1,
                y: 0,
                opacity: 1,
                filter: 'blur(0px)',
              }
        }
        transition={{ duration: isMobile ? 0.54 : 0.66, ease: EASE_CINEMATIC }}
        className="relative z-10 w-full max-w-4xl mx-auto flex flex-col items-center text-center"
      >
        {/* Letter-by-Letter Blurred Upward Reveal with Subtle Cinematic Glow */}
        <h1
          aria-label={displayTitle}
          className="font-editorial font-extrabold uppercase tracking-[-0.025em] leading-[0.95] text-[clamp(2.5rem,9.5vw,5.75rem)] flex flex-wrap items-center justify-center gap-x-[0.28em] gap-y-1"
          style={{
            textShadow: '0 0 36px rgba(0, 246, 172, 0.16), 0 0 18px rgba(255, 255, 255, 0.08)',
          }}
        >
          {titleWords.map((word, wIdx) => {
            const isAccentWord = wIdx === titleWords.length - 1 && titleWords.length > 1;
            return (
              <span key={`${word}-${wIdx}`} className="inline-flex whitespace-nowrap">
                {Array.from(word).map((ch, cIdx) => {
                  const idx = charCursor++;
                  const delay = letterStartDelay + idx * letterStagger;
                  return (
                    <motion.span
                      key={`${ch}-${cIdx}`}
                      aria-hidden="true"
                      initial={{
                        opacity: 0,
                        y: isMobile ? 12 : 16,
                        filter: isMobile ? 'blur(4px)' : 'blur(10px)',
                      }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        filter: 'blur(0px)',
                      }}
                      transition={{
                        duration: isMobile ? 0.48 : 0.62,
                        delay,
                        ease: EASE_CINEMATIC,
                      }}
                      className={`inline-block ${isAccentWord ? 'text-[#00F6AC]' : 'text-[#FFFFFF]'}`}
                    >
                      {ch}
                    </motion.span>
                  );
                })}
              </span>
            );
          })}
        </h1>

        {/* Thin Animated Line Drawing Left to Right */}
        <div className="mt-5 sm:mt-6 w-48 sm:w-72 md:w-80 h-[1.5px] bg-[#1E1E1E] overflow-hidden">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              delay: lineStartDelay,
              duration: isMobile ? 0.52 : 0.66,
              ease: EASE_CINEMATIC,
            }}
            style={{ transformOrigin: 'left' }}
            className="h-full w-full bg-[#00F6AC] shadow-[0_0_14px_rgba(0,246,172,0.65)]"
          />
        </div>

        {/* Subtitle Reveal Underneath */}
        <motion.p
          initial={{ opacity: 0, y: 10, letterSpacing: '0.18em' }}
          animate={{ opacity: 1, y: 0, letterSpacing: isMobile ? '0.2em' : '0.28em' }}
          transition={{
            delay: subtitleDelay,
            duration: 0.62,
            ease: EASE_CINEMATIC,
          }}
          className="mt-4 sm:mt-5 font-mono-tabular text-[10px] sm:text-xs uppercase text-[#8A8A8A]"
        >
          GRAPHIC DESIGNER <span className="text-[#00F6AC] mx-1.5">•</span> CREATIVE DESIGNER
        </motion.p>
      </motion.div>

      {/* Minimal Skip Intro Option in Bottom Corner */}
      <motion.button
        type="button"
        onClick={handleSkip}
        initial={{ opacity: 0 }}
        animate={{ opacity: exiting ? 0 : 0.72 }}
        whileHover={{ opacity: 1 }}
        transition={{ delay: 0.45, duration: 0.35 }}
        className="fixed bottom-5 right-5 sm:bottom-7 sm:right-8 z-20 px-3 py-2 font-mono-tabular text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#8A8A8A] hover:text-[#00F6AC] transition-colors cursor-pointer"
      >
        Skip Intro
      </motion.button>
    </motion.div>
  );
}
