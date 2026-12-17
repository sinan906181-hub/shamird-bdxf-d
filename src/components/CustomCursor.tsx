import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { STUDIO_EASE, useMotionCapabilities } from '../hooks/useMotionConfig';

type CursorVariant = 'default' | 'project' | 'image' | 'explore' | 'button' | 'link';

export function CustomCursor() {
  const { reducedMotion, isMobile, isFinePointer } = useMotionCapabilities();
  const enabled = !reducedMotion && !isMobile && isFinePointer;

  const [visible, setVisible] = useState(false);
  const [variant, setVariant] = useState<CursorVariant>('default');

  const visibleRef = useRef(false);
  const variantRef = useRef<CursorVariant>('default');

  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);
  const x = useSpring(rawX, { stiffness: 520, damping: 38, mass: 0.35 });
  const y = useSpring(rawY, { stiffness: 520, damping: 38, mass: 0.35 });

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const handleMove = (e: MouseEvent) => {
      rawX.set(e.clientX);
      rawY.set(e.clientY);

      if (!visibleRef.current) {
        visibleRef.current = true;
        setVisible(true);
      }

      const target = e.target as HTMLElement | null;
      let nextVariant: CursorVariant = 'default';

      if (target) {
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
            nextVariant = mode;
          }
        } else if (target.closest('button, [role="button"]')) {
          nextVariant = 'button';
        } else if (target.closest('a')) {
          nextVariant = 'link';
        }
      }

      if (variantRef.current !== nextVariant) {
        variantRef.current = nextVariant;
        setVariant(nextVariant);
      }
    };

    const handleLeave = () => {
      if (visibleRef.current) {
        visibleRef.current = false;
        setVisible(false);
      }
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, [enabled, rawX, rawY]);

  if (!enabled || !visible) return null;

  const isLabeled = variant === 'project' || variant === 'image' || variant === 'explore';
  const targetScale = isLabeled ? 1 : variant === 'button' ? 0.45 : variant === 'link' ? 0.36 : 0.18;

  return (
    <motion.div
      aria-hidden="true"
      style={{
        x,
        y,
        translateX: '-50%',
        translateY: '-50%',
        width: 66,
        height: 66,
      }}
      animate={{
        scale: targetScale,
        opacity: visible ? 1 : 0,
      }}
      transition={{ duration: 0.22, ease: STUDIO_EASE }}
      className={`pointer-events-none fixed top-0 left-0 z-[90] rounded-full flex items-center justify-center select-none will-change-transform ${
        isLabeled
          ? 'bg-[var(--svk-accent)] text-[var(--svk-accent-ink)] shadow-[0_0_20px_rgba(0,246,172,0.28)]'
          : variant === 'button' || variant === 'link'
            ? 'border-2 border-[var(--svk-accent)] bg-[var(--svk-accent)]/12'
            : 'border-[3px] border-[#FFFFFF]/70 bg-[#FFFFFF]/15 mix-blend-difference'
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
