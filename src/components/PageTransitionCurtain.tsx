import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocation } from 'react-router-dom';
import { STUDIO_EASE, useMotionCapabilities } from '../hooks/useMotionConfig';

export function PageTransitionCurtain() {
  const location = useLocation();
  const { reducedMotion, isMobile } = useMotionCapabilities();
  const firstMountRef = useRef(true);
  const prevPathRef = useRef(location.pathname);
  const [transitioning, setTransitioning] = useState(false);

  useEffect(() => {
    if (firstMountRef.current) {
      firstMountRef.current = false;
      prevPathRef.current = location.pathname;
      return;
    }
    if (prevPathRef.current === location.pathname) return;
    prevPathRef.current = location.pathname;

    if (location.pathname.startsWith('/admin')) return;

    setTransitioning(true);
    const duration = reducedMotion ? 180 : isMobile ? 300 : 420;
    const t = window.setTimeout(() => setTransitioning(false), duration);
    return () => window.clearTimeout(t);
  }, [location.pathname, reducedMotion, isMobile]);

  return (
    <AnimatePresence>
      {transitioning && (
        <motion.div
          aria-hidden="true"
          initial={
            reducedMotion
              ? { opacity: 0.85 }
              : { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }
          }
          animate={
            reducedMotion
              ? { opacity: 0 }
              : { clipPath: 'inset(0% 0% 100% 0%)', opacity: 0.96 }
          }
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.18 : isMobile ? 0.28 : 0.4, ease: STUDIO_EASE }}
          className="fixed inset-0 z-[70] bg-[#020202] border-b-2 border-[#00F6AC]/70 shadow-[0_0_24px_rgba(0,246,172,0.22)] pointer-events-none"
        />
      )}
    </AnimatePresence>
  );
}
