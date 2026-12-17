import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { isSafeDisplayUrl } from '../utils/appearance';

interface ProjectVisualProps {
  src: string;
  alt: string;
  title: string;
  subtitle?: string;
  className?: string;
  priority?: boolean;
}

function MementoSpecimenArtwork({ title }: { title: string }) {
  return (
    <div className="relative w-full h-full flex items-center justify-center bg-[#020202] overflow-hidden select-none">
      <svg
        viewBox="0 0 800 600"
        className="w-full h-full object-cover"
        role="img"
        aria-label={title}
      >
        <rect width="800" height="600" fill="#020202" />

        {/* Architectural subtle grid */}
        <g stroke="#1E1E1E" strokeWidth="1">
          <line x1="120" y1="0" x2="120" y2="600" />
          <line x1="680" y1="0" x2="680" y2="600" />
          <line x1="0" y1="90" x2="800" y2="90" />
          <line x1="0" y1="510" x2="800" y2="510" />
        </g>

        {/* Commemorative plaque silhouette */}
        <rect
          x="210"
          y="78"
          width="380"
          height="444"
          rx="4"
          fill="#0B0B0B"
          stroke="#00F6AC"
          strokeWidth="1.5"
        />
        <rect
          x="228"
          y="96"
          width="344"
          height="408"
          rx="2"
          fill="none"
          stroke="#1E1E1E"
          strokeWidth="1"
        />

        {/* Ceremonial geometric seal */}
        <circle cx="400" cy="242" r="76" fill="none" stroke="#00F6AC" strokeWidth="1.5" />
        <circle cx="400" cy="242" r="58" fill="none" stroke="#00D696" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="4 4" />
        <polygon points="400,180 446,242 400,304 354,242" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
        <circle cx="400" cy="242" r="10" fill="#00F6AC" />

        {/* Foil typography lines */}
        <text
          x="400"
          y="366"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="24"
          fontFamily="Bricolage Grotesque, sans-serif"
          letterSpacing="5"
        >
          COMMEMORATIVE
        </text>
        <text
          x="400"
          y="398"
          textAnchor="middle"
          fill="#00F6AC"
          fontSize="13"
          fontFamily="JetBrains Mono, monospace"
          letterSpacing="4"
        >
          ARCHIVE EDITION · PRINT
        </text>
        <line x1="320" y1="422" x2="480" y2="422" stroke="#1E1E1E" strokeWidth="1" />
        <text
          x="400"
          y="452"
          textAnchor="middle"
          fill="#8A8A8A"
          fontSize="11"
          fontFamily="DM Sans, sans-serif"
          letterSpacing="2.5"
        >
          SHAMIR VK ATELIER
        </text>
      </svg>
    </div>
  );
}

function isVideoAssetUrl(url: string): boolean {
  const clean = url.split('#')[0].split('?')[0].toLowerCase();
  return clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.endsWith('.mov') || clean.endsWith('.m4v');
}

export function ProjectVisual({ src, alt, title, subtitle, className = '', priority = false }: ProjectVisualProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(priority);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setFailed(false);
    if (priority) {
      setLoaded(true);
      return;
    }
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src, priority]);

  if (src === 'svg:memento') {
    return (
      <div className={`w-full h-full overflow-hidden ${className}`}>
        <MementoSpecimenArtwork title={title} />
      </div>
    );
  }

  if (!src || !isSafeDisplayUrl(src) || failed) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#0B0B0B] ${className}`}
      >
        <div className="w-11 h-11 rounded-full border border-[#1E1E1E] flex items-center justify-center mb-3 text-[var(--svk-accent)]">
          <ImageIcon className="w-5 h-5" />
        </div>
        <p className="font-editorial text-xl tracking-wide text-[var(--svk-text)]">{title}</p>
        {subtitle && <p className="text-xs text-[var(--svk-muted)] mt-1">{subtitle}</p>}
      </div>
    );
  }

  const fitClass = /\bobject-(cover|contain|fill|none|scale-down)\b/.test(className) ? '' : 'object-cover';

  if (isVideoAssetUrl(src)) {
    return (
      <video
        src={src}
        autoPlay
        muted
        loop
        playsInline
        preload={priority ? 'auto' : 'metadata'}
        aria-label={alt}
        onError={() => setFailed(true)}
        className={`w-full h-full ${fitClass} ${className}`}
      />
    );
  }

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`w-full h-full ${fitClass} ${className} transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        loaded ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}
