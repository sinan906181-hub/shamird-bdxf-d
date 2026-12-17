import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import multer from 'multer';
import nodemailer from 'nodemailer';
import { FALLBACK_PORTFOLIO_DATA } from '../src/data/fallbackPortfolio.ts';
import type {
  AdminAccountInfo,
  AdminBootstrapData,
  AdminDashboardStats,
  ContactMessage,
  MediaItem,
  Project,
  PublicPortfolioData,
  PublishStatus,
  ResumeEntry,
  ServiceItem,
  SiteSettings,
  SkillItem,
  TestimonialItem,
} from '../src/types/portfolio.ts';
import { buildDefaultCvPdfString } from './cvGenerator.ts';
import {
  cleanText,
  normalizeExternalUrl,
  toSlug,
} from './validation.ts';

export interface VercelReq extends IncomingMessage {
  method?: string;
  url?: string;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
  headers: Record<string, string | string[] | undefined>;
  file?: {
    originalname: string;
    buffer: Buffer;
    mimetype: string;
    size: number;
  };
}

export interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
  send: (body: string | Buffer) => void;
}

const TMP_STATE_PATH = '/tmp/svk-portfolio-state.json';
const TMP_MEDIA_DIR = '/tmp/svk-media';
const SESSION_COOKIE_NAME = 'svk_admin_session';

const FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

interface StoredAdminUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  passwordHash: string;
  sessionTimeoutMinutes: number;
}

export interface ServerlessState {
  settings: SiteSettings;
  projects: Project[];
  services: ServiceItem[];
  skills: SkillItem[];
  testimonials: TestimonialItem[];
  resumeEntries: ResumeEntry[];
  messages: ContactMessage[];
  media: MediaItem[];
  adminUser: StoredAdminUser | null;
  cvBase64: string | null;
}

export interface SessionPayload {
  jti: string;
  userId: string;
  email: string;
  username: string;
  displayName: string;
  rememberMe: boolean;
  timeoutMinutes: number;
  iat: number;
  exp: number;
}

const rateBuckets = new Map<string, number[]>();

function cloneData<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function buildInitialMedia(): MediaItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'med-hero',
      filename: 'profile-Beby89Yq_975facf8.jpg',
      originalName: 'shamir-vk-portrait.jpg',
      url: '/assets/aistudio/profile-Beby89Yq_975facf8.jpg',
      category: 'Profile',
      mimeType: 'image/jpeg',
      sizeBytes: 310000,
      width: 1200,
      height: 1200,
      altText: 'Shamir VK studio portrait',
      createdAt: now,
    },
    {
      id: 'med-poster',
      filename: 'Screenshot_2026-12-15_194327_e9a915d0.png',
      originalName: 'poster-design-photoshop.png',
      url: '/assets/aistudio/Screenshot_2026-12-15_194327_e9a915d0.png',
      category: 'Projects',
      mimeType: 'image/png',
      sizeBytes: 310000,
      width: 1080,
      height: 1350,
      altText: 'Poster design — Adobe Photoshop',
      createdAt: now,
    },
    {
      id: 'med-logo',
      filename: 'Screenshot_2026-12-15_194336_d9325038.png',
      originalName: 'logo-adab-illustrator.png',
      url: '/assets/aistudio/Screenshot_2026-12-15_194336_d9325038.png',
      category: 'Projects',
      mimeType: 'image/png',
      sizeBytes: 220000,
      width: 1080,
      height: 1080,
      altText: 'Logo — Adobe Illustrator',
      createdAt: now,
    },
    {
      id: 'med-video',
      filename: '321ed6a328506436770c47bedf5f33cf_720w_e744dbaf.mp4',
      originalName: 'content-video-capcut.mp4',
      url: '/assets/aistudio/321ed6a328506436770c47bedf5f33cf_720w_e744dbaf.mp4',
      category: 'Projects',
      mimeType: 'video/mp4',
      sizeBytes: 4200000,
      width: 720,
      height: 1280,
      altText: 'Content Video — CapCut',
      createdAt: now,
    },
    {
      id: 'med-motion',
      filename: '915ed8d36d3809d160b1bfef232bfd90_720w_ff336721.mp4',
      originalName: 'animation-video-after-effects.mp4',
      url: '/assets/aistudio/915ed8d36d3809d160b1bfef232bfd90_720w_ff336721.mp4',
      category: 'Projects',
      mimeType: 'video/mp4',
      sizeBytes: 2400000,
      width: 720,
      height: 1280,
      altText: 'Animation video — Adobe After Effects',
      createdAt: now,
    },
    {
      id: 'med-memento',
      filename: 'Screenshot_2026-12-15_194400_2ba4f183.png',
      originalName: 'memento-design-print.png',
      url: '/assets/aistudio/Screenshot_2026-12-15_194400_2ba4f183.png',
      category: 'Projects',
      mimeType: 'image/png',
      sizeBytes: 340000,
      width: 1080,
      height: 1350,
      altText: 'Memento Design — Print Design',
      createdAt: now,
    },
    {
      id: 'med-mockup',
      filename: 'Screenshot_2026-12-15_194414_4020585d.png',
      originalName: 'mockup-design-chatgpt.png',
      url: '/assets/aistudio/Screenshot_2026-12-15_194414_4020585d.png',
      category: 'Projects',
      mimeType: 'image/png',
      sizeBytes: 280000,
      width: 1080,
      height: 1080,
      altText: 'Mockup Design — ChatGPT',
      createdAt: now,
    },
  ];
}

