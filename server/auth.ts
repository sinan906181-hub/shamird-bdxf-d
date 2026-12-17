import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

const FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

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

export const SESSION_COOKIE_NAME = 'svk_admin_session';

interface SessionPayload {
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

// Track active session activity & revocations in memory
const sessionLastActivity = new Map<string, number>();
const revokedJtis = new Set<string>();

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
    if (revokedJtis.has(parsed.jti)) return null;
    const now = Date.now();
    if (now > parsed.exp) return null;

    const lastActive = sessionLastActivity.get(parsed.jti) ?? parsed.iat;
    const inactivityMs = Math.max(5, parsed.timeoutMinutes || 60) * 60 * 1000;
    if (now - lastActive > inactivityMs) {
      revokedJtis.add(parsed.jti);
      sessionLastActivity.delete(parsed.jti);
      return null;
    }
    sessionLastActivity.set(parsed.jti, now);
    return parsed;
  } catch {
    return null;
  }
}

export function registerSessionActivity(jti: string): void {
  sessionLastActivity.set(jti, Date.now());
}

export function revokeSession(jti: string): void {
  revokedJtis.add(jti);
  sessionLastActivity.delete(jti);
}

export function isAdminInitialized(): boolean {
  if (getConfiguredAdminPassword().length > 0) return true;
  const row = db.prepare('SELECT id FROM admin_users LIMIT 1').get();
  return Boolean(row);
}

export function createInitialAdmin(params: {
  email?: string;
  username?: string;
  displayName?: string;
  password: string;
}): { id: string; email: string; username: string; displayName: string; timeoutMinutes: number } {
  const existing = db.prepare('SELECT id FROM admin_users LIMIT 1').get();
  if (existing || getConfiguredAdminPassword().length > 0) {
    throw new Error('ALREADY_INITIALIZED');
  }
  const now = new Date().toISOString();
  const id = `adm-${crypto.randomUUID().slice(0, 8)}`;
  const email = (params.email || process.env.ADMIN_EMAIL || 'shamirkarulai177@gmail.com').trim().toLowerCase();
  const username = (params.username || 'admin').trim().toLowerCase();
  const displayName = (params.displayName || 'Shamir').trim();
  const passwordHash = hashPassword(params.password);
  db.prepare(`
    INSERT INTO admin_users (id, email, username, display_name, password_hash, session_timeout_minutes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 60, ?, ?)
  `).run(id, email, username, displayName, passwordHash, now, now);

  return {
    id,
    email,
    username,
    displayName,
    timeoutMinutes: 60,
  };
}

export function authenticateAdminByPassword(password: string): {
  id: string;
  email: string;
  username: string;
  displayName: string;
  timeoutMinutes: number;
} | null {
  const envPasscode = getConfiguredAdminPassword();
  const envEmail = (process.env.ADMIN_EMAIL?.trim() || 'shamirkarulai177@gmail.com').toLowerCase();

  if (envPasscode.length > 0) {
    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(envPasscode, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      const dbUser = db.prepare('SELECT * FROM admin_users LIMIT 1').get() as Record<string, unknown> | undefined;
      return {
        id: dbUser ? String(dbUser.id) : 'env-admin',
        email: dbUser ? String(dbUser.email) : envEmail,
        username: dbUser ? String(dbUser.username) : 'admin',
        displayName: dbUser ? String(dbUser.display_name) : 'Shamir',
        timeoutMinutes: dbUser ? Number(dbUser.session_timeout_minutes ?? 60) : 60,
      };
    }
    return null;
  }

  const row = db.prepare('SELECT * FROM admin_users LIMIT 1').get() as Record<string, unknown> | undefined;
  if (!row) return null;
  if (!verifyPassword(password, String(row.password_hash))) return null;

  return {
    id: String(row.id),
    email: String(row.email),
    username: String(row.username),
    displayName: String(row.display_name),
    timeoutMinutes: Number(row.session_timeout_minutes ?? 60),
  };
}

function parseCookieHeader(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export function extractSessionFromRequest(req: Request): { session: SessionPayload | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return { session: verifySessionToken(token), viaCookie: false };
  }
  const cookieToken = parseCookieHeader(req.headers.cookie, SESSION_COOKIE_NAME);
  if (cookieToken) {
    return { session: verifySessionToken(cookieToken), viaCookie: true };
  }
  return { session: null, viaCookie: false };
}

export function setSessionCookie(res: Response, token: string, rememberMe: boolean, isHttps: boolean): void {
  const maxAgeMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 2 * 60 * 60 * 1000;
  // In AI Studio HTTPS iframe, SameSite=None + Secure + Partitioned is required; on local http dev fallback cleanly
  if (isHttps) {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
      maxAge: maxAgeMs,
    });
  } else {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      maxAge: maxAgeMs,
    });
  }
}

export function clearSessionCookie(res: Response, isHttps: boolean): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    partitioned: isHttps,
    path: '/',
  });
}

export interface AuthedRequest extends Request {
  adminSession?: SessionPayload;
}

export function verifyCsrfForMutation(req: Request, allowJsonWithoutCustomHeader = false): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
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

  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'XMLHttpRequest' || originMatchesHost) {
    return true;
  }

  if (allowJsonWithoutCustomHeader) {
    const contentType = req.headers['content-type'] || '';
    if (contentType.includes('application/json')) return true;
  }

  return false;
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const { session, viaCookie } = extractSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized. Please log in.' });
    return;
  }
  if (viaCookie && !verifyCsrfForMutation(req)) {
    res.status(403).json({ error: 'CSRF check failed.' });
    return;
  }
  req.adminSession = session;
  next();
}

export function getClientIp(req: Request): string {
  const xReal = req.headers['x-real-ip'];
  if (typeof xReal === 'string' && xReal.trim()) return xReal.trim();
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

// Track failed auth attempts only (never lock out valid logins/setup checks)
const AUTH_WINDOW_MS = 5 * 60 * 1000;
const AUTH_MAX_FAILURES = 10;
const authFailureBuckets = new Map<string, number[]>();

export function checkAuthRateLimit(
  req: Request,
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

export function recordAuthFailure(req: Request, scope: 'login' | 'setup'): void {
  const key = `${scope}:${getClientIp(req)}`;
  const now = Date.now();
  const cutoff = now - AUTH_WINDOW_MS;
  const recent = (authFailureBuckets.get(key) || []).filter((ts) => ts > cutoff);
  recent.push(now);
  authFailureBuckets.set(key, recent);
}

export function clearAuthFailures(req: Request, scope: 'login' | 'setup'): void {
  authFailureBuckets.delete(`${scope}:${getClientIp(req)}`);
}

// Simple sliding-window rate limiter for public endpoints
const rateBuckets = new Map<string, number[]>();

export function createRateLimiter(options: { windowMs: number; max: number; keyPrefix: string }) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = getClientIp(req);
    const key = `${options.keyPrefix}:${ip}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const timestamps = (rateBuckets.get(key) || []).filter((ts) => ts > cutoff);

    if (timestamps.length >= options.max) {
      const oldest = timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many attempts. Please wait a moment and try again.',
      });
      return;
    }
    timestamps.push(now);
    rateBuckets.set(key, timestamps);
    next();
  };
}
