import type { AppearanceSettings, SeoSettings, SiteSettings } from '../types/portfolio';

export const APPEARANCE_PRESETS: Record<
  AppearanceSettings['preset'],
  {
    label: string;
    description: string;
    settings: AppearanceSettings;
  }
> = {
  'electric-lime': {
    label: 'Mint Green',
    description: 'Pure black #020202 canvas, crisp white #FFFFFF typography, and mint green #00F6AC signature.',
    settings: {
      preset: 'electric-lime',
      mode: 'dark',
      accentColor: '#00F6AC',
      backgroundColor: '#020202',
      textColor: '#FFFFFF',
      buttonStyle: 'rounded',
      borderRadius: 'md',
    },
  },
  'obsidian-gold': {
    label: 'Obsidian & Gold',
    description: 'Deep charcoal canvas with warm champagne gold accents.',
    settings: {
      preset: 'obsidian-gold',
      mode: 'dark',
      accentColor: '#D4AF37',
      backgroundColor: '#0A0A0B',
      textColor: '#F5F5F2',
      buttonStyle: 'rounded',
      borderRadius: 'md',
    },
  },
  'monolith-silver': {
    label: 'Monolith Silver',
    description: 'Stark studio black with crisp platinum highlights.',
    settings: {
      preset: 'monolith-silver',
      mode: 'dark',
      accentColor: '#E4E4E7',
      backgroundColor: '#060607',
      textColor: '#FAFAFA',
      buttonStyle: 'sharp',
      borderRadius: 'sm',
    },
  },
  'midnight-cobalt': {
    label: 'Midnight Cobalt',
    description: 'Architectural slate canvas with refined cobalt blue.',
    settings: {
      preset: 'midnight-cobalt',
      mode: 'dark',
      accentColor: '#60A5FA',
      backgroundColor: '#090C12',
      textColor: '#F1F5F9',
      buttonStyle: 'rounded',
      borderRadius: 'md',
    },
  },
  'ivory-editorial': {
    label: 'Ivory Monograph',
    description: 'Warm museum paper light canvas with bronze ink accents.',
    settings: {
      preset: 'ivory-editorial',
      mode: 'light',
      accentColor: '#9A7426',
      backgroundColor: '#F6F5F0',
      textColor: '#121214',
      buttonStyle: 'rounded',
      borderRadius: 'md',
    },
  },
};

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const srgb = [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
}