let memoryState: ServerlessState | null = null;

export function getServerlessState(): ServerlessState {
  if (!memoryState) {
    try {
      if (fs.existsSync(TMP_STATE_PATH)) {
        const raw = fs.readFileSync(TMP_STATE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as ServerlessState;
        if (parsed && parsed.settings && Array.isArray(parsed.projects)) {
          memoryState = parsed;
        }
      }
    } catch {
      // Ignore corrupt tmp file and reseed cleanly
    }
  }

  if (!memoryState) {
    const seed = cloneData(FALLBACK_PORTFOLIO_DATA);
    memoryState = {
      settings: seed.settings,
      projects: seed.projects,
      services: seed.services,
      skills: seed.skills,
      testimonials: seed.testimonials,
      resumeEntries: seed.resumeEntries,
      messages: [],
      media: buildInitialMedia(),
      adminUser: null,
      cvBase64: null,
    };
    saveServerlessState(memoryState);
  }
  return memoryState;
}

export function saveServerlessState(state: ServerlessState): void {
  memoryState = state;
  try {
    fs.writeFileSync(TMP_STATE_PATH, JSON.stringify(state), 'utf8');
  } catch {
    // Ignore read-only tmp issues gracefully
  }
}

export function getMediaFilePath(filename: string): string | null {
  const cleanName = path.basename(filename);
  if (!cleanName || cleanName === '.' || cleanName === '..') return null;
  try {
    fs.mkdirSync(TMP_MEDIA_DIR, { recursive: true });
    const resolved = path.resolve(TMP_MEDIA_DIR, cleanName);
    if (!resolved.startsWith(TMP_MEDIA_DIR + path.sep)) return null;
    return resolved;
  } catch {
    return null;
  }
}

export function getConfiguredAdminPassword(): string {
  return process.env.ADMIN_PASSWORD?.trim() || process.env.ADMIN_PASSCODE?.trim() || '';
}

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;

  const envPass = getConfiguredAdminPassword();
  if (envPass) {
    const scope = process.env.VERCEL_PROJECT_ID || process.env.VERCEL_URL || 'svk-portfolio-session';
    return crypto.createHmac('sha256', envPass).update(scope).digest('hex');
  }
  return FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function isAdminInitialized(): boolean {
  if (getConfiguredAdminPassword().length > 0) return true;
  const state = getServerlessState();
  return Boolean(state.adminUser);
}

export function createInitialAdmin(password: string): {
  id: string;
  email: string;
  username: string;
  displayName: string;
  timeoutMinutes: number;
} {
  const state = getServerlessState();
  if (state.adminUser || getConfiguredAdminPassword().length > 0) {
    throw new Error('ALREADY_INITIALIZED');
  }
  const id = `adm-${crypto.randomUUID().slice(0, 8)}`;
  const email = (process.env.ADMIN_EMAIL || state.settings.email || 'shamirkarulai177@gmail.com')
    .trim()
    .toLowerCase();
  const user: StoredAdminUser = {
    id,
    email,
    username: 'admin',
    displayName: 'Shamir',
    passwordHash: hashPassword(password),
    sessionTimeoutMinutes: 60,
  };
  state.adminUser = user;
  saveServerlessState(state);
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    timeoutMinutes: user.sessionTimeoutMinutes,
  };
}

