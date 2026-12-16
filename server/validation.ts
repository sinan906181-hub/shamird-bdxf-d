import { z } from 'zod';

/**
 * Strips ASCII control characters (except newlines/tabs) and trims text safely.
 */
export function cleanText(input: string, maxLen = 5000): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Validates URLs to allow relative `/...` paths, `#...` anchors, `svg:...` presets, or `http:`/`https:`/`mailto:`/`tel:`.
 * Explicitly blocks `javascript:`, `vbscript:`, `data:` etc.
 */
export function normalizeExternalUrl(raw: string): string {
  const val = raw.trim();
  if (!val) return '';
  if (/^www\./i.test(val)) return `https://${val}`;
  return val;
}

export function isSafeUrl(raw: string): boolean {
  const val = normalizeExternalUrl(raw);
  if (!val) return true;
  if (val.startsWith('/') || val.startsWith('#') || val.startsWith('svg:')) return true;
  try {
    const parsed = new URL(val);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export const safeUrlSchema = z
  .string()
  .max(1000)
  .refine(isSafeUrl, { message: 'Invalid or unsafe URL scheme' });

export function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function detectImageMimeFromBytes(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' | null {
  if (buf.length < 12) return null;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // PNG
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP (RIFF....WEBP)
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  // GIF
  const gifHeader = buf.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') return 'image/gif';

  return null;
}

export function detectVideoMimeFromBytes(buf: Buffer): 'video/mp4' | 'video/webm' | null {
  if (buf.length < 12) return null;
  // MP4 / ISO Base Media File Format: 'ftyp' at bytes 4..8
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return 'video/mp4';
  }
  // WebM / Matroska EBML header: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return 'video/webm';
  }
  return null;
}

export function isPdfBuffer(buf: Buffer): boolean {
  if (buf.length < 5) return false;
  return buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

export const setupSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  password: z.string().min(1, 'Password is required').max(128),
});

export const contactSchema = z.object({
  name: z.string().min(2, 'Please enter your name').max(120),
  email: z.string().email('Please enter a valid email address').max(160),
  subject: z.string().min(2, 'Please enter a subject').max(180),
  message: z.string().min(10, 'Message must be at least 10 characters').max(4000),
  website: z.string().max(200).optional(), // honeypot
});

export const messageReplySchema = z.object({
  subject: z.string().trim().min(1, 'Subject is required').max(200),
  body: z.string().trim().min(2, 'Reply message cannot be empty').max(6000),
});

export const publishStatusSchema = z.enum(['draft', 'published', 'archived']);

export const projectSchema = z.object({
  title: z.string().min(1).max(160),
  slug: z.string().max(100).optional(),
  category: z.enum(['Branding', 'Poster', 'Logo', 'Video', 'Motion', 'Print', 'UI', 'Other']),
  description: z.string().min(1).max(500),
  longDescription: z.string().max(8000).default(''),
  client: z.string().max(160).default(''),
  year: z.string().max(20).default('2025'),
  tool: z.string().min(1).max(120),
  servicesUsed: z.array(z.string().max(80)).max(20).default([]),
  coverImage: safeUrlSchema.default(''),
  galleryImages: z.array(safeUrlSchema).max(20).default([]),
  videoUrl: safeUrlSchema.default(''),
  projectUrl: safeUrlSchema.default(''),
  credits: z.string().max(300).default(''),
  featured: z.boolean().default(false),
  status: publishStatusSchema.default('published'),
  publishAt: z.string().nullable().optional().default(null),
  seoTitle: z.string().max(160).default(''),
  seoDescription: z.string().max(320).default(''),
  ogImage: safeUrlSchema.default(''),
});

export const serviceSchema = z.object({
  number: z.string().min(1).max(10),
  title: z.string().min(1).max(100),
  description: z.string().min(1).max(400),
  icon: z.string().min(1).max(40).default('Layers'),
  learnMoreUrl: safeUrlSchema.default('#contact'),
  status: publishStatusSchema.default('published'),
  publishAt: z.string().nullable().optional().default(null),
});

export const skillSchema = z.object({
  name: z.string().min(1).max(80),
  percentage: z.number().int().min(1).max(100),
  icon: z.string().max(40).default('Layers'),
  category: z.string().min(1).max(60).default('Design'),
  status: publishStatusSchema.default('published'),
});

