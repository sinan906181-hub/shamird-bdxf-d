import crypto from 'node:crypto';
import fs from 'node:fs';
import type { MediaItem, Project } from '../src/types/portfolio.ts';
import {
  authenticateAdminByPassword,
  checkAuthRateLimit,
  checkRateLimit,
  clearAuthFailures,
  clearSessionCookieHeader,
  cleanText,
  createInitialAdmin,
  ensureUniqueSlugInState,
  extractSessionFromRequest,
  getAdminAccountInfoFromState,
  getAdminBootstrapFromState,
  getAdminStatsFromState,
  getConfiguredAdminPassword,
  getMediaFilePath,
  getServerlessState,
  getSmtpConfig,
  hashPassword,
  isAdminInitialized,
  isRequestHttps,
  newServerlessId,
  normalizeUrlFieldsForSettings,
  parseJsonBody,
  parseMultipartSingle,
  recordAuthFailure,
  saveServerlessState,
  sendDirectEmailReplyViaSmtp,
  setSessionCookieHeader,
  signSessionToken,
  verifyCsrfForMutation,
  verifyPassword,
  type SessionPayload,
  type VercelReq,
  type VercelRes,
} from './serverlessStore.ts';
import {
  adminAccountUpdateSchema,
  detectImageMimeFromBytes,
  detectVideoMimeFromBytes,
  isPdfBuffer,
  loginSchema,
  messageReplySchema,
  projectSchema,
  reorderSchema,
  resumeEntrySchema,
  serviceSchema,
  setupSchema,
  siteSettingsUpdateSchema,
  skillSchema,
  testimonialSchema,
  toSlug,
} from './validation.ts';

function setNoStoreJsonHeaders(res: VercelRes): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

export function extractSubRoute(req: VercelReq, prefix: '/api/auth' | '/api/admin'): string {
  const qRoute = req.query?.__route;
  if (typeof qRoute === 'string' && qRoute.trim().length > 0) {
    return qRoute.replace(/^\/+|\/+$/g, '');
  }
  if (Array.isArray(qRoute) && qRoute.length > 0) {
    return qRoute.join('/').replace(/^\/+|\/+$/g, '');
  }
  const rawUrl = (req.url || '').split('?')[0];
  if (rawUrl.startsWith(prefix)) {
    return rawUrl.slice(prefix.length).replace(/^\/+|\/+$/g, '');
  }
  return '';
}

function issueAuthSession(
  req: VercelReq,
  res: VercelRes,
  admin: { id: string; email: string; username: string; displayName: string; timeoutMinutes: number },
  ttlMs: number,
  statusCode = 200,
): void {
  const jti = crypto.randomUUID();
  const now = Date.now();
  const token = signSessionToken({
    jti,
    userId: admin.id,
    email: admin.email,
    username: admin.username,
    displayName: admin.displayName,
    rememberMe: true,
    timeoutMinutes: admin.timeoutMinutes,
    iat: now,
    exp: now + ttlMs,
  });
  setSessionCookieHeader(res, token, Math.floor(ttlMs / 1000), isRequestHttps(req));
  res.status(statusCode).json({
    success: true,
    token,
    user: {
      email: admin.email,
      username: admin.username,
      displayName: admin.displayName,
      timeoutMinutes: admin.timeoutMinutes,
    },
  });
}

export async function handleAuthStatusEndpoint(req: VercelReq, res: VercelRes): Promise<void> {
  setNoStoreJsonHeaders(res);
  if ((req.method || 'GET').toUpperCase() !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const initialized = isAdminInitialized();
  const { session } = extractSessionFromRequest(req);
  if (!session) {
    res.status(200).json({ initialized, authenticated: false, user: null });
    return;
  }
  res.status(200).json({
    initialized,
    authenticated: true,
    user: {
      email: session.email,
      username: session.username,
      displayName: session.displayName,
      timeoutMinutes: session.timeoutMinutes,
    },
  });
}

export async function handleAuthSetupEndpoint(req: VercelReq, res: VercelRes): Promise<void> {
  setNoStoreJsonHeaders(res);
  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ success: false, message: 'Method not allowed', error: 'Method not allowed' });
    return;
  }
  if (!verifyCsrfForMutation(req, true)) {
    res.status(403).json({ success: false, message: 'Forbidden request origin', error: 'Forbidden request origin' });
    return;
  }
  const setupRate = checkAuthRateLimit(req, 'setup');
  if (!setupRate.allowed) {
    res.setHeader('Retry-After', String(setupRate.retryAfterSec));
    res.status(429).json({
      success: false,
      message: 'Too many attempts. Please wait a moment and try again.',
      error: 'Too many attempts. Please wait a moment and try again.',
    });
    return;
  }
  if (isAdminInitialized()) {
    recordAuthFailure(req, 'setup');
    res.status(409).json({
      success: false,
      message: 'Admin account is already initialized. Please sign in.',
      error: 'Admin account is already initialized. Please sign in.',
    });
    return;
  }

  const body = await parseJsonBody(req);
  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message || 'Password must be at least 8 characters.';
    res.status(400).json({ success: false, message: msg, error: msg });
    return;
  }

  try {
    const admin = createInitialAdmin(parsed.data.password);
    clearAuthFailures(req, 'setup');
    clearAuthFailures(req, 'login');
    issueAuthSession(req, res, admin, 7 * 24 * 60 * 60 * 1000, 201);
  } catch (err) {
    if (err instanceof Error && err.message === 'ALREADY_INITIALIZED') {
      recordAuthFailure(req, 'setup');
      res.status(409).json({
        success: false,
        message: 'Admin account already initialized.',
        error: 'Admin account already initialized.',
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: 'Failed to create admin account.',
      error: 'Failed to create admin account.',
    });
  }
}