export function authenticateAdminByPassword(password: string): {
  id: string;
  email: string;
  username: string;
  displayName: string;
  timeoutMinutes: number;
} | null {
  const state = getServerlessState();
  const envPass = getConfiguredAdminPassword();
  const envEmail = (process.env.ADMIN_EMAIL?.trim() || state.settings.email || 'shamirkarulai177@gmail.com').toLowerCase();

  if (envPass.length > 0) {
    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return {
        id: state.adminUser?.id || 'env-admin',
        email: state.adminUser?.email || envEmail,
        username: state.adminUser?.username || 'admin',
        displayName: state.adminUser?.displayName || 'Shamir',
        timeoutMinutes: state.adminUser?.sessionTimeoutMinutes || 60,
      };
    }
    return null;
  }

  if (!state.adminUser) return null;
  if (!verifyPassword(password, state.adminUser.passwordHash)) return null;
  return {
    id: state.adminUser.id,
    email: state.adminUser.email,
    username: state.adminUser.username,
    displayName: state.adminUser.displayName,
    timeoutMinutes: state.adminUser.sessionTimeoutMinutes,
  };
}

export function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.jti || !parsed.userId || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getHeaderString(req: VercelReq, name: string): string {
  const val = req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0] || '';
  return typeof val === 'string' ? val : '';
}

function parseCookieHeader(cookieHeader: string, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export function isRequestHttps(req: VercelReq): boolean {
  const proto = getHeaderString(req, 'x-forwarded-proto');
  if (proto.includes('https')) return true;
  if (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') return true;
  return false;
}

export function extractSessionFromRequest(req: VercelReq): { session: SessionPayload | null; viaCookie: boolean } {
  const authHeader = getHeaderString(req, 'authorization');
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return { session: verifySessionToken(token), viaCookie: false };
  }
  const cookieToken = parseCookieHeader(getHeaderString(req, 'cookie'), SESSION_COOKIE_NAME);
  if (cookieToken) {
    return { session: verifySessionToken(cookieToken), viaCookie: true };
  }
  return { session: null, viaCookie: false };
}

export function setSessionCookieHeader(res: VercelRes, token: string, maxAgeSeconds: number, isHttps: boolean): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookieHeader(res: VercelRes, isHttps: boolean): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'HttpOnly',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function verifyCsrfForMutation(req: VercelReq, allowJsonWithoutCustomHeader = false): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  const origin = getHeaderString(req, 'origin');
  const host = getHeaderString(req, 'x-forwarded-host') || getHeaderString(req, 'host');
  let originMatchesHost = false;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) return false;
      originMatchesHost = true;
    } catch {
      return false;
    }
  }

  const requestedWith = getHeaderString(req, 'x-requested-with');
  if (requestedWith === 'XMLHttpRequest' || originMatchesHost) {
    return true;
  }

  if (allowJsonWithoutCustomHeader) {
    const contentType = getHeaderString(req, 'content-type');
    if (contentType.includes('application/json')) return true;
  }

  return false;
}

