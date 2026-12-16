import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { STUDIO_EASE, useMotionCapabilities } from '../hooks/useMotionConfig';

type CursorVariant = 'default' | 'project' | 'image' | 'explore' | 'button' | 'link';

export function CustomCursor() {
  const { reducedMotion, isMobile, isFinePointer } = useMotionCapabilities();
  const enabled = !reducedMotion && !isMobile && isFinePointer;

  const [visible, setVisible] = useState(false);
  const [variant, setVariant] = useState<CursorVariant>('default');

  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);
  const x = useSpring(rawX, { stiffness: 520, damping: 38, mass: 0.35 });
  const y = useSpring(rawY, { stiffness: 520, damping: 38, mass: 0.35 });

  useEffect(() => {
    if (!enabled) return;

    const handleMove = (e: MouseEvent) => {
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      setVisible(true);

      const target = e.target as HTMLElement | null;
      if (!target) {
        setVariant('default');
        return;
      }

      const annotated = target.closest('[data-cursor]') as HTMLElement | null;
      if (annotated) {
        const mode = annotated.dataset.cursor as CursorVariant;
        if (
          mode === 'project' ||
          mode === 'image' ||
          mode === 'explore' ||
          mode === 'button' ||
          mode === 'link'
        ) {
          setVariant(mode);
          return;
        }
      }

      if (target.closest('button, [role="button"]')) {
        setVariant('button');
      } else if (target.closest('a')) {
        setVariant('link');
      } else {
        setVariant('default');
      }
    };

    const handleLeave = () => setVisible(false);

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, [enabled, rawX, rawY]);

  if (!enabled || !visible) return null;

  const isLabeled = variant === 'project' || variant === 'image' || variant === 'explore';
  const size = isLabeled ? 66 : variant === 'button' ? 30 : variant === 'link' ? 24 : 12;

  return (
    <motion.div
      aria-hidden="true"
      style={{
        x,
        y,
        translateX: '-50%',
        translateY: '-50%',
      }}
      animate={{
        width: size,
        height: size,
        opacity: visible ? 1 : 0,
      }}
      transition={{ duration: 0.2, ease: STUDIO_EASE }}
      className={`pointer-events-none fixed top-0 left-0 z-[90] rounded-full flex items-center justify-center select-none ${
        isLabeled
          ? 'bg-[var(--svk-accent)] text-[var(--svk-accent-ink)] shadow-[0_0_20px_rgba(0,246,172,0.28)]'
          : variant === 'button' || variant === 'link'
            ? 'border border-[var(--svk-accent)] bg-[var(--svk-accent)]/12'
            : 'border border-[#FFFFFF]/60 bg-[#FFFFFF]/10 mix-blend-difference'
      }`}
    >
      {variant === 'project' && (
        <span className="font-mono-tabular text-[10px] font-semibold tracking-widest">VIEW</span>
      )}
      {variant === 'image' && (
        <span className="font-mono-tabular text-[10px] font-semibold tracking-widest">OPEN</span>
      )}
      {variant === 'explore' && (
        <span className="font-mono-tabular text-[9px] font-semibold tracking-widest">EXPLORE</span>
      )}
    </motion.div>
  );
}