export async function handleAdminLoginEndpoint(req: VercelReq, res: VercelRes): Promise<void> {
  setNoStoreJsonHeaders(res);
  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ success: false, message: 'Method not allowed', error: 'Method not allowed' });
    return;
  }
  if (!verifyCsrfForMutation(req, true)) {
    res.status(403).json({ success: false, message: 'Forbidden request origin', error: 'Forbidden request origin' });
    return;
  }
  const loginRate = checkAuthRateLimit(req, 'login');
  if (!loginRate.allowed) {
    res.setHeader('Retry-After', String(loginRate.retryAfterSec));
    res.status(429).json({
      success: false,
      message: 'Too many attempts. Please wait a moment and try again.',
      error: 'Too many attempts. Please wait a moment and try again.',
    });
    return;
  }
  if (!isAdminInitialized()) {
    res.status(400).json({
      success: false,
      message: 'Admin password is not configured yet.',
      error: 'Admin password is not configured yet.',
    });
    return;
  }

  const body = await parseJsonBody(req);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Enter admin password.',
      error: 'Enter admin password.',
    });
    return;
  }

  const admin = authenticateAdminByPassword(parsed.data.password);
  if (!admin) {
    recordAuthFailure(req, 'login');
    res.status(401).json({
      success: false,
      message: 'Invalid admin password.',
      error: 'Invalid admin password.',
    });
    return;
  }

  clearAuthFailures(req, 'login');
  issueAuthSession(req, res, admin, 12 * 60 * 60 * 1000, 200);
}

export async function handleAuthLogoutEndpoint(req: VercelReq, res: VercelRes): Promise<void> {
  setNoStoreJsonHeaders(res);
  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  if (!verifyCsrfForMutation(req, true)) {
    res.status(403).json({ error: 'Forbidden request origin' });
    return;
  }
  clearSessionCookieHeader(res, isRequestHttps(req));
  res.status(200).json({ success: true, ok: true });
}

function requireAdminSession(req: VercelReq, res: VercelRes): SessionPayload | null {
  const { session, viaCookie } = extractSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized. Please log in.' });
    return null;
  }
  if (viaCookie && !verifyCsrfForMutation(req)) {
    res.status(403).json({ error: 'CSRF check failed.' });
    return null;
  }
  return session;
}

export async function handleVercelAuthRequest(req: VercelReq, res: VercelRes): Promise<void> {
  const route = extractSubRoute(req, '/api/auth');
  if (route === 'status') {
    await handleAuthStatusEndpoint(req, res);
    return;
  }
  if (route === 'setup') {
    await handleAuthSetupEndpoint(req, res);
    return;
  }
  if (route === 'login') {
    await handleAdminLoginEndpoint(req, res);
    return;
  }
  if (route === 'logout') {
    await handleAuthLogoutEndpoint(req, res);
    return;
  }
  if (route === 'ping') {
    setNoStoreJsonHeaders(res);
    const session = requireAdminSession(req, res);
    if (!session) return;
    res.status(200).json({ ok: true });
    return;
  }
  setNoStoreJsonHeaders(res);
  res.status(404).json({ error: 'Auth route not found' });
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};