export function getClientIp(req: VercelReq): string {
  const xReal = getHeaderString(req, 'x-real-ip').trim();
  if (xReal) return xReal;
  const forwarded = getHeaderString(req, 'x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'unknown';
}

const AUTH_WINDOW_MS = 5 * 60 * 1000;
const AUTH_MAX_FAILURES = 10;
const authFailureBuckets = new Map<string, number[]>();

export function checkAuthRateLimit(
  req: VercelReq,
  scope: 'login' | 'setup',
): { allowed: boolean; retryAfterSec: number } {
  const key = `${scope}:${getClientIp(req)}`;
  const now = Date.now();
  const cutoff = now - AUTH_WINDOW_MS;
  const recent = (authFailureBuckets.get(key) || []).filter((ts) => ts > cutoff);
  if (recent.length === 0) {
    authFailureBuckets.delete(key);
    return { allowed: true, retryAfterSec: 0 };
  }
  authFailureBuckets.set(key, recent);
  if (recent.length >= AUTH_MAX_FAILURES) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + AUTH_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordAuthFailure(req: VercelReq, scope: 'login' | 'setup'): void {
  const key = `${scope}:${getClientIp(req)}`;
  const now = Date.now();
  const cutoff = now - AUTH_WINDOW_MS;
  const recent = (authFailureBuckets.get(key) || []).filter((ts) => ts > cutoff);
  recent.push(now);
  authFailureBuckets.set(key, recent);
}

export function clearAuthFailures(req: VercelReq, scope: 'login' | 'setup'): void {
  authFailureBuckets.delete(`${scope}:${getClientIp(req)}`);
}

export function checkRateLimit(req: VercelReq, prefix: string, max: number, windowMs: number): boolean {
  const ip = getClientIp(req);
  const key = `${prefix}:${ip}`;
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (rateBuckets.get(key) || []).filter((ts) => ts > cutoff);
  if (timestamps.length >= max) return false;
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return true;
}

export async function parseJsonBody(req: VercelReq): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return (JSON.parse(req.body) as Record<string, unknown>) || {};
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return (JSON.parse(raw) as Record<string, unknown>) || {};
  } catch {
    return {};
  }
}

