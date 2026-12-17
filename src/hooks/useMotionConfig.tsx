import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useInView, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react';

export const STUDIO_EASE = [0.22, 1, 0.36, 1] as const;

interface MotionCapabilities {
  reducedMotion: boolean;
  isMobile: boolean;
  isFinePointer: boolean;
}

let cachedCaps: MotionCapabilities = {
  reducedMotion: false,
  isMobile: false,
  isFinePointer: false,
};
const listeners = new Set<() => void>();
let mediaBound = false;

function readMediaCapabilities(): MotionCapabilities {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return cachedCaps;
  }
  return {
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    isMobile: window.matchMedia('(max-width: 767px)').matches,
    isFinePointer: window.matchMedia('(pointer: fine) and (hover: hover)').matches,
  };
}

function ensureMediaListeners() {
  if (mediaBound || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
  mediaBound = true;
  cachedCaps = readMediaCapabilities();

  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqMobile = window.matchMedia('(max-width: 767px)');
  const mqFine = window.matchMedia('(pointer: fine) and (hover: hover)');

  const notify = () => {
    cachedCaps = readMediaCapabilities();
    listeners.forEach((fn) => fn());
  };

  mqReduced.addEventListener?.('change', notify);
  mqMobile.addEventListener?.('change', notify);
  mqFine.addEventListener?.('change', notify);
}

export function useMotionCapabilities(): MotionCapabilities {
  const [caps, setCaps] = useState<MotionCapabilities>(() => readMediaCapabilities());

  useEffect(() => {
    ensureMediaListeners();
    setCaps(cachedCaps);
    const onUpdate = () => setCaps(cachedCaps);
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  return caps;
}

/**
 * Counts a metric value like "50+", "30+", "5+", "100%", or numeric percentage from 0 to target once in view.
 */
export function AnimatedCounter({
  value,
  durationMs = 1100,
  className = '',
}: {
  value: string | number;
  durationMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const { reducedMotion } = useMotionCapabilities();

  const raw = String(value);
  const match = raw.match(/^([^\d]*)(\d+)(.*)$/);
  const prefix = match ? match[1] : '';
  const targetNum = match ? parseInt(match[2], 10) : null;
  const suffix = match ? match[3] : '';

  const [displayNum, setDisplayNum] = useState<number>(targetNum ?? 0);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (targetNum === null) return;
    if (reducedMotion) {
      setDisplayNum(targetNum);
      return;
    }
    if (!inView || hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;

    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayNum(Math.round(targetNum * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayNum(targetNum);
      }
    };

    setDisplayNum(0);
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, targetNum, durationMs, reducedMotion]);

  if (targetNum === null) {
    return (
      <span ref={ref} className={className}>
        {raw}
      </span>
    );
  }

  return (
    <span ref={ref} className={className}>
      {prefix}
      {displayNum}
      {suffix}
    </span>
  );
}

/**
 * Character-by-character architectural display reveal.
 * Uses opacity + translateY(100%) -> 0% + blur(10px) -> 0px on desktop (blur skipped on mobile).
 * Supports both scroll-triggered (`trigger="inView"`) and controlled hero timing (`trigger="controlled"`).
 */
export function LetterBlurReveal({
  text,
  delay = 0,
  stagger = 0.026,
  initialY = 80,
  blurPx = 8,
  className = '',
  trigger = 'inView',
  active = true,
}: {
  text: string;
  delay?: number;
  stagger?: number;
  initialY?: number | string;
  blurPx?: number;
  className?: string;
  trigger?: 'inView' | 'controlled';
  active?: boolean;
}) {
  const { reducedMotion, isMobile } = useMotionCapabilities();
  const words = text.split(' ');

  if (reducedMotion) {
    return <span className={className}>{text}</span>;
  }

  let charCounter = 0;

  return (
    <span className={className} aria-label={text}>
      {words.map((word, wIdx) => (
        <span key={`${word}-${wIdx}`} className="inline-block whitespace-nowrap mr-[0.26em] last:mr-0">
          {Array.from(word).map((ch, cIdx) => {
            const idx = charCounter++;
            const resolvedY = isMobile && typeof initialY === 'number' ? Math.min(40, initialY) : initialY;
            const initialState = {
              opacity: 0,
              y: resolvedY,
              filter: isMobile ? 'blur(0px)' : `blur(${blurPx}px)`,
            };
            const targetState = {
              opacity: 1,
              y: 0,
              filter: 'blur(0px)',
            };
            const charDelay = delay + idx * (isMobile ? stagger * 0.65 : stagger);

            return (
              <span key={`${ch}-${cIdx}`} className="inline-block overflow-hidden align-bottom">
                {trigger === 'controlled' ? (
                  <motion.span
                    aria-hidden="true"
                    initial={initialState}
                    animate={active ? targetState : initialState}
                    transition={{
                      duration: isMobile ? 0.48 : 0.68,
                      delay: charDelay,
                      ease: STUDIO_EASE,
                    }}
                    className="inline-block"
                  >
                    {ch}
                  </motion.span>
                ) : (
                  <motion.span
                    aria-hidden="true"
                    initial={initialState}
                    whileInView={targetState}
                    viewport={{ once: true, amount: 'some' }}
                    transition={{
                      duration: isMobile ? 0.48 : 0.68,
                      delay: charDelay,
                      ease: STUDIO_EASE,
                    }}
                    className="inline-block"
                  >
                    {ch}
                  </motion.span>
                )}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}

/**
 * Word-by-word sequential split reveal inside overflow clipping masks.
 */
export function WordSplitReveal({
  text,
  delay = 0,
  stagger = 0.045,
  className = '',
  trigger = 'inView',
  active = true,
}: {
  text: string;
  delay?: number;
  stagger?: number;
  className?: string;
  trigger?: 'inView' | 'controlled';
  active?: boolean;
}) {
  const { reducedMotion, isMobile } = useMotionCapabilities();
  const words = text.split(/\s+/).filter(Boolean);

  if (reducedMotion) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className} aria-label={text}>
      {words.map((word, idx) => {
        const wordDelay = delay + idx * (isMobile ? stagger * 0.6 : stagger);
        const initialState = { opacity: 0, y: '105%' };
        const targetState = { opacity: 1, y: '0%' };

        return (
          <span key={`${word}-${idx}`} className="inline-block overflow-hidden align-bottom mr-[0.28em] last:mr-0">
            {trigger === 'controlled' ? (
              <motion.span
                aria-hidden="true"
                initial={initialState}
                animate={active ? targetState : initialState}
                transition={{ duration: isMobile ? 0.45 : 0.62, delay: wordDelay, ease: STUDIO_EASE }}
                className="inline-block"
              >
                {word}
              </motion.span>
            ) : (
              <motion.span
                aria-hidden="true"
                initial={initialState}
                whileInView={targetState}
                viewport={{ once: true, amount: 'some' }}
                transition={{ duration: isMobile ? 0.45 : 0.62, delay: wordDelay, ease: STUDIO_EASE }}
                className="inline-block"
              >
                {word}
              </motion.span>
            )}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Text/line mask reveal behind an overflow-hidden frame.
 */
export function MaskedLineReveal({
  children,
  delay = 0,
  className = '',
  trigger = 'inView',
  active = true,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  trigger?: 'inView' | 'controlled';
  active?: boolean;
}) {
  const { reducedMotion, isMobile } = useMotionCapabilities();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const initialState = { opacity: 0, y: '100%' };
  const targetState = { opacity: 1, y: '0%' };

  return (
    <div className={`overflow-hidden ${className}`}>
      {trigger === 'controlled' ? (
        <motion.div
          initial={initialState}
          animate={active ? targetState : initialState}
          transition={{ duration: isMobile ? 0.46 : 0.68, delay, ease: STUDIO_EASE }}
        >
          {children}
        </motion.div>
      ) : (
        <motion.div
          initial={initialState}
          whileInView={targetState}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: isMobile ? 0.46 : 0.68, delay, ease: STUDIO_EASE }}
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}

/**
 * Architectural corner frame brackets drawn with GPU scaleX/scaleY transforms.
 */
export function CornerFrameDraw({
  delay = 0.2,
  size = 18,
  active = true,
  controlled = false,
}: {
  delay?: number;
  size?: number;
  active?: boolean;
  controlled?: boolean;
}) {
  const { reducedMotion } = useMotionCapabilities();

  if (reducedMotion) {
    return null;
  }

  const lineStyle = {
    borderColor: 'var(--svk-accent)',
  };

  const animProps = (axis: 'x' | 'y', d: number) =>
    controlled
      ? {
          initial: axis === 'x' ? { scaleX: 0 } : { scaleY: 0 },
          animate: active ? (axis === 'x' ? { scaleX: 1 } : { scaleY: 1 }) : axis === 'x' ? { scaleX: 0 } : { scaleY: 0 },
          transition: { duration: 0.55, delay: d, ease: STUDIO_EASE },
        }
      : {
          initial: axis === 'x' ? { scaleX: 0 } : { scaleY: 0 },
          whileInView: axis === 'x' ? { scaleX: 1 } : { scaleY: 1 },
          viewport: { once: true, amount: 0.3 },
          transition: { duration: 0.55, delay: d, ease: STUDIO_EASE },
        };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.015]"
    >
      {/* Top-left corner */}
      <motion.span
        {...animProps('x', delay)}
        style={{ ...lineStyle, width: size, transformOrigin: 'left' }}
        className="absolute top-3 left-3 h-[1px] border-t"
      />
      <motion.span
        {...animProps('y', delay + 0.05)}
        style={{ ...lineStyle, height: size, transformOrigin: 'top' }}
        className="absolute top-3 left-3 w-[1px] border-l"
      />

      {/* Top-right corner */}
      <motion.span
        {...animProps('x', delay + 0.08)}
        style={{ ...lineStyle, width: size, transformOrigin: 'right' }}
        className="absolute top-3 right-3 h-[1px] border-t"
      />
      <motion.span
        {...animProps('y', delay + 0.13)}
        style={{ ...lineStyle, height: size, transformOrigin: 'top' }}
        className="absolute top-3 right-3 w-[1px] border-r"
      />

      {/* Bottom-left corner */}
      <motion.span
        {...animProps('x', delay + 0.14)}
        style={{ ...lineStyle, width: size, transformOrigin: 'left' }}
        className="absolute bottom-3 left-3 h-[1px] border-b"
      />
      <motion.span
        {...animProps('y', delay + 0.19)}
        style={{ ...lineStyle, height: size, transformOrigin: 'bottom' }}
        className="absolute bottom-3 left-3 w-[1px] border-l"
      />

      {/* Bottom-right corner */}
      <motion.span
        {...animProps('x', delay + 0.2)}
        style={{ ...lineStyle, width: size, transformOrigin: 'right' }}
        className="absolute bottom-3 right-3 h-[1px] border-b"
      />
      <motion.span
        {...animProps('y', delay + 0.25)}
        style={{ ...lineStyle, height: size, transformOrigin: 'bottom' }}
        className="absolute bottom-3 right-3 w-[1px] border-r"
      />
    </div>
  );
}

/**
 * Consistent scroll-triggered block reveal (opacity 0, y: 36 -> 0).
 */
export function RevealBlock({
  children,
  delay = 0,
  className = '',
  distance = 36,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  distance?: number;
}) {
  const { reducedMotion, isMobile } = useMotionCapabilities();

  if (reducedMotion) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.25 }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{
        opacity: 0,
        y: isMobile ? Math.min(16, distance) : distance,
        scale: isMobile ? 0.99 : 0.98,
      }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: isMobile ? 0.45 : 0.72,
        delay: isMobile ? Math.min(delay, 0.15) : delay,
        ease: STUDIO_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Rectangular image mask reveal with exhibition scale (1.08 -> 1) and desktop blur-to-sharp settle.
 */
export function ImageMaskReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const { reducedMotion, isMobile } = useMotionCapabilities();

  if (reducedMotion) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 'some' }}
        transition={{ duration: 0.25 }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{
        opacity: 0,
        clipPath: 'inset(12% 0% 0% 0%)',
        scale: isMobile ? 1.02 : 1.05,
      }}
      whileInView={{
        opacity: 1,
        clipPath: 'inset(0% 0% 0% 0%)',
        scale: 1,
      }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: isMobile ? 0.5 : 0.8,
        delay,
        ease: STUDIO_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Desktop-only subtle cursor-reactive exhibition perspective & depth frame (disabled on touch/mobile/reduced-motion).
 */
export function ExhibitionDistortionFrame({
  children,
  className = '',
  tilt = false,
}: {
  children: ReactNode;
  className?: string;
  tilt?: boolean;
}) {
  const { reducedMotion, isMobile, isFinePointer } = useMotionCapabilities();
  const shiftX = useMotionValue(0);
  const shiftY = useMotionValue(0);
  const rotateXVal = useMotionValue(0);
  const rotateYVal = useMotionValue(0);
  const scaleVal = useMotionValue(1);

  const springX = useSpring(shiftX, { stiffness: 180, damping: 24, mass: 0.5 });
  const springY = useSpring(shiftY, { stiffness: 180, damping: 24, mass: 0.5 });
  const springRotateX = useSpring(rotateXVal, { stiffness: 180, damping: 24, mass: 0.5 });
  const springRotateY = useSpring(rotateYVal, { stiffness: 180, damping: 24, mass: 0.5 });
  const springScale = useSpring(scaleVal, { stiffness: 200, damping: 26 });

  const disabled = reducedMotion || isMobile || !isFinePointer;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const ry = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    shiftX.set(Math.max(-5, Math.min(5, rx * 5)));
    shiftY.set(Math.max(-5, Math.min(5, ry * 5)));
    if (tilt) {
      rotateYVal.set(Math.max(-2.5, Math.min(2.5, rx * 2.5)));
      rotateXVal.set(Math.max(-2.5, Math.min(2.5, -ry * 2.5)));
    }
    scaleVal.set(1.012);
  };

  const handleLeave = () => {
    if (disabled) return;
    shiftX.set(0);
    shiftY.set(0);
    rotateXVal.set(0);
    rotateYVal.set(0);
    scaleVal.set(1);
  };

  return (
    <motion.div
      onMouseMove={disabled ? undefined : handleMove}
      onMouseLeave={disabled ? undefined : handleLeave}
      style={
        disabled
          ? undefined
          : {
              x: springX,
              y: springY,
              rotateX: tilt ? springRotateX : 0,
              rotateY: tilt ? springRotateY : 0,
              transformPerspective: tilt ? 1100 : undefined,
              scale: springScale,
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * GPU-accelerated horizontal line reveal (scaleX 0 -> 1 once on viewport entry).
 */
export function HorizontalLineDraw({
  className = '',
  delay = 0,
}: {
  className?: string;
  delay?: number;
}) {
  const { reducedMotion } = useMotionCapabilities();

  if (reducedMotion) {
    return <div className={`h-[1px] w-full bg-[var(--svk-border)] ${className}`} />;
  }

  return (
    <motion.div
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: 0.85, delay, ease: STUDIO_EASE }}
      style={{ transformOrigin: 'left' }}
      className={`h-[1px] w-full bg-[var(--svk-border)] ${className}`}
    />
  );
}

/**
 * Subtle magnetic cursor pull (max 3–5px) on desktop fine-pointer devices only.
 */
export function MagneticWrap({
  children,
  strength = 4,
  className = '',
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const { reducedMotion, isMobile, isFinePointer } = useMotionCapabilities();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 260, damping: 24, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 260, damping: 24, mass: 0.4 });

  const disabled = reducedMotion || isMobile || !isFinePointer;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    x.set(Math.max(-strength, Math.min(strength, relX * strength)));
    y.set(Math.max(-strength, Math.min(strength, relY * strength)));
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  if (disabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ x: springX, y: springY }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Architectural clip-path mask reveal (upward or left-to-right) for editorial section headlines.
 */
export function ClipRevealHeading({
  children,
  delay = 0,
  direction = 'left',
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  direction?: 'up' | 'left';
  className?: string;
}) {
  const { reducedMotion, isMobile } = useMotionCapabilities();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const initialClip = direction === 'left' ? 'inset(0% 100% 0% 0%)' : 'inset(100% 0% 0% 0%)';

  return (
    <motion.div
      initial={{
        opacity: 0,
        clipPath: initialClip,
        y: isMobile ? 12 : 22,
        filter: isMobile ? 'blur(0px)' : 'blur(6px)',
      }}
      whileInView={{
        opacity: 1,
        clipPath: 'inset(0% 0% 0% 0%)',
        y: 0,
        filter: 'blur(0px)',
      }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: isMobile ? 0.45 : 0.72,
        delay,
        ease: STUDIO_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Horizontal editorial slide-in reveal for ledger rows and architectural blocks.
 */
export function HorizontalSlideReveal({
  children,
  delay = 0,
  direction = 'left',
  distance = 28,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  direction?: 'left' | 'right';
  distance?: number;
  className?: string;
}) {
  const { reducedMotion, isMobile } = useMotionCapabilities();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const offset = isMobile ? Math.min(14, distance) : distance;
  const initialX = direction === 'left' ? -offset : offset;

  return (
    <motion.div
      initial={{ opacity: 0, x: initialX }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: isMobile ? 0.42 : 0.64,
        delay: isMobile ? Math.min(delay, 0.14) : delay,
        ease: STUDIO_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Subtle near-black architectural background typography fading in gently behind headings.
 */
export function GiantBgWord({
  word,
  direction = 1,
  className = '',
}: {
  word: string;
  direction?: 1 | -1;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { reducedMotion, isMobile } = useMotionCapabilities();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const x = useTransform(scrollYProgress, [0, 1], [-32 * direction, 32 * direction]);

  return (
    <motion.div
      ref={ref}
      aria-hidden="true"
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 1.1, ease: STUDIO_EASE }}
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    >
      <motion.span
        style={!reducedMotion && !isMobile ? { x } : undefined}
        className="block font-editorial font-extrabold uppercase leading-[0.82] tracking-[-0.04em] text-[#FFFFFF]/[0.022] whitespace-nowrap"
      >
        {word}
      </motion.span>
    </motion.div>
  );
}

/**
 * Desktop-only micro cursor shift (2-4px) for oversized editorial display headings.
 */
export function CursorShiftHeading({
  children,
  strength = 4,
  className = '',
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const { reducedMotion, isMobile, isFinePointer } = useMotionCapabilities();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 160, damping: 24, mass: 0.5 });
  const springY = useSpring(y, { stiffness: 160, damping: 24, mass: 0.5 });

  const disabled = reducedMotion || isMobile || !isFinePointer;

  if (disabled) {
    return <div className={className}>{children}</div>;
  }

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const ry = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    x.set(Math.max(-strength, Math.min(strength, rx * strength)));
    y.set(Math.max(-strength, Math.min(strength, ry * strength)));
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ x: springX, y: springY }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