export const testimonialSchema = z.object({
  clientName: z.string().min(1).max(100),
  role: z.string().min(1).max(100),
  company: z.string().min(1).max(100),
  testimonial: z.string().min(5).max(800),
  avatarInitial: z.string().max(4).default(''),
  avatarUrl: safeUrlSchema.default(''),
  status: publishStatusSchema.default('published'),
  publishAt: z.string().nullable().optional().default(null),
});

export const resumeEntrySchema = z.object({
  entryType: z.enum(['timeline', 'achievement']),
  periodOrYear: z.string().min(1).max(40),
  title: z.string().min(1).max(140),
  organization: z.string().min(1).max(140),
  description: z.string().max(500).default(''),
  status: publishStatusSchema.default('published'),
});

export const reorderSchema = z.object({
  orderedIds: z.array(z.string().min(1).max(80)).min(1).max(200),
});

export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Must be a 6-digit hex color');

export const siteSettingsUpdateSchema = z.object({
  siteName: z.string().min(1).max(80).optional(),
  tagline: z.string().max(160).optional(),
  logoMark: z.string().max(10).optional(),
  logoUrl: safeUrlSchema.optional(),
  faviconUrl: safeUrlSchema.optional(),
  email: z.string().email().max(160).optional(),
  phone: z.string().min(3).max(40).optional(),
  location: z.string().min(2).max(160).optional(),
  footerText: z.string().max(400).optional(),
  heroBadge: z.string().max(100).optional(),
  heroHeading: z.string().max(140).optional(),
  heroRole: z.string().max(140).optional(),
  heroDescription: z.string().max(500).optional(),
  heroTags: z.array(z.string().max(50)).max(12).optional(),
  heroLocation: z.string().max(120).optional(),
  heroImage: safeUrlSchema.optional(),
  heroStat1Value: z.string().max(20).optional(),
  heroStat1Label: z.string().max(50).optional(),
  heroStat2Value: z.string().max(20).optional(),
  heroStat2Label: z.string().max(50).optional(),
  heroPrimaryCta: z.string().max(50).optional(),
  heroSecondaryCta: z.string().max(50).optional(),
  heroSocialCta: z.string().max(50).optional(),
  aboutHeading: z.string().max(100).optional(),
  aboutStatement: z.string().max(240).optional(),
  aboutBody1: z.string().max(1500).optional(),
  aboutBody2: z.string().max(1500).optional(),
  aboutTools: z.array(z.string().max(50)).max(20).optional(),
  aboutImage: safeUrlSchema.optional(),
  aboutStats: z
    .array(
      z.object({
        value: z.string().min(1).max(20),
        label: z.string().min(1).max(60),
      }),
    )
    .max(8)
    .optional(),
  socialLinks: z
    .object({
      instagram: safeUrlSchema,
      behance: safeUrlSchema,
      dribbble: safeUrlSchema,
      linkedin: safeUrlSchema,
      youtube: safeUrlSchema,
      pinterest: safeUrlSchema,
      facebook: safeUrlSchema,
      other: safeUrlSchema,
    })
    .optional(),
  navigationItems: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        label: z.string().min(1).max(40),
        sectionId: z.string().min(1).max(40),
        visible: z.boolean(),
      }),
    )
    .max(12)
    .optional(),
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().max(600).optional(),
  appearance: z
    .object({
      preset: z.enum(['electric-lime', 'obsidian-gold', 'monolith-silver', 'midnight-cobalt', 'ivory-editorial']),
      mode: z.enum(['dark', 'light']),
      accentColor: hexColorSchema,
      backgroundColor: hexColorSchema,
      textColor: hexColorSchema,
      buttonStyle: z.enum(['sharp', 'rounded', 'pill']),
      borderRadius: z.enum(['none', 'sm', 'md', 'lg']),
    })
    .optional(),
  seo: z
    .object({
      title: z.string().min(1).max(160),
      description: z.string().max(320),
      keywords: z.string().max(400),
      ogTitle: z.string().max(160),
      ogDescription: z.string().max(320),
      ogImage: safeUrlSchema,
    })
    .optional(),
});

export const adminAccountUpdateSchema = z.object({
  email: z.string().email().max(160).optional(),
  username: z
    .string()
    .min(3)
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/)
    .optional(),
  displayName: z.string().min(2).max(60).optional(),
  sessionTimeoutMinutes: z.number().int().min(5).max(1440).optional(),
  currentPassword: z.string().max(128).optional(),
  newPassword: z.string().min(8).max(128).optional(),
});