const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export function parseMultipartSingle(req: VercelReq, res: VercelRes, fieldName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const middleware = uploadMemory.single(fieldName);
    middleware(req as never, res as never, (err?: unknown) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function isItemLive(status: PublishStatus, publishAt: string | null): boolean {
  if (status !== 'published') return false;
  if (!publishAt) return true;
  const scheduled = Date.parse(publishAt);
  if (Number.isNaN(scheduled)) return true;
  return scheduled <= Date.now();
}

export function getPublicPortfolioSnapshot(): PublicPortfolioData {
  const s = getServerlessState();
  return {
    settings: s.settings,
    projects: s.projects.filter((p) => isItemLive(p.status, p.publishAt)),
    services: s.services.filter((srv) => isItemLive(srv.status, srv.publishAt)),
    skills: s.skills.filter((sk) => sk.status === 'published'),
    testimonials: s.testimonials.filter((t) => isItemLive(t.status, t.publishAt)),
    resumeEntries: s.resumeEntries.filter((r) => r.status === 'published'),
  };
}

export function getAdminAccountInfoFromState(): AdminAccountInfo {
  const s = getServerlessState();
  const envPasscodeActive = getConfiguredAdminPassword().length > 0;
  return {
    email: s.adminUser?.email || process.env.ADMIN_EMAIL || s.settings.email || 'shamirkarulai177@gmail.com',
    username: s.adminUser?.username || 'admin',
    displayName: s.adminUser?.displayName || 'Shamir',
    sessionTimeoutMinutes: s.adminUser?.sessionTimeoutMinutes || 60,
    envPasscodeActive,
  };
}

export function getAdminStatsFromState(): AdminDashboardStats {
  const s = getServerlessState();
  return {
    totalProjects: s.projects.length,
    publishedProjects: s.projects.filter((p) => p.status === 'published').length,
    draftProjects: s.projects.filter((p) => p.status === 'draft').length,
    archivedProjects: s.projects.filter((p) => p.status === 'archived').length,
    totalServices: s.services.length,
    totalMessages: s.messages.length,
    unreadMessages: s.messages.filter((m) => !m.isRead).length,
    totalTestimonials: s.testimonials.length,
    totalSkills: s.skills.length,
    pageViews: s.settings.pageViews || 0,
  };
}

export function getSmtpConfig(): { host: string; port: number; user: string; pass: string; from: string } | null {
  const host = process.env.SMTP_HOST?.trim() || '';
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  if (!host || !user || !pass) return null;
  const rawPort = Number(process.env.SMTP_PORT || '587');
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 587;
  const from = process.env.SMTP_FROM?.trim() || user;
  return { host, port, user, pass, from };
}

export function getAdminBootstrapFromState(): AdminBootstrapData {
  const s = getServerlessState();
  return {
    stats: getAdminStatsFromState(),
    settings: s.settings,
    projects: s.projects,
    services: s.services,
    skills: s.skills,
    testimonials: s.testimonials,
    resumeEntries: s.resumeEntries,
    messages: s.messages,
    media: s.media,
    account: getAdminAccountInfoFromState(),
    smtpConfigured: getSmtpConfig() !== null,
  };
}

export function ensureUniqueSlugInState(desired: string, excludeId?: string): string {
  const s = getServerlessState();
  const base = toSlug(desired) || `project-${crypto.randomUUID().slice(0, 6)}`;
  let candidate = base;
  let counter = 2;
  while (true) {
    const existing = s.projects.find((p) => p.slug === candidate);
    if (!existing || existing.id === excludeId) return candidate;
    candidate = `${base}-${counter++}`;
  }
}

export function newServerlessId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function getCvBufferFromState(): { buffer: Buffer; filename: string } {
  const s = getServerlessState();
  if (s.cvBase64) {
    return {
      buffer: Buffer.from(s.cvBase64, 'base64'),
      filename: s.settings.cvFilename || 'Shamir_VK_CV.pdf',
    };
  }
  return {
    buffer: Buffer.from(buildDefaultCvPdfString(), 'utf8'),
    filename: s.settings.cvFilename || 'Shamir_VK_CV.pdf',
  };
}

export async function sendDirectEmailReplyViaSmtp(params: {
  toEmail: string;
  replyToEmail: string;
  studioName: string;
  subject: string;
  body: string;
}): Promise<void> {
  const smtp = getSmtpConfig();
  if (!smtp) throw new Error('SMTP_NOT_CONFIGURED');

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: { user: smtp.user, pass: smtp.pass },
  });

  const signature = [params.studioName, params.replyToEmail].filter(Boolean).join('\n');
  const fullText = signature ? `${params.body}\n\n--\n${signature}` : params.body;

  await transporter.sendMail({
    from: `${params.studioName || 'Shamir VK'} <${smtp.from}>`,
    to: params.toEmail,
    replyTo: params.replyToEmail || smtp.from,
    subject: params.subject,
    text: fullText,
  });
}

export function normalizeUrlFieldsForSettings(links: {
  instagram: string;
  behance: string;
  dribbble: string;
  linkedin: string;
  youtube: string;
  pinterest: string;
  facebook: string;
  other: string;
}) {
  return {
    instagram: normalizeExternalUrl(links.instagram),
    behance: normalizeExternalUrl(links.behance),
    dribbble: normalizeExternalUrl(links.dribbble),
    linkedin: normalizeExternalUrl(links.linkedin),
    youtube: normalizeExternalUrl(links.youtube),
    pinterest: normalizeExternalUrl(links.pinterest),
    facebook: normalizeExternalUrl(links.facebook),
    other: normalizeExternalUrl(links.other),
  };
}

export { cleanText };
