import { useEffect, useState } from 'react';
import { motion } from 'motion/react';

interface CinematicIntroProps {
  heroImage: string;
  isMobile: boolean;
  reducedMotion: boolean;
  isRepeatVisit: boolean;
  onTransitionStart: () => void;
  onComplete: () => void;
}

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

export function CinematicIntro({
  heroImage,
  isMobile,
  reducedMotion,
  isRepeatVisit,
  onTransitionStart,
  onComplete,
}: CinematicIntroProps) {
  const [exiting, setExiting] = useState(false);
  const [progress, setProgress] = useState(0);

  // Preload hero portrait immediately
  useEffect(() => {
    if (!heroImage || heroImage.startsWith('svg:')) return;
    const img = new Image();
    img.src = heroImage;
  }, [heroImage]);

  useEffect(() => {
    if (reducedMotion) {
      setProgress(100);
      onTransitionStart();
      const t = window.setTimeout(onComplete, 320);
      return () => window.clearTimeout(t);
    }

    if (isRepeatVisit) {
      setProgress(100);
      onTransitionStart();
      setExiting(true);
      const t = window.setTimeout(onComplete, 520);
      return () => window.clearTimeout(t);
    }

    const durationMs = isMobile ? 950 : 1450;
    const transitionAt = isMobile ? 1050 : 1600;
    const completeAt = isMobile ? 1550 : 2250;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(Math.round(eased * 100));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setProgress(100);
      }
    };
    rafId = requestAnimationFrame(tick);

    const t1 = window.setTimeout(() => {
      setExiting(true);
      onTransitionStart();
    }, transitionAt);

    const t2 = window.setTimeout(() => {
      onComplete();
    }, completeAt);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isMobile, reducedMotion, isRepeatVisit, onTransitionStart, onComplete]);

  const handleSkip = () => {
    setProgress(100);
    setExiting(true);
    onTransitionStart();
    window.setTimeout(onComplete, 220);
  };

  if (reducedMotion) {
    return (
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="fixed inset-0 z-50 bg-[#020202] pointer-events-none"
      />
    );
  }

  if (isRepeatVisit) {
    return (
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.48, ease: EASE_EDITORIAL }}
        className="fixed inset-0 z-50 bg-[#020202] pointer-events-none"
      />
    );
  }

  return (
    <motion.div
      aria-label="Loading portfolio"
      initial={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
      animate={
        exiting
          ? { opacity: 0, clipPath: 'inset(0% 0% 100% 0%)' }
          : { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }
      }
      transition={{ duration: isMobile ? 0.5 : 0.65, ease: EASE_EDITORIAL }}
      className="fixed inset-0 z-50 bg-[#020202] text-[#FFFFFF] flex flex-col items-center justify-center px-6 sm:px-8 overflow-hidden"
    >
      {/* Background grid & soft mint glow fading in gradually */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.65 }}
        transition={{ delay: 0.15, duration: 0.9, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 bg-editorial-grid"
      />

      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1.04 }}
        transition={{ duration: 1.4, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(0,246,172,0.06) 0%, rgba(11,11,11,0.22) 38%, rgba(2,2,2,0) 68%)',
        }}
      />

      {/* Center Stage: Brand Mark + Display Title + Mint Progress Line + Counter */}
      <motion.div
        animate={exiting ? { y: -24, opacity: 0 } : { y: 0, opacity: 1 }}
        transition={{ duration: 0.48, ease: EASE_EDITORIAL }}
        className="relative z-10 w-full max-w-md text-center space-y-6"
      >
        <motion.p
          initial={{ opacity: 0, y: 8, letterSpacing: '0.34em' }}
          animate={{ opacity: 0.95, y: 0, letterSpacing: '0.26em' }}
          transition={{ delay: 0.08, duration: 0.45, ease: EASE_EDITORIAL }}
          className="font-mono-tabular text-[11px] uppercase text-[#00F6AC]"
        >
          SHAMIR.VK
        </motion.p>

        <div className="overflow-hidden">
          <motion.h2
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: '0%' }}
            transition={{ delay: 0.2, duration: 0.58, ease: EASE_EDITORIAL }}
            className="font-editorial text-4xl sm:text-6xl font-extrabold uppercase tracking-[-0.03em] text-[#FFFFFF] select-none"
          >
            SHAMIR VK
          </motion.h2>
        </div>

        {/* Thin Mint Progress Line + Live Percentage */}
        <div className="w-full max-w-xs mx-auto space-y-2.5">
          <div className="relative h-[2px] w-full bg-[#1E1E1E] overflow-hidden">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: isMobile ? 0.95 : 1.45, ease: EASE_EDITORIAL }}
              style={{ transformOrigin: 'left' }}
              className="h-full w-full bg-[#00F6AC] shadow-[0_0_12px_rgba(0,246,172,0.55)]"
            />
          </div>

          <div className="flex items-center justify-between font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#8A8A8A]">
            <span>GRAPHIC DESIGNER</span>
            <span className="text-[#00F6AC] tabular-nums">{String(progress).padStart(2, '0')}%</span>
          </div>
        </div>
      </motion.div>

      <button
        type="button"
        onClick={handleSkip}
        className="absolute bottom-7 right-7 font-mono-tabular text-[11px] tracking-[0.18em] uppercase text-[#8A8A8A] hover:text-[#00F6AC] transition-colors cursor-pointer"
      >
        Skip
      </button>
    </motion.div>
  );
}