function shiftHex(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const nr = clamp(r + amount);
  const ng = clamp(g + amount);
  const nb = clamp(b + amount);
  return `#${[nr, ng, nb].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

export function applyAppearanceToDocument(appearance: AppearanceSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = appearance.mode === 'dark';

  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const bg = /^#[0-9a-fA-F]{6}$/.test(appearance.backgroundColor)
    ? appearance.backgroundColor
    : isDark
      ? '#020202'
      : '#F6F5F0';
  const text = /^#[0-9a-fA-F]{6}$/.test(appearance.textColor)
    ? appearance.textColor
    : isDark
      ? '#FFFFFF'
      : '#121214';
  const accent = /^#[0-9a-fA-F]{6}$/.test(appearance.accentColor) ? appearance.accentColor : '#00F6AC';

  const isSignatureDark = isDark && bg.toLowerCase() === '#020202';
  const surface = isSignatureDark ? '#0B0B0B' : isDark ? shiftHex(bg, 9) : shiftHex(bg, 6);
  const surface2 = isSignatureDark ? '#141414' : isDark ? shiftHex(bg, 16) : shiftHex(bg, -6);
  const accent2 = accent.toUpperCase() === '#00F6AC' ? '#00D696' : shiftHex(accent, -24);
  const accentInk = getRelativeLuminance(accent) > 0.42 ? '#020202' : '#FFFFFF';

  const radiusMap: Record<AppearanceSettings['borderRadius'], string> = {
    none: '0px',
    sm: '6px',
    md: '12px',
    lg: '18px',
  };

  const btnRadiusMap: Record<AppearanceSettings['buttonStyle'], string> = {
    sharp: '2px',
    rounded: '8px',
    pill: '9999px',
  };

  root.style.setProperty('--svk-bg', bg);
  root.style.setProperty('--svk-surface', surface);
  root.style.setProperty('--svk-surface-2', surface2);
  root.style.setProperty('--svk-text', text);
  root.style.setProperty('--svk-muted', isDark ? '#8A8A8A' : '#57575F');
  root.style.setProperty('--svk-border', isDark ? '#1E1E1E' : 'rgba(18, 18, 20, 0.1)');
  root.style.setProperty('--svk-accent', accent);
  root.style.setProperty('--svk-accent-2', accent2);
  root.style.setProperty('--svk-accent-ink', accentInk);
  root.style.setProperty('--svk-radius', radiusMap[appearance.borderRadius] || '12px');
  root.style.setProperty('--svk-btn-radius', btnRadiusMap[appearance.buttonStyle] || '8px');
}

export function applySeoToDocument(seo: SeoSettings, settings?: SiteSettings, override?: Partial<SeoSettings>): void {
  if (typeof document === 'undefined') return;
  const title = override?.title?.trim() || seo.title || 'Shamir VK — Graphic Designer & Visual Creator';
  const description = override?.description?.trim() || seo.description;
  const ogTitle = override?.ogTitle?.trim() || seo.ogTitle || title;
  const ogDescription = override?.ogDescription?.trim() || seo.ogDescription || description;
  const ogImage = override?.ogImage?.trim() || seo.ogImage;

  document.title = title;

  const setMeta = (selector: string, attrName: 'name' | 'property', attrVal: string, content: string) => {
    if (!content) return;
    let el = document.querySelector(selector) as HTMLMetaElement | null;
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attrName, attrVal);
      document.head.appendChild(el);
    }
    el.content = content;
  };

  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta('meta[name="keywords"]', 'name', 'keywords', seo.keywords);
  setMeta('meta[property="og:title"]', 'property', 'og:title', ogTitle);
  setMeta('meta[property="og:description"]', 'property', 'og:description', ogDescription);
  setMeta('meta[property="og:image"]', 'property', 'og:image', ogImage);
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', ogTitle);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', ogDescription);

  if (settings?.faviconUrl && isSafeDisplayUrl(settings.faviconUrl)) {
    let link = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = settings.faviconUrl;
  }
}

export function isSafeDisplayUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  let val = url.trim();
  if (!val) return false;
  if (/^www\./i.test(val)) val = `https://${val}`;
  if (val.startsWith('/') || val.startsWith('#') || val.startsWith('svg:')) return true;
  try {
    const parsed = new URL(val);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Automatically optimizes uploaded images in-browser (max 1920px dimension, WebP compression)
 * before uploading to the server, reducing bandwidth & speeding up portfolio load times.
 */
export async function optimizeImageFile(file: File): Promise<{
  file: File;
  width: number | null;
  height: number | null;
  originalSize: number;
  optimizedSize: number;
}> {
  const originalSize = file.size;
  if (file.type === 'image/gif') {
    return { file, width: null, height: null, originalSize, optimizedSize: file.size };
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      const MAX_DIM = 1920;
      let width = img.naturalWidth;
      let height = img.naturalHeight;

      if (width > MAX_DIM || height > MAX_DIM) {
        const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(objUrl);
        resolve({ file, width: img.naturalWidth, height: img.naturalHeight, originalSize, optimizedSize: file.size });
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(objUrl);
          if (!blob || blob.size >= file.size) {
            resolve({ file, width, height, originalSize, optimizedSize: file.size });
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '');
          const optimized = new File([blob], `${baseName}.webp`, { type: 'image/webp' });
          resolve({
            file: optimized,
            width,
            height,
            originalSize,
            optimizedSize: optimized.size,
          });
        },
        'image/webp',
        0.86,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve({ file, width: null, height: null, originalSize, optimizedSize: file.size });
    };
    img.src = objUrl;
  });
}