export async function handleVercelAdminRequest(req: VercelReq, res: VercelRes): Promise<void> {
  const route = extractSubRoute(req, '/api/admin');
  const method = (req.method || 'GET').toUpperCase();

  // Auth aliases under /api/admin/*
  if (route === 'login') {
    await handleAdminLoginEndpoint(req, res);
    return;
  }
  if (route === 'status') {
    await handleAuthStatusEndpoint(req, res);
    return;
  }
  if (route === 'setup') {
    await handleAuthSetupEndpoint(req, res);
    return;
  }
  if (route === 'logout') {
    await handleAuthLogoutEndpoint(req, res);
    return;
  }

  setNoStoreJsonHeaders(res);
  const session = requireAdminSession(req, res);
  if (!session) return;

  if (route === 'ping' && method === 'POST') {
    res.status(200).json({ ok: true });
    return;
  }

  const state = getServerlessState();

  // GET /api/admin/bootstrap
  if (route === 'bootstrap' && method === 'GET') {
    res.status(200).json(getAdminBootstrapFromState());
    return;
  }

  // --- Projects ---
  if (route === 'projects' && method === 'POST') {
    const body = await parseJsonBody(req);
    const parsed = projectSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project data' });
      return;
    }
    const d = parsed.data;
    const now = new Date().toISOString();
    const maxSort = state.projects.reduce((m, p) => Math.max(m, p.sortOrder), -1);
    const project: Project = {
      id: newServerlessId('proj'),
      slug: ensureUniqueSlugInState(d.slug?.trim() ? d.slug : d.title),
      title: cleanText(d.title, 160),
      category: d.category,
      description: cleanText(d.description, 500),
      longDescription: cleanText(d.longDescription, 8000),
      client: cleanText(d.client, 160),
      year: cleanText(d.year, 20),
      tool: cleanText(d.tool, 120),
      servicesUsed: d.servicesUsed.map((s) => cleanText(s, 80)),
      coverImage: d.coverImage.trim(),
      galleryImages: d.galleryImages.map((u) => u.trim()).filter(Boolean),
      videoUrl: d.videoUrl.trim(),
      projectUrl: d.projectUrl.trim(),
      credits: cleanText(d.credits, 300),
      featured: Boolean(d.featured),
      status: d.status,
      publishAt: d.publishAt || null,
      sortOrder: maxSort + 1,
      seoTitle: cleanText(d.seoTitle, 160),
      seoDescription: cleanText(d.seoDescription, 320),
      ogImage: d.ogImage.trim(),
      createdAt: now,
      updatedAt: now,
    };
    state.projects.push(project);
    saveServerlessState(state);
    res.status(201).json({ projects: state.projects, stats: getAdminStatsFromState() });
    return;
  }

  if (route === 'projects/reorder' && method === 'PUT') {
    const body = await parseJsonBody(req);
    const parsed = reorderSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reorder list' });
      return;
    }
    const orderMap = new Map(parsed.data.orderedIds.map((id, i) => [id, i]));
    state.projects = state.projects
      .map((p) => (orderMap.has(p.id) ? { ...p, sortOrder: orderMap.get(p.id)! } : p))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    saveServerlessState(state);
    res.status(200).json({ projects: state.projects });
    return;
  }

  const dupMatch = route.match(/^projects\/([^/]+)\/duplicate$/);
  if (dupMatch && method === 'POST') {
    const id = dupMatch[1];
    const orig = state.projects.find((p) => p.id === id);
    if (!orig) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const now = new Date().toISOString();
    const maxSort = state.projects.reduce((m, p) => Math.max(m, p.sortOrder), -1);
    const copy: Project = {
      ...orig,
      id: newServerlessId('proj'),
      title: `${orig.title} (Copy)`,
      slug: ensureUniqueSlugInState(`${orig.slug}-copy`),
      featured: false,
      status: 'draft',
      publishAt: null,
      sortOrder: maxSort + 1,
      createdAt: now,
      updatedAt: now,
    };
    state.projects.push(copy);
    saveServerlessState(state);
    res.status(201).json({ projects: state.projects, stats: getAdminStatsFromState() });
    return;
  }

  const projMatch = route.match(/^projects\/([^/]+)$/);
  if (projMatch) {
    const id = projMatch[1];
    if (method === 'PUT') {
      const idx = state.projects.findIndex((p) => p.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      const body = await parseJsonBody(req);
      const parsed = projectSchema.safeParse(body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project data' });
        return;
      }
      const d = parsed.data;
      const existing = state.projects[idx];
      state.projects[idx] = {
        ...existing,
        slug: ensureUniqueSlugInState(d.slug?.trim() ? d.slug : d.title, id),
        title: cleanText(d.title, 160),
        category: d.category,
        description: cleanText(d.description, 500),
        longDescription: cleanText(d.longDescription, 8000),
        client: cleanText(d.client, 160),
        year: cleanText(d.year, 20),
        tool: cleanText(d.tool, 120),
        servicesUsed: d.servicesUsed.map((s) => cleanText(s, 80)),
        coverImage: d.coverImage.trim(),
        galleryImages: d.galleryImages.map((u) => u.trim()).filter(Boolean),
        videoUrl: d.videoUrl.trim(),
        projectUrl: d.projectUrl.trim(),
        credits: cleanText(d.credits, 300),
        featured: Boolean(d.featured),
        status: d.status,
        publishAt: d.publishAt || null,
        seoTitle: cleanText(d.seoTitle, 160),
        seoDescription: cleanText(d.seoDescription, 320),
        ogImage: d.ogImage.trim(),
        updatedAt: new Date().toISOString(),
      };
      saveServerlessState(state);
      res.status(200).json({ projects: state.projects, stats: getAdminStatsFromState() });
      return;
    }
    if (method === 'DELETE') {
      state.projects = state.projects.filter((p) => p.id !== id);
      saveServerlessState(state);
      res.status(200).json({ projects: state.projects, stats: getAdminStatsFromState() });
      return;
    }
  }

  // --- Services ---
  if (route === 'services' && method === 'POST') {
    const body = await parseJsonBody(req);
    const parsed = serviceSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service data' });
      return;
    }
    const d = parsed.data;
    const maxSort = state.services.reduce((m, s) => Math.max(m, s.sortOrder), -1);
    state.services.push({
      id: newServerlessId('srv'),
      number: cleanText(d.number, 10),
      title: cleanText(d.title, 100),
      description: cleanText(d.description, 400),
      icon: cleanText(d.icon, 40),
      learnMoreUrl: d.learnMoreUrl.trim(),
      status: d.status,
      publishAt: d.publishAt || null,
      sortOrder: maxSort + 1,
    });
    saveServerlessState(state);
    res.status(201).json({ services: state.services, stats: getAdminStatsFromState() });
    return;
  }

  if (route === 'services/reorder' && method === 'PUT') {
    const body = await parseJsonBody(req);
    const parsed = reorderSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reorder list' });
      return;
    }
    const orderMap = new Map(parsed.data.orderedIds.map((id, i) => [id, i]));
    state.services = state.services
      .map((s) => (orderMap.has(s.id) ? { ...s, sortOrder: orderMap.get(s.id)! } : s))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    saveServerlessState(state);
    res.status(200).json({ services: state.services });
    return;
  }

  const srvMatch = route.match(/^services\/([^/]+)$/);
  if (srvMatch) {
    const id = srvMatch[1];
    if (method === 'PUT') {
      const idx = state.services.findIndex((s) => s.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Service not found' });
        return;
      }
      const body = await parseJsonBody(req);
      const parsed = serviceSchema.safeParse(body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service data' });
        return;
      }
      const d = parsed.data;
      state.services[idx] = {
        ...state.services[idx],
        number: cleanText(d.number, 10),
        title: cleanText(d.title, 100),
        description: cleanText(d.description, 400),
        icon: cleanText(d.icon, 40),
        learnMoreUrl: d.learnMoreUrl.trim(),
        status: d.status,
        publishAt: d.publishAt || null,
      };
      saveServerlessState(state);
      res.status(200).json({ services: state.services, stats: getAdminStatsFromState() });
      return;
    }
    if (method === 'DELETE') {
      state.services = state.services.filter((s) => s.id !== id);
      saveServerlessState(state);
      res.status(200).json({ services: state.services, stats: getAdminStatsFromState() });
      return;
    }
  }

  // --- Skills ---
  if (route === 'skills' && method === 'POST') {
    const body = await parseJsonBody(req);
    const parsed = skillSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill data' });
      return;
    }
    const d = parsed.data;
    const maxSort = state.skills.reduce((m, s) => Math.max(m, s.sortOrder), -1);
    state.skills.push({
      id: newServerlessId('sk'),
      name: cleanText(d.name, 80),
      percentage: d.percentage,
      icon: cleanText(d.icon, 40),
      category: cleanText(d.category, 60),
      status: d.status,
      sortOrder: maxSort + 1,
    });
    saveServerlessState(state);
    res.status(201).json({ skills: state.skills, stats: getAdminStatsFromState() });
    return;
  }

  if (route === 'skills/reorder' && method === 'PUT') {
    const body = await parseJsonBody(req);
    const parsed = reorderSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reorder list' });
      return;
    }
    const orderMap = new Map(parsed.data.orderedIds.map((id, i) => [id, i]));
    state.skills = state.skills
      .map((s) => (orderMap.has(s.id) ? { ...s, sortOrder: orderMap.get(s.id)! } : s))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    saveServerlessState(state);
    res.status(200).json({ skills: state.skills });
    return;
  }

  const skillMatch = route.match(/^skills\/([^/]+)$/);
  if (skillMatch) {
    const id = skillMatch[1];
    if (method === 'PUT') {
      const idx = state.skills.findIndex((s) => s.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Skill not found' });
        return;
      }
      const body = await parseJsonBody(req);
      const parsed = skillSchema.safeParse(body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill data' });
        return;
      }
      const d = parsed.data;
      state.skills[idx] = {
        ...state.skills[idx],
        name: cleanText(d.name, 80),
        percentage: d.percentage,
        icon: cleanText(d.icon, 40),
        category: cleanText(d.category, 60),
        status: d.status,
      };
      saveServerlessState(state);
      res.status(200).json({ skills: state.skills, stats: getAdminStatsFromState() });
      return;
    }
    if (method === 'DELETE') {
      state.skills = state.skills.filter((s) => s.id !== id);
      saveServerlessState(state);
      res.status(200).json({ skills: state.skills, stats: getAdminStatsFromState() });
      return;
    }
  }

  // --- Testimonials ---
  if (route === 'testimonials' && method === 'POST') {
    const body = await parseJsonBody(req);
    const parsed = testimonialSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid testimonial data' });
      return;
    }
    const d = parsed.data;
    const maxSort = state.testimonials.reduce((m, t) => Math.max(m, t.sortOrder), -1);
    const initials =
      d.avatarInitial.trim() ||
      d.clientName
        .split(/\s+/)
        .map((p) => p[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    state.testimonials.push({
      id: newServerlessId('test'),
      clientName: cleanText(d.clientName, 100),
      role: cleanText(d.role, 100),
      company: cleanText(d.company, 100),
      testimonial: cleanText(d.testimonial, 800),
      avatarInitial: initials,
      avatarUrl: d.avatarUrl.trim(),
      status: d.status,
      publishAt: d.publishAt || null,
      sortOrder: maxSort + 1,
    });
    saveServerlessState(state);
    res.status(201).json({ testimonials: state.testimonials, stats: getAdminStatsFromState() });
    return;
  }

  if (route === 'testimonials/reorder' && method === 'PUT') {
    const body = await parseJsonBody(req);
    const parsed = reorderSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reorder list' });
      return;
    }
    const orderMap = new Map(parsed.data.orderedIds.map((id, i) => [id, i]));
    state.testimonials = state.testimonials
      .map((t) => (orderMap.has(t.id) ? { ...t, sortOrder: orderMap.get(t.id)! } : t))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    saveServerlessState(state);
    res.status(200).json({ testimonials: state.testimonials });
    return;
  }

  const testMatch = route.match(/^testimonials\/([^/]+)$/);
  if (testMatch) {
    const id = testMatch[1];
    if (method === 'PUT') {
      const idx = state.testimonials.findIndex((t) => t.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Testimonial not found' });
        return;
      }
      const body = await parseJsonBody(req);
      const parsed = testimonialSchema.safeParse(body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid testimonial data' });
        return;
      }
      const d = parsed.data;
      const initials =
        d.avatarInitial.trim() ||
        d.clientName
          .split(/\s+/)
          .map((p) => p[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);
      state.testimonials[idx] = {
        ...state.testimonials[idx],
        clientName: cleanText(d.clientName, 100),
        role: cleanText(d.role, 100),
        company: cleanText(d.company, 100),
        testimonial: cleanText(d.testimonial, 800),
        avatarInitial: initials,
        avatarUrl: d.avatarUrl.trim(),
        status: d.status,
        publishAt: d.publishAt || null,
      };
      saveServerlessState(state);
      res.status(200).json({ testimonials: state.testimonials, stats: getAdminStatsFromState() });
      return;
    }
    if (method === 'DELETE') {
      state.testimonials = state.testimonials.filter((t) => t.id !== id);
      saveServerlessState(state);
      res.status(200).json({ testimonials: state.testimonials, stats: getAdminStatsFromState() });
      return;
    }
  }

  // --- Resume & CV ---
  if (route === 'resume/entries' && method === 'POST') {
    const body = await parseJsonBody(req);
    const parsed = resumeEntrySchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid resume entry' });
      return;
    }
    const d = parsed.data;
    const maxSort = state.resumeEntries
      .filter((r) => r.entryType === d.entryType)
      .reduce((m, r) => Math.max(m, r.sortOrder), -1);
    state.resumeEntries.push({
      id: newServerlessId('res'),
      entryType: d.entryType,
      periodOrYear: cleanText(d.periodOrYear, 40),
      title: cleanText(d.title, 140),
      organization: cleanText(d.organization, 140),
      description: cleanText(d.description, 500),
      status: d.status,
      sortOrder: maxSort + 1,
    });
    saveServerlessState(state);
    res.status(201).json({ resumeEntries: state.resumeEntries });
    return;
  }

  if (route === 'resume/entries/reorder' && method === 'PUT') {
    const body = await parseJsonBody(req);
    const parsed = reorderSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reorder list' });
      return;
    }
    const orderMap = new Map(parsed.data.orderedIds.map((id, i) => [id, i]));
    state.resumeEntries = state.resumeEntries
      .map((r) => (orderMap.has(r.id) ? { ...r, sortOrder: orderMap.get(r.id)! } : r))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    saveServerlessState(state);
    res.status(200).json({ resumeEntries: state.resumeEntries });
    return;
  }

  const resMatch = route.match(/^resume\/entries\/([^/]+)$/);
  if (resMatch) {
    const id = resMatch[1];
    if (method === 'PUT') {
      const idx = state.resumeEntries.findIndex((r) => r.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Resume entry not found' });
        return;
      }
      const body = await parseJsonBody(req);
      const parsed = resumeEntrySchema.safeParse(body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid resume entry' });
        return;
      }
      const d = parsed.data;
      state.resumeEntries[idx] = {
        ...state.resumeEntries[idx],
        entryType: d.entryType,
        periodOrYear: cleanText(d.periodOrYear, 40),
        title: cleanText(d.title, 140),
        organization: cleanText(d.organization, 140),
        description: cleanText(d.description, 500),
        status: d.status,
      };
      saveServerlessState(state);
      res.status(200).json({ resumeEntries: state.resumeEntries });
      return;
    }
    if (method === 'DELETE') {
      state.resumeEntries = state.resumeEntries.filter((r) => r.id !== id);
      saveServerlessState(state);
      res.status(200).json({ resumeEntries: state.resumeEntries });
      return;
    }
  }

  if (route === 'resume/cv') {
    if (method === 'POST') {
      await parseMultipartSingle(req, res, 'cv');
      if (!req.file) {
        res.status(400).json({ error: 'Please choose a PDF file to upload.' });
        return;
      }
      if (!isPdfBuffer(req.file.buffer)) {
        res.status(400).json({ error: 'Only valid PDF documents are permitted for the CV.' });
        return;
      }
      const safeBase = toSlug(req.file.originalname.replace(/\.pdf$/i, '')) || 'Shamir_VK_CV';
      const filename = `${safeBase}-${Date.now()}.pdf`;
      state.cvBase64 = req.file.buffer.toString('base64');
      state.settings.cvUrl = '/api/cv/download';
      state.settings.cvFilename = filename;
      state.settings.cvUpdatedAt = new Date().toISOString();
      saveServerlessState(state);
      res.status(200).json({ settings: state.settings });
      return;
    }
    if (method === 'DELETE') {
      const restore = req.query?.restore === 'default';
      state.cvBase64 = null;
      state.settings.cvUrl = restore ? '/api/cv/download' : '';
      state.settings.cvFilename = restore ? 'Shamir_VK_CV.pdf' : '';
      state.settings.cvUpdatedAt = new Date().toISOString();
      saveServerlessState(state);
      res.status(200).json({ settings: state.settings });
      return;
    }
  }

  // --- Messages ---
  const msgReadMatch = route.match(/^messages\/([^/]+)\/read$/);
  if (msgReadMatch && method === 'PATCH') {
    const body = await parseJsonBody(req);
    const msg = state.messages.find((m) => m.id === msgReadMatch[1]);
    if (msg) {
      msg.isRead = Boolean(body.isRead);
      saveServerlessState(state);
    }
    res.status(200).json({ messages: state.messages, stats: getAdminStatsFromState() });
    return;
  }

  const msgReplyMatch = route.match(/^messages\/([^/]+)\/reply$/);
  if (msgReplyMatch && method === 'POST') {
    const msg = state.messages.find((m) => m.id === msgReplyMatch[1]);
    if (!msg) {
      res.status(404).json({ error: 'Contact message not found.' });
      return;
    }
    const body = await parseJsonBody(req);
    const parsed = messageReplySchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter a subject and reply message.' });
      return;
    }
    const cleanSubject = cleanText(parsed.data.subject, 200).replace(/[\r\n]+/g, ' ').trim();
    const cleanBody = cleanText(parsed.data.body, 6000);
    const recipientEmail = cleanText(msg.email, 160).toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      res.status(400).json({ error: 'Sender email address is invalid.' });
      return;
    }
    if (!getSmtpConfig()) {
      res.status(400).json({
        error:
          'Direct server email (SMTP) is not configured yet. Use "Send via Gmail" or "Open Mail App" below, or add SMTP_HOST, SMTP_USER, and SMTP_PASS in Vercel Environment Variables.',
        smtpConfigured: false,
      });
      return;
    }
    try {
      await sendDirectEmailReplyViaSmtp({
        toEmail: recipientEmail,
        replyToEmail: state.settings.email,
        studioName: state.settings.siteName,
        subject: cleanSubject,
        body: cleanBody,
      });
    } catch {
      res.status(502).json({
        error: 'Could not deliver email via the configured SMTP server. Check SMTP credentials or use Gmail/Mail App below.',
      });
      return;
    }
    if (!msg.replies) msg.replies = [];
    msg.replies.push({
      id: newServerlessId('rep'),
      messageId: msg.id,
      toEmail: recipientEmail,
      subject: cleanSubject,
      body: cleanBody,
      deliveryMethod: 'smtp',
      sentAt: new Date().toISOString(),
    });
    msg.isRead = true;
    saveServerlessState(state);
    res.status(201).json({
      ok: true,
      delivery: 'smtp',
      messages: state.messages,
      stats: getAdminStatsFromState(),
    });
    return;
  }

  const msgReplyLogMatch = route.match(/^messages\/([^/]+)\/reply-log$/);
  if (msgReplyLogMatch && method === 'POST') {
    const msg = state.messages.find((m) => m.id === msgReplyLogMatch[1]);
    if (!msg) {
      res.status(404).json({ error: 'Contact message not found.' });
      return;
    }
    const body = await parseJsonBody(req);
    const parsed = messageReplySchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Reply subject and body are required.' });
      return;
    }
    const deliveryMethod = String(body.deliveryMethod || 'gmail') === 'mailto' ? 'mailto' : 'gmail';
    if (!msg.replies) msg.replies = [];
    msg.replies.push({
      id: newServerlessId('rep'),
      messageId: msg.id,
      toEmail: cleanText(msg.email, 160).toLowerCase(),
      subject: cleanText(parsed.data.subject, 200).replace(/[\r\n]+/g, ' ').trim(),
      body: cleanText(parsed.data.body, 6000),
      deliveryMethod,
      sentAt: new Date().toISOString(),
    });
    msg.isRead = true;
    saveServerlessState(state);
    res.status(201).json({
      ok: true,
      messages: state.messages,
      stats: getAdminStatsFromState(),
    });
    return;
  }

  const msgDeleteMatch = route.match(/^messages\/([^/]+)$/);
  if (msgDeleteMatch && method === 'DELETE') {
    state.messages = state.messages.filter((m) => m.id !== msgDeleteMatch[1]);
    saveServerlessState(state);
    res.status(200).json({ messages: state.messages, stats: getAdminStatsFromState() });
    return;
  }

  // --- Media ---
  if (route === 'media/upload' && method === 'POST') {
    await parseMultipartSingle(req, res, 'image');
    if (!req.file) {
      res.status(400).json({ error: 'No media file provided.' });
      return;
    }
    const detectedMime = detectImageMimeFromBytes(req.file.buffer) || detectVideoMimeFromBytes(req.file.buffer);
    if (!detectedMime) {
      res.status(400).json({ error: 'Unsupported or invalid media file. Allowed: JPG, PNG, WebP, GIF, MP4, WebM.' });
      return;
    }
    const rawBody = (req.body || {}) as Record<string, unknown>;
    const catRaw = String(rawBody.category || 'Other');
    const category = (['Projects', 'Profile', 'Services', 'Other'].includes(catRaw) ? catRaw : 'Other') as MediaItem['category'];
    const altText = cleanText(String(rawBody.altText || req.file.originalname), 160);
    const width = rawBody.width ? Number(rawBody.width) : null;
    const height = rawBody.height ? Number(rawBody.height) : null;

    const ext = MIME_TO_EXT[detectedMime];
    const filename = `${crypto.randomUUID()}.${ext}`;
    const target = getMediaFilePath(filename);
    if (target) {
      fs.writeFileSync(target, req.file.buffer);
    }
    const url = `/api/portfolio?media=${encodeURIComponent(filename)}`;
    const item: MediaItem = {
      id: newServerlessId('med'),
      filename,
      originalName: cleanText(req.file.originalname, 160),
      url,
      category,
      mimeType: detectedMime,
      sizeBytes: req.file.buffer.length,
      width: Number.isFinite(width) ? width : null,
      height: Number.isFinite(height) ? height : null,
      altText,
      createdAt: new Date().toISOString(),
    };
    state.media.unshift(item);
    saveServerlessState(state);
    res.status(201).json({ media: state.media, uploadedUrl: url });
    return;
  }

  const mediaReplaceMatch = route.match(/^media\/([^/]+)\/replace$/);
  if (mediaReplaceMatch && method === 'POST') {
    const existing = state.media.find((m) => m.id === mediaReplaceMatch[1]);
    if (!existing) {
      res.status(404).json({ error: 'Media item not found.' });
      return;
    }
    await parseMultipartSingle(req, res, 'image');
    if (!req.file) {
      res.status(400).json({ error: 'No replacement file provided.' });
      return;
    }
    const detectedMime = detectImageMimeFromBytes(req.file.buffer);
    if (!detectedMime) {
      res.status(400).json({ error: 'Invalid image format. Allowed: JPG, PNG, WebP, GIF.' });
      return;
    }
    const ext = MIME_TO_EXT[detectedMime];
    const filename = `${crypto.randomUUID()}.${ext}`;
    const target = getMediaFilePath(filename);
    if (target) {
      fs.writeFileSync(target, req.file.buffer);
    }
    existing.filename = filename;
    existing.originalName = cleanText(req.file.originalname, 160);
    existing.url = `/api/portfolio?media=${encodeURIComponent(filename)}`;
    existing.mimeType = detectedMime;
    existing.sizeBytes = req.file.buffer.length;
    saveServerlessState(state);
    res.status(200).json({ media: state.media });
    return;
  }

  const mediaDeleteMatch = route.match(/^media\/([^/]+)$/);
  if (mediaDeleteMatch && method === 'DELETE') {
    state.media = state.media.filter((m) => m.id !== mediaDeleteMatch[1]);
    saveServerlessState(state);
    res.status(200).json({ media: state.media });
    return;
  }

  // --- Site Settings ---
  if (route === 'settings' && method === 'PUT') {
    const body = await parseJsonBody(req);
    const parsed = siteSettingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings payload' });
      return;
    }
    const current = state.settings;
    const d = parsed.data;
    state.settings = {
      ...current,
      siteName: cleanText(d.siteName ?? current.siteName, 80),
      tagline: cleanText(d.tagline ?? current.tagline, 160),
      logoMark: cleanText(d.logoMark ?? current.logoMark, 10),
      logoUrl: (d.logoUrl ?? current.logoUrl).trim(),
      faviconUrl: (d.faviconUrl ?? current.faviconUrl).trim(),
      email: cleanText(d.email ?? current.email, 160),
      phone: cleanText(d.phone ?? current.phone, 40),
      location: cleanText(d.location ?? current.location, 160),
      footerText: cleanText(d.footerText ?? current.footerText, 400),
      heroBadge: cleanText(d.heroBadge ?? current.heroBadge, 100),
      heroHeading: cleanText(d.heroHeading ?? current.heroHeading, 140),
      heroRole: cleanText(d.heroRole ?? current.heroRole, 140),
      heroDescription: cleanText(d.heroDescription ?? current.heroDescription, 500),
      heroTags: (d.heroTags ?? current.heroTags).map((t) => cleanText(t, 50)),
      heroLocation: cleanText(d.heroLocation ?? current.heroLocation, 120),
      heroImage: (d.heroImage ?? current.heroImage).trim(),
      heroStat1Value: cleanText(d.heroStat1Value ?? current.heroStat1Value, 20),
      heroStat1Label: cleanText(d.heroStat1Label ?? current.heroStat1Label, 50),
      heroStat2Value: cleanText(d.heroStat2Value ?? current.heroStat2Value, 20),
      heroStat2Label: cleanText(d.heroStat2Label ?? current.heroStat2Label, 50),
      heroPrimaryCta: cleanText(d.heroPrimaryCta ?? current.heroPrimaryCta, 50),
      heroSecondaryCta: cleanText(d.heroSecondaryCta ?? current.heroSecondaryCta, 50),
      heroSocialCta: cleanText(d.heroSocialCta ?? current.heroSocialCta, 50),
      aboutHeading: cleanText(d.aboutHeading ?? current.aboutHeading, 100),
      aboutStatement: cleanText(d.aboutStatement ?? current.aboutStatement, 240),
      aboutBody1: cleanText(d.aboutBody1 ?? current.aboutBody1, 1500),
      aboutBody2: cleanText(d.aboutBody2 ?? current.aboutBody2, 1500),
      aboutTools: (d.aboutTools ?? current.aboutTools).map((t) => cleanText(t, 50)),
      aboutImage: (d.aboutImage ?? current.aboutImage).trim(),
      aboutStats: d.aboutStats ?? current.aboutStats,
      socialLinks: d.socialLinks ? normalizeUrlFieldsForSettings(d.socialLinks) : current.socialLinks,
      navigationItems: d.navigationItems
        ? d.navigationItems.map((n) => ({
            id: cleanText(n.id, 40),
            label: cleanText(n.label, 40),
            sectionId: cleanText(n.sectionId, 40),
            visible: Boolean(n.visible),
          }))
        : current.navigationItems,
      maintenanceMode: d.maintenanceMode ?? current.maintenanceMode,
      maintenanceMessage: cleanText(d.maintenanceMessage ?? current.maintenanceMessage, 600),
      appearance: d.appearance ?? current.appearance,
      seo: d.seo ?? current.seo,
    };
    saveServerlessState(state);
    res.status(200).json({ settings: state.settings });
    return;
  }

  // --- Admin Account ---
  if (route === 'account' && method === 'PUT') {
    const body = await parseJsonBody(req);
    const parsed = adminAccountUpdateSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid account settings' });
      return;
    }
    const d = parsed.data;
    const envActive = getConfiguredAdminPassword().length > 0;
    if (!state.adminUser && envActive && d.newPassword) {
      res.status(400).json({ error: 'Password is managed via ADMIN_PASSWORD environment variable in Vercel.' });
      return;
    }

    if (!state.adminUser) {
      state.adminUser = {
        id: 'env-admin',
        email: process.env.ADMIN_EMAIL || state.settings.email || 'shamirkarulai177@gmail.com',
        username: 'admin',
        displayName: 'Shamir',
        passwordHash: '',
        sessionTimeoutMinutes: 60,
      };
    }

    if (d.newPassword) {
      if (envActive) {
        res.status(400).json({ error: 'Password is managed via ADMIN_PASSWORD environment variable in Vercel.' });
        return;
      }
      if (!d.currentPassword || !verifyPassword(d.currentPassword, state.adminUser.passwordHash)) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
      state.adminUser.passwordHash = hashPassword(d.newPassword);
    }

    state.adminUser.email = cleanText(d.email ?? state.adminUser.email, 160).toLowerCase();
    state.adminUser.username = cleanText(d.username ?? state.adminUser.username, 40).toLowerCase();
    state.adminUser.displayName = cleanText(d.displayName ?? state.adminUser.displayName, 60);
    state.adminUser.sessionTimeoutMinutes = d.sessionTimeoutMinutes ?? state.adminUser.sessionTimeoutMinutes;
    saveServerlessState(state);
    res.status(200).json({ account: getAdminAccountInfoFromState() });
    return;
  }

  res.status(404).json({ error: 'Admin API endpoint not found.' });
}
