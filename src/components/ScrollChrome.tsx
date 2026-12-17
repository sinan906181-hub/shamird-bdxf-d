import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { STUDIO_EASE, useMotionCapabilities } from '../hooks/useMotionConfig';

export function ScrollChrome() {
  const { reducedMotion } = useMotionCapabilities();
  const { scrollYProgress, scrollY } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 280, damping: 32, mass: 0.25 });
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    return scrollY.on('change', (latest) => {
      setShowTop(latest > 500);
    });
  }, [scrollY]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <>
      {/* Subtle Top Scroll Progress Bar */}
      <motion.div
        aria-hidden="true"
        style={{
          scaleX: reducedMotion ? scrollYProgress : smoothProgress,
          transformOrigin: 'left',
          backgroundColor: 'var(--svk-accent)',
        }}
        className="fixed top-0 left-0 right-0 h-[2px] z-50 pointer-events-none opacity-85"
      />

      {/* Floating Back-to-Top Button */}
      <AnimatePresence>
        {showTop && (
          <motion.button
            type="button"
            aria-label="Scroll back to top"
            onClick={scrollToTop}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : 14 }}
            transition={{ duration: 0.25, ease: STUDIO_EASE }}
            data-cursor="button"
            className="group fixed bottom-6 right-6 z-40 w-11 h-11 inline-flex items-center justify-center border border-[var(--svk-border)] bg-[var(--svk-surface)]/90 backdrop-blur-md text-[var(--svk-text)] hover:border-[var(--svk-accent)] hover:text-[var(--svk-accent)] hover:scale-[1.04] active:scale-[0.96] transition-[transform,border-color,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shadow-lg"
            style={{ borderRadius: 'var(--svk-btn-radius)' }}
          >
            <ArrowUp className="w-4 h-4 group-hover:-translate-y-0.5 transition-transform duration-200" />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
