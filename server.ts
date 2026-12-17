import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';
import {
  type AuthedRequest,
  authenticateAdminByPassword,
  checkAuthRateLimit,
  clearAuthFailures,
  clearSessionCookie,
  createInitialAdmin,
  createRateLimiter,
  extractSessionFromRequest,
  hashPassword,
  isAdminInitialized,
  recordAuthFailure,
  registerSessionActivity,
  requireAdmin,
  revokeSession,
  setSessionCookie,
  signSessionToken,
  verifyCsrfForMutation,
  verifyPassword,
} from './server/auth.ts';
import { ensureDefaultCvPdf } from './server/cvGenerator.ts';
import {
  CV_UPLOADS_DIR,
  db,
  getAdminAccountInfo,
  getAdminDashboardStats,
  getAllAdminMessages,
  getAllAdminProjects,
  getAllAdminResumeEntries,
  getAllAdminServices,
  getAllAdminSkills,
  getAllAdminTestimonials,
  getAllMediaItems,
  getPublicPortfolioData,
  getPublicProjectBySlug,
  getSiteSettings,
  MEDIA_UPLOADS_DIR,
  newId,
  UPLOADS_DIR,
} from './server/db.ts';
import {
  adminAccountUpdateSchema,
  cleanText,
  contactSchema,
  detectImageMimeFromBytes,
  detectVideoMimeFromBytes,
  isPdfBuffer,
  loginSchema,
  messageReplySchema,
  normalizeExternalUrl,
  projectSchema,
  reorderSchema,
  resumeEntrySchema,
  serviceSchema,
  setupSchema,
  siteSettingsUpdateSchema,
  skillSchema,
  testimonialSchema,
  toSlug,
} from './server/validation.ts';

dotenv.config();

const PORT = 3000;
const app = express();
app.set('trust proxy', 1);

app.use(express.json({ limit: '1mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 }, // 30MB max upload (supports MP4/WebM & images)
});

const contactLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 6, keyPrefix: 'contact' });
const viewLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 30, keyPrefix: 'view' });

function isRequestHttps(req: express.Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.includes('https')) return true;
  return req.secure;
}

function getBaseUrl(req: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    return envUrl.replace(/\/+$/, '');
  }
  const proto = isRequestHttps(req) ? 'https' : 'http';
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function safeResolveUploadPath(baseDir: string, relativeFile: string): string | null {
  const cleanName = path.basename(relativeFile);
  if (!cleanName || cleanName === '.' || cleanName === '..') return null;
  const resolved = path.resolve(baseDir, cleanName);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

// Safely serve uploaded media images
app.get('/uploads/media/:filename', (req, res) => {
  const target = safeResolveUploadPath(MEDIA_UPLOADS_DIR, req.params.filename);
  if (!target || !fs.existsSync(target)) {
    res.status(404).end();
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(target);
});

// Dynamic robots.txt
app.get('/robots.txt', (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/admin',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n'),
  );
});

// Dynamic sitemap.xml
app.get('/sitemap.xml', (req, res) => {
  const baseUrl = getBaseUrl(req);
  const { projects } = getPublicPortfolioData();
  const today = new Date().toISOString().split('T')[0];

  const urls = [
    `  <url>\n    <loc>${baseUrl}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...projects.map(
      (p) =>
        `  <url>\n    <loc>${baseUrl}/work/${encodeURIComponent(p.slug)}</loc>\n    <lastmod>${p.updatedAt.split('T')[0]}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>`,
    ),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
  ].join('\n');

  res.type('application/xml').send(xml);
});

// ==================== PUBLIC PORTFOLIO API ====================

app.get('/api/portfolio', (_req, res) => {
  res.json(getPublicPortfolioData());
});

app.get('/api/projects/:slug', (req, res) => {
  const slug = cleanText(req.params.slug, 100);
  const project = getPublicProjectBySlug(slug);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  res.json({ project });
});

app.post('/api/analytics/view', viewLimiter, (_req, res) => {
  db.prepare('UPDATE site_settings SET page_views = page_views + 1 WHERE id = 1').run();
  res.status(204).end();
});

app.get('/api/cv/download', (_req, res) => {
  const settings = getSiteSettings();
  if (!settings.cvFilename) {
    res.status(404).json({ error: 'Resume file is currently unavailable.' });
    return;
  }
  const target = safeResolveUploadPath(CV_UPLOADS_DIR, settings.cvFilename);
  if (!target || !fs.existsSync(target)) {
    res.status(404).json({ error: 'Resume file not found.' });
    return;
  }
  res.download(target, settings.cvFilename);
});

function getSmtpConfig(): { host: string; port: number; user: string; pass: string; from: string } | null {
  const host = process.env.SMTP_HOST?.trim() || '';
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  if (!host || !user || !pass) return null;
  const rawPort = Number(process.env.SMTP_PORT || '587');
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 587;
  const from = process.env.SMTP_FROM?.trim() || user;
  return { host, port, user, pass, from };
}

function isSmtpConfigured(): boolean {
  return getSmtpConfig() !== null;
}

async function sendContactEmailNotification(params: {
  toEmail: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): Promise<void> {
  const smtp = getSmtpConfig();
  if (!smtp) return;

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: { user: smtp.user, pass: smtp.pass },
  });

  await transporter.sendMail({
    from: smtp.from,
    to: params.toEmail,
    replyTo: params.senderEmail,
    subject: `[Portfolio Inquiry] ${params.subject}`,
    text: `New message from ${params.senderName} (${params.senderEmail}):\n\n${params.message}`,
  });
}

async function sendDirectEmailReply(params: {
  toEmail: string;
  toName: string;
  replyToEmail: string;
  studioName: string;
  subject: string;
  body: string;
}): Promise<void> {
  const smtp = getSmtpConfig();
  if (!smtp) {
    throw new Error('SMTP_NOT_CONFIGURED');
  }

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

app.post('/api/contact', contactLimiter, async (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid form submission' });
    return;
  }

  // Honeypot anti-spam trap
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    res.status(200).json({ ok: true, message: 'Message received.' });
    return;
  }

  const name = cleanText(parsed.data.name, 120);
  const email = cleanText(parsed.data.email, 160).toLowerCase();
  const subject = cleanText(parsed.data.subject, 180);
  const message = cleanText(parsed.data.message, 4000);

  const rawIp = ((req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0] || req.ip || 'unknown').trim();
  const ipHash = crypto.createHash('sha256').update(rawIp).digest('hex').slice(0, 16);

  // Prevent duplicate rapid submissions within 2 minutes
  const twoMinsAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const duplicate = db
    .prepare(
      'SELECT id FROM contact_messages WHERE email = ? AND subject = ? AND message = ? AND created_at > ? LIMIT 1',
    )
    .get(email, subject, message, twoMinsAgo);

  if (duplicate) {
    res.status(429).json({ error: 'You already submitted this message moments ago.' });
    return;
  }

  const id = newId('msg');
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO contact_messages (id, name, email, subject, message, is_read, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
  ).run(id, name, email, subject, message, ipHash, now);

  const settings = getSiteSettings();
  try {
    await sendContactEmailNotification({
      toEmail: settings.email,
      senderName: name,
      senderEmail: email,
      subject,
      message,
    });
  } catch (err) {
    console.warn('SMTP email notification skipped/failed:', err instanceof Error ? err.message : String(err));
  }

  res.status(201).json({ ok: true, message: 'Thank you. Your message has been sent to Shamir.' });
});

// ==================== AUTHENTICATION API ====================

function handleAuthStatus(req: express.Request, res: express.Response): void {
  const initialized = isAdminInitialized();
  const { session } = extractSessionFromRequest(req);
  if (!session) {
    res.json({ initialized, authenticated: false, user: null });
    return;
  }
  res.json({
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

function handleAuthSetup(req: express.Request, res: express.Response): void {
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
  const parsed = setupSchema.safeParse(req.body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message || 'Invalid setup fields';
    res.status(400).json({ success: false, message: msg, error: msg });
    return;
  }

  try {
    const admin = createInitialAdmin({
      password: parsed.data.password,
    });
    clearAuthFailures(req, 'setup');
    clearAuthFailures(req, 'login');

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
      exp: now + 7 * 24 * 60 * 60 * 1000,
    });
    registerSessionActivity(jti);
    setSessionCookie(res, token, true, isRequestHttps(req));

    res.status(201).json({
      success: true,
      token,
      user: {
        email: admin.email,
        username: admin.username,
        displayName: admin.displayName,
        timeoutMinutes: admin.timeoutMinutes,
      },
    });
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

function handleAuthLogin(req: express.Request, res: express.Response): void {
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
  const parsed = loginSchema.safeParse(req.body);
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

  const ttlMs = 12 * 60 * 60 * 1000;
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
  registerSessionActivity(jti);
  setSessionCookie(res, token, true, isRequestHttps(req));

  res.json({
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

function handleAuthLogout(req: express.Request, res: express.Response): void {
  if (!verifyCsrfForMutation(req)) {
    res.status(403).json({ error: 'Forbidden request origin' });
    return;
  }
  const { session } = extractSessionFromRequest(req);
  if (session) {
    revokeSession(session.jti);
  }
  clearSessionCookie(res, isRequestHttps(req));
  res.json({ success: true, ok: true });
}

app.get('/api/auth/status', handleAuthStatus);
app.get('/api/admin/status', handleAuthStatus);

app.post('/api/auth/setup', handleAuthSetup);
app.post('/api/admin/setup', handleAuthSetup);

app.post('/api/auth/login', handleAuthLogin);
app.post('/api/admin/login', handleAuthLogin);

app.post('/api/auth/logout', handleAuthLogout);
app.post('/api/admin/logout', handleAuthLogout);

app.post('/api/auth/ping', requireAdmin, (_req, res) => {
  res.json({ ok: true });
});
app.post('/api/admin/ping', requireAdmin, (_req, res) => {
  res.json({ ok: true });
});

// ==================== PROTECTED ADMIN API ====================

app.get('/api/admin/bootstrap', requireAdmin, (_req, res) => {
  res.json({
    stats: getAdminDashboardStats(),
    settings: getSiteSettings(),
    projects: getAllAdminProjects(),
    services: getAllAdminServices(),
    skills: getAllAdminSkills(),
    testimonials: getAllAdminTestimonials(),
    resumeEntries: getAllAdminResumeEntries(),
    messages: getAllAdminMessages(),
    media: getAllMediaItems(),
    account: getAdminAccountInfo(),
    smtpConfigured: isSmtpConfigured(),
  });
});

// --- Projects CRUD ---
function ensureUniqueSlug(desired: string, excludeId?: string): string {
  const base = toSlug(desired) || `project-${crypto.randomUUID().slice(0, 6)}`;
  let candidate = base;
  let counter = 2;
  while (true) {
    const existing = db
      .prepare('SELECT id FROM projects WHERE slug = ? LIMIT 1')
      .get(candidate) as { id: string } | undefined;
    if (!existing || existing.id === excludeId) return candidate;
    candidate = `${base}-${counter++}`;
  }
}

app.post('/api/admin/projects', requireAdmin, (req, res) => {
  const parsed = projectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project data' });
    return;
  }
  const d = parsed.data;
  const id = newId('proj');
  const slug = ensureUniqueSlug(d.slug?.trim() ? d.slug : d.title);
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM projects').get() as {
    max_order: number;
  };
  const sortOrder = Number(maxOrderRow.max_order) + 1;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO projects (
      id, slug, title, category, description, long_description, client, year, tool,
      services_used, cover_image, gallery_images, video_url, project_url, credits,
      featured, status, publish_at, sort_order, seo_title, seo_description, og_image,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    slug,
    cleanText(d.title, 160),
    d.category,
    cleanText(d.description, 500),
    cleanText(d.longDescription, 8000),
    cleanText(d.client, 160),
    cleanText(d.year, 20),
    cleanText(d.tool, 120),
    JSON.stringify(d.servicesUsed.map((s) => cleanText(s, 80))),
    d.coverImage.trim(),
    JSON.stringify(d.galleryImages.map((u) => u.trim()).filter(Boolean)),
    d.videoUrl.trim(),
    d.projectUrl.trim(),
    cleanText(d.credits, 300),
    d.featured ? 1 : 0,
    d.status,
    d.publishAt || null,
    sortOrder,
    cleanText(d.seoTitle, 160),
    cleanText(d.seoDescription, 320),
    d.ogImage.trim(),
    now,
    now,
  );

  res.status(201).json({ projects: getAllAdminProjects(), stats: getAdminDashboardStats() });
});

app.put('/api/admin/projects/reorder', requireAdmin, (req, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reorder list' });
    return;
  }
  const stmt = db.prepare('UPDATE projects SET sort_order = ? WHERE id = ?');
  db.exec('BEGIN');
  try {
    parsed.data.orderedIds.forEach((id, idx) => stmt.run(idx, id));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.json({ projects: getAllAdminProjects() });
});

app.put('/api/admin/projects/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT id FROM projects WHERE id = ?').get(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  const parsed = projectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project data' });
    return;
  }
  const d = parsed.data;
  const slug = ensureUniqueSlug(d.slug?.trim() ? d.slug : d.title, String(req.params.id));
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE projects SET
      slug = ?, title = ?, category = ?, description = ?, long_description = ?,
      client = ?, year = ?, tool = ?, services_used = ?, cover_image = ?,
      gallery_images = ?, video_url = ?, project_url = ?, credits = ?,
      featured = ?, status = ?, publish_at = ?, seo_title = ?, seo_description = ?,
      og_image = ?, updated_at = ?
    WHERE id = ?
  `).run(
    slug,
    cleanText(d.title, 160),
    d.category,
    cleanText(d.description, 500),
    cleanText(d.longDescription, 8000),
    cleanText(d.client, 160),
    cleanText(d.year, 20),
    cleanText(d.tool, 120),
    JSON.stringify(d.servicesUsed.map((s) => cleanText(s, 80))),
    d.coverImage.trim(),
    JSON.stringify(d.galleryImages.map((u) => u.trim()).filter(Boolean)),
    d.videoUrl.trim(),
    d.projectUrl.trim(),
    cleanText(d.credits, 300),
    d.featured ? 1 : 0,
    d.status,
    d.publishAt || null,
    cleanText(d.seoTitle, 160),
    cleanText(d.seoDescription, 320),
    d.ogImage.trim(),
    now,
    req.params.id,
  );

  res.json({ projects: getAllAdminProjects(), stats: getAdminDashboardStats() });
});

app.post('/api/admin/projects/:id/duplicate', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  const id = newId('proj');
  const title = `${String(row.title)} (Copy)`;
  const slug = ensureUniqueSlug(`${String(row.slug)}-copy`);
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM projects').get() as {
    max_order: number;
  };
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO projects (
      id, slug, title, category, description, long_description, client, year, tool,
      services_used, cover_image, gallery_images, video_url, project_url, credits,
      featured, status, publish_at, sort_order, seo_title, seo_description, og_image,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', NULL, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    slug,
    title,
    String(row.category ?? 'Other'),
    String(row.description ?? ''),
    String(row.long_description ?? ''),
    String(row.client ?? ''),
    String(row.year ?? ''),
    String(row.tool ?? ''),
    String(row.services_used ?? '[]'),
    String(row.cover_image ?? ''),
    String(row.gallery_images ?? '[]'),
    String(row.video_url ?? ''),
    String(row.project_url ?? ''),
    String(row.credits ?? ''),
    0,
    Number(maxOrderRow.max_order) + 1,
    String(row.seo_title ?? ''),
    String(row.seo_description ?? ''),
    String(row.og_image ?? ''),
    now,
    now,
  );

  res.status(201).json({ projects: getAllAdminProjects(), stats: getAdminDashboardStats() });
});

app.delete('/api/admin/projects/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  res.json({ projects: getAllAdminProjects(), stats: getAdminDashboardStats() });
});

// --- Services CRUD ---
app.post('/api/admin/services', requireAdmin, (req, res) => {
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service data' });
    return;
  }
  const d = parsed.data;
  const id = newId('srv');
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM services').get() as {
    max_order: number;
  };
  db.prepare(`
    INSERT INTO services (id, number, title, description, icon, learn_more_url, status, publish_at, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    cleanText(d.number, 10),
    cleanText(d.title, 100),
    cleanText(d.description, 400),
    cleanText(d.icon, 40),
    d.learnMoreUrl.trim(),
    d.status,
    d.publishAt || null,
    Number(maxOrderRow.max_order) + 1,
  );
  res.status(201).json({ services: getAllAdminServices(), stats: getAdminDashboardStats() });
});

app.put('/api/admin/services/reorder', requireAdmin, (req, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reorder list' });
    return;
  }
  const stmt = db.prepare('UPDATE services SET sort_order = ? WHERE id = ?');
  db.exec('BEGIN');
  try {
    parsed.data.orderedIds.forEach((id, idx) => stmt.run(idx, id));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.json({ services: getAllAdminServices() });
});

app.put('/api/admin/services/:id', requireAdmin, (req, res) => {
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service data' });
    return;
  }
  const d = parsed.data;
  db.prepare(`
    UPDATE services SET number = ?, title = ?, description = ?, icon = ?, learn_more_url = ?, status = ?, publish_at = ?
    WHERE id = ?
  `).run(
    cleanText(d.number, 10),
    cleanText(d.title, 100),
    cleanText(d.description, 400),
    cleanText(d.icon, 40),
    d.learnMoreUrl.trim(),
    d.status,
    d.publishAt || null,
    req.params.id,
  );
  res.json({ services: getAllAdminServices(), stats: getAdminDashboardStats() });
});

app.delete('/api/admin/services/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM services WHERE id = ?').run(req.params.id);
  res.json({ services: getAllAdminServices(), stats: getAdminDashboardStats() });
});

// --- Skills CRUD ---
app.post('/api/admin/skills', requireAdmin, (req, res) => {
  const parsed = skillSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill data' });
    return;
  }
  const d = parsed.data;
  const id = newId('sk');
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM skills').get() as {
    max_order: number;
  };
  db.prepare(`
    INSERT INTO skills (id, name, percentage, icon, category, status, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    cleanText(d.name, 80),
    d.percentage,
    cleanText(d.icon, 40),
    cleanText(d.category, 60),
    d.status,
    Number(maxOrderRow.max_order) + 1,
  );
  res.status(201).json({ skills: getAllAdminSkills(), stats: getAdminDashboardStats() });
});

app.put('/api/admin/skills/reorder', requireAdmin, (req, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reorder list' });
    return;
  }
  const stmt = db.prepare('UPDATE skills SET sort_order = ? WHERE id = ?');
  db.exec('BEGIN');
  try {
    parsed.data.orderedIds.forEach((id, idx) => stmt.run(idx, id));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.json({ skills: getAllAdminSkills() });
});

app.put('/api/admin/skills/:id', requireAdmin, (req, res) => {
  const parsed = skillSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill data' });
    return;
  }
  const d = parsed.data;
  db.prepare(`
    UPDATE skills SET name = ?, percentage = ?, icon = ?, category = ?, status = ?
    WHERE id = ?
  `).run(cleanText(d.name, 80), d.percentage, cleanText(d.icon, 40), cleanText(d.category, 60), d.status, req.params.id);
  res.json({ skills: getAllAdminSkills(), stats: getAdminDashboardStats() });
});

app.delete('/api/admin/skills/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM skills WHERE id = ?').run(req.params.id);
  res.json({ skills: getAllAdminSkills(), stats: getAdminDashboardStats() });
});

// --- Testimonials CRUD ---
app.post('/api/admin/testimonials', requireAdmin, (req, res) => {
  const parsed = testimonialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid testimonial data' });
    return;
  }
  const d = parsed.data;
  const id = newId('test');
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM testimonials').get() as {
    max_order: number;
  };
  const initials =
    d.avatarInitial.trim() ||
    d.clientName
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

  db.prepare(`
    INSERT INTO testimonials (id, client_name, role, company, testimonial, avatar_initial, avatar_url, status, publish_at, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    cleanText(d.clientName, 100),
    cleanText(d.role, 100),
    cleanText(d.company, 100),
    cleanText(d.testimonial, 800),
    initials,
    d.avatarUrl.trim(),
    d.status,
    d.publishAt || null,
    Number(maxOrderRow.max_order) + 1,
  );
  res.status(201).json({ testimonials: getAllAdminTestimonials(), stats: getAdminDashboardStats() });
});

app.put('/api/admin/testimonials/reorder', requireAdmin, (req, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reorder list' });
    return;
  }
  const stmt = db.prepare('UPDATE testimonials SET sort_order = ? WHERE id = ?');
  db.exec('BEGIN');
  try {
    parsed.data.orderedIds.forEach((id, idx) => stmt.run(idx, id));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.json({ testimonials: getAllAdminTestimonials() });
});

app.put('/api/admin/testimonials/:id', requireAdmin, (req, res) => {
  const parsed = testimonialSchema.safeParse(req.body);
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

  db.prepare(`
    UPDATE testimonials SET client_name = ?, role = ?, company = ?, testimonial = ?, avatar_initial = ?, avatar_url = ?, status = ?, publish_at = ?
    WHERE id = ?
  `).run(
    cleanText(d.clientName, 100),
    cleanText(d.role, 100),
    cleanText(d.company, 100),
    cleanText(d.testimonial, 800),
    initials,
    d.avatarUrl.trim(),
    d.status,
    d.publishAt || null,
    req.params.id,
  );
  res.json({ testimonials: getAllAdminTestimonials(), stats: getAdminDashboardStats() });
});

app.delete('/api/admin/testimonials/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM testimonials WHERE id = ?').run(req.params.id);
  res.json({ testimonials: getAllAdminTestimonials(), stats: getAdminDashboardStats() });
});

// --- Resume Entries & CV Upload ---
app.post('/api/admin/resume/entries', requireAdmin, (req, res) => {
  const parsed = resumeEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid resume entry' });
    return;
  }
  const d = parsed.data;
  const id = newId('res');
  const maxOrderRow = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM resume_entries WHERE entry_type = ?')
    .get(d.entryType) as { max_order: number };
  db.prepare(`
    INSERT INTO resume_entries (id, entry_type, period_or_year, title, organization, description, status, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    d.entryType,
    cleanText(d.periodOrYear, 40),
    cleanText(d.title, 140),
    cleanText(d.organization, 140),
    cleanText(d.description, 500),
    d.status,
    Number(maxOrderRow.max_order) + 1,
  );
  res.status(201).json({ resumeEntries: getAllAdminResumeEntries() });
});

app.put('/api/admin/resume/entries/reorder', requireAdmin, (req, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reorder list' });
    return;
  }
  const stmt = db.prepare('UPDATE resume_entries SET sort_order = ? WHERE id = ?');
  db.exec('BEGIN');
  try {
    parsed.data.orderedIds.forEach((id, idx) => stmt.run(idx, id));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.json({ resumeEntries: getAllAdminResumeEntries() });
});

app.put('/api/admin/resume/entries/:id', requireAdmin, (req, res) => {
  const parsed = resumeEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid resume entry' });
    return;
  }
  const d = parsed.data;
  db.prepare(`
    UPDATE resume_entries SET entry_type = ?, period_or_year = ?, title = ?, organization = ?, description = ?, status = ?
    WHERE id = ?
  `).run(
    d.entryType,
    cleanText(d.periodOrYear, 40),
    cleanText(d.title, 140),
    cleanText(d.organization, 140),
    cleanText(d.description, 500),
    d.status,
    req.params.id,
  );
  res.json({ resumeEntries: getAllAdminResumeEntries() });
});

app.delete('/api/admin/resume/entries/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM resume_entries WHERE id = ?').run(req.params.id);
  res.json({ resumeEntries: getAllAdminResumeEntries() });
});

app.post('/api/admin/resume/cv', requireAdmin, uploadMemory.single('cv'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please choose a PDF file to upload.' });
    return;
  }
  if (!isPdfBuffer(req.file.buffer)) {
    res.status(400).json({ error: 'Only valid PDF documents are permitted for the CV.' });
    return;
  }

  const settings = getSiteSettings();
  if (settings.cvFilename) {
    const oldTarget = safeResolveUploadPath(CV_UPLOADS_DIR, settings.cvFilename);
    if (oldTarget && fs.existsSync(oldTarget)) {
      fs.unlinkSync(oldTarget);
    }
  }

  const safeBase = toSlug(req.file.originalname.replace(/\.pdf$/i, '')) || 'Shamir_VK_CV';
  const filename = `${safeBase}-${Date.now()}.pdf`;
  const target = safeResolveUploadPath(CV_UPLOADS_DIR, filename);
  if (!target) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  fs.writeFileSync(target, req.file.buffer);
  const now = new Date().toISOString();
  db.prepare('UPDATE site_settings SET cv_url = ?, cv_filename = ?, cv_updated_at = ? WHERE id = 1').run(
    '/api/cv/download',
    filename,
    now,
  );

  res.json({ settings: getSiteSettings() });
});

app.delete('/api/admin/resume/cv', requireAdmin, (req, res) => {
  const settings = getSiteSettings();
  if (settings.cvFilename) {
    const oldTarget = safeResolveUploadPath(CV_UPLOADS_DIR, settings.cvFilename);
    if (oldTarget && fs.existsSync(oldTarget)) {
      fs.unlinkSync(oldTarget);
    }
  }
  // If query ?restore=default is passed, regenerate default, else clear
  if (req.query.restore === 'default') {
    const filename = 'Shamir_VK_CV.pdf';
    ensureDefaultCvPdf(path.join(CV_UPLOADS_DIR, filename));
    db.prepare('UPDATE site_settings SET cv_url = ?, cv_filename = ?, cv_updated_at = ? WHERE id = 1').run(
      '/api/cv/download',
      filename,
      new Date().toISOString(),
    );
  } else {
    db.prepare('UPDATE site_settings SET cv_url = ?, cv_filename = ?, cv_updated_at = ? WHERE id = 1').run(
      '',
      '',
      new Date().toISOString(),
    );
  }
  res.json({ settings: getSiteSettings() });
});

// --- Contact Messages ---
app.patch('/api/admin/messages/:id/read', requireAdmin, (req, res) => {
  const isRead = req.body?.isRead ? 1 : 0;
  db.prepare('UPDATE contact_messages SET is_read = ? WHERE id = ?').run(isRead, req.params.id);
  res.json({ messages: getAllAdminMessages(), stats: getAdminDashboardStats() });
});

app.post('/api/admin/messages/:id/reply', requireAdmin, async (req, res) => {
  const msg = db
    .prepare('SELECT id, name, email, subject FROM contact_messages WHERE id = ?')
    .get(req.params.id) as { id: string; name: string; email: string; subject: string } | undefined;
  if (!msg) {
    res.status(404).json({ error: 'Contact message not found.' });
    return;
  }

  const parsed = messageReplySchema.safeParse(req.body);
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

  if (!isSmtpConfigured()) {
    res.status(400).json({
      error:
        'Direct server email (SMTP) is not configured yet. Use "Send via Gmail" or "Open Mail App" below, or add SMTP_HOST, SMTP_USER, and SMTP_PASS in Settings -> Secrets.',
      smtpConfigured: false,
    });
    return;
  }

  const settings = getSiteSettings();
  try {
    await sendDirectEmailReply({
      toEmail: recipientEmail,
      toName: msg.name,
      replyToEmail: settings.email,
      studioName: settings.siteName,
      subject: cleanSubject,
      body: cleanBody,
    });
  } catch (err) {
    console.error('Failed to send reply email:', err instanceof Error ? err.message : String(err));
    res.status(502).json({
      error: 'Could not deliver email via the configured SMTP server. Check SMTP credentials or use Gmail/Mail App below.',
    });
    return;
  }

  const replyId = newId('rep');
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO message_replies (id, message_id, to_email, subject, body, delivery_method, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(replyId, msg.id, recipientEmail, cleanSubject, cleanBody, 'smtp', now);
  db.prepare('UPDATE contact_messages SET is_read = 1 WHERE id = ?').run(msg.id);

  res.status(201).json({
    ok: true,
    delivery: 'smtp',
    messages: getAllAdminMessages(),
    stats: getAdminDashboardStats(),
  });
});

app.post('/api/admin/messages/:id/reply-log', requireAdmin, (req, res) => {
  const msg = db
    .prepare('SELECT id, email FROM contact_messages WHERE id = ?')
    .get(req.params.id) as { id: string; email: string } | undefined;
  if (!msg) {
    res.status(404).json({ error: 'Contact message not found.' });
    return;
  }

  const parsed = messageReplySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Reply subject and body are required.' });
    return;
  }

  const methodRaw = String(req.body?.deliveryMethod || 'gmail');
  const deliveryMethod = methodRaw === 'mailto' ? 'mailto' : 'gmail';
  const replyId = newId('rep');
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO message_replies (id, message_id, to_email, subject, body, delivery_method, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(
    replyId,
    msg.id,
    cleanText(msg.email, 160).toLowerCase(),
    cleanText(parsed.data.subject, 200).replace(/[\r\n]+/g, ' ').trim(),
    cleanText(parsed.data.body, 6000),
    deliveryMethod,
    now,
  );
  db.prepare('UPDATE contact_messages SET is_read = 1 WHERE id = ?').run(msg.id);

  res.status(201).json({
    ok: true,
    messages: getAllAdminMessages(),
    stats: getAdminDashboardStats(),
  });
});

app.delete('/api/admin/messages/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM contact_messages WHERE id = ?').run(req.params.id);
  res.json({ messages: getAllAdminMessages(), stats: getAdminDashboardStats() });
});

// --- Media Library ---
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};

app.post('/api/admin/media/upload', requireAdmin, uploadMemory.single('image'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No media file provided.' });
    return;
  }
  const detectedMime = detectImageMimeFromBytes(req.file.buffer) || detectVideoMimeFromBytes(req.file.buffer);
  if (!detectedMime) {
    res.status(400).json({ error: 'Unsupported or invalid media file. Allowed: JPG, PNG, WebP, GIF, MP4, WebM.' });
    return;
  }
  const categoryRaw = String(req.body?.category || 'Other');
  const category = ['Projects', 'Profile', 'Services', 'Other'].includes(categoryRaw) ? categoryRaw : 'Other';
  const altText = cleanText(String(req.body?.altText || req.file.originalname), 160);
  const width = req.body?.width ? Number(req.body.width) : null;
  const height = req.body?.height ? Number(req.body.height) : null;

  const ext = MIME_TO_EXT[detectedMime];
  const filename = `${crypto.randomUUID()}.${ext}`;
  const target = safeResolveUploadPath(MEDIA_UPLOADS_DIR, filename);
  if (!target) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }
  fs.writeFileSync(target, req.file.buffer);

  const id = newId('med');
  const url = `/uploads/media/${filename}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO media_items (id, filename, original_name, url, category, mime_type, size_bytes, width, height, alt_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    filename,
    cleanText(req.file.originalname, 160),
    url,
    category,
    detectedMime,
    req.file.buffer.length,
    Number.isFinite(width) ? width : null,
    Number.isFinite(height) ? height : null,
    altText,
    now,
  );

  res.status(201).json({ media: getAllMediaItems(), uploadedUrl: url });
});

app.post('/api/admin/media/:id/replace', requireAdmin, uploadMemory.single('image'), (req, res) => {
  const existing = db.prepare('SELECT * FROM media_items WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Media item not found.' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: 'No replacement file provided.' });
    return;
  }
  const detectedMime = detectImageMimeFromBytes(req.file.buffer);
  if (!detectedMime) {
    res.status(400).json({ error: 'Invalid image format. Allowed: JPG, PNG, WebP, GIF.' });
    return;
  }

  // Delete old uploaded file if it lived in /uploads/media/
  const oldUrl = String(existing.url);
  if (oldUrl.startsWith('/uploads/media/')) {
    const oldTarget = safeResolveUploadPath(MEDIA_UPLOADS_DIR, String(existing.filename));
    if (oldTarget && fs.existsSync(oldTarget)) fs.unlinkSync(oldTarget);
  }

  const ext = MIME_TO_EXT[detectedMime];
  const filename = `${crypto.randomUUID()}.${ext}`;
  const target = safeResolveUploadPath(MEDIA_UPLOADS_DIR, filename);
  if (!target) {
    res.status(400).json({ error: 'Invalid path.' });
    return;
  }
  fs.writeFileSync(target, req.file.buffer);
  const newUrl = `/uploads/media/${filename}`;

  db.prepare(`
    UPDATE media_items SET filename = ?, original_name = ?, url = ?, mime_type = ?, size_bytes = ?
    WHERE id = ?
  `).run(filename, cleanText(req.file.originalname, 160), newUrl, detectedMime, req.file.buffer.length, req.params.id);

  res.json({ media: getAllMediaItems() });
});

app.delete('/api/admin/media/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM media_items WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (existing) {
    const oldUrl = String(existing.url);
    if (oldUrl.startsWith('/uploads/media/')) {
      const oldTarget = safeResolveUploadPath(MEDIA_UPLOADS_DIR, String(existing.filename));
      if (oldTarget && fs.existsSync(oldTarget)) fs.unlinkSync(oldTarget);
    }
    db.prepare('DELETE FROM media_items WHERE id = ?').run(req.params.id);
  }
  res.json({ media: getAllMediaItems() });
});

// --- Site Settings, Hero, About, Social, Appearance, SEO ---
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const parsed = siteSettingsUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings payload' });
    return;
  }
  const current = getSiteSettings();
  const d = parsed.data;

  db.prepare(`
    UPDATE site_settings SET
      site_name = ?, tagline = ?, logo_mark = ?, logo_url = ?, favicon_url = ?,
      email = ?, phone = ?, location = ?, footer_text = ?,
      hero_badge = ?, hero_heading = ?, hero_role = ?, hero_description = ?, hero_tags = ?,
      hero_location = ?, hero_image = ?, hero_stat1_value = ?, hero_stat1_label = ?,
      hero_stat2_value = ?, hero_stat2_label = ?, hero_primary_cta = ?, hero_secondary_cta = ?,
      hero_social_cta = ?, about_heading = ?, about_statement = ?, about_body_1 = ?,
      about_body_2 = ?, about_tools = ?, about_image = ?, about_stats = ?,
      social_links = ?, navigation_items = ?, maintenance_mode = ?, maintenance_message = ?,
      appearance = ?, seo = ?
    WHERE id = 1
  `).run(
    cleanText(d.siteName ?? current.siteName, 80),
    cleanText(d.tagline ?? current.tagline, 160),
    cleanText(d.logoMark ?? current.logoMark, 10),
    (d.logoUrl ?? current.logoUrl).trim(),
    (d.faviconUrl ?? current.faviconUrl).trim(),
    cleanText(d.email ?? current.email, 160),
    cleanText(d.phone ?? current.phone, 40),
    cleanText(d.location ?? current.location, 160),
    cleanText(d.footerText ?? current.footerText, 400),
    cleanText(d.heroBadge ?? current.heroBadge, 100),
    cleanText(d.heroHeading ?? current.heroHeading, 140),
    cleanText(d.heroRole ?? current.heroRole, 140),
    cleanText(d.heroDescription ?? current.heroDescription, 500),
    JSON.stringify((d.heroTags ?? current.heroTags).map((t) => cleanText(t, 50))),
    cleanText(d.heroLocation ?? current.heroLocation, 120),
    (d.heroImage ?? current.heroImage).trim(),
    cleanText(d.heroStat1Value ?? current.heroStat1Value, 20),
    cleanText(d.heroStat1Label ?? current.heroStat1Label, 50),
    cleanText(d.heroStat2Value ?? current.heroStat2Value, 20),
    cleanText(d.heroStat2Label ?? current.heroStat2Label, 50),
    cleanText(d.heroPrimaryCta ?? current.heroPrimaryCta, 50),
    cleanText(d.heroSecondaryCta ?? current.heroSecondaryCta, 50),
    cleanText(d.heroSocialCta ?? current.heroSocialCta, 50),
    cleanText(d.aboutHeading ?? current.aboutHeading, 100),
    cleanText(d.aboutStatement ?? current.aboutStatement, 240),
    cleanText(d.aboutBody1 ?? current.aboutBody1, 1500),
    cleanText(d.aboutBody2 ?? current.aboutBody2, 1500),
    JSON.stringify((d.aboutTools ?? current.aboutTools).map((t) => cleanText(t, 50))),
    (d.aboutImage ?? current.aboutImage).trim(),
    JSON.stringify(d.aboutStats ?? current.aboutStats),
    JSON.stringify(
      d.socialLinks
        ? {
            instagram: normalizeExternalUrl(d.socialLinks.instagram),
            behance: normalizeExternalUrl(d.socialLinks.behance),
            dribbble: normalizeExternalUrl(d.socialLinks.dribbble),
            linkedin: normalizeExternalUrl(d.socialLinks.linkedin),
            youtube: normalizeExternalUrl(d.socialLinks.youtube),
            pinterest: normalizeExternalUrl(d.socialLinks.pinterest),
            facebook: normalizeExternalUrl(d.socialLinks.facebook),
            other: normalizeExternalUrl(d.socialLinks.other),
          }
        : current.socialLinks,
    ),
    JSON.stringify(
      d.navigationItems
        ? d.navigationItems.map((n) => ({
            id: cleanText(n.id, 40),
            label: cleanText(n.label, 40),
            sectionId: cleanText(n.sectionId, 40),
            visible: Boolean(n.visible),
          }))
        : current.navigationItems,
    ),
    (d.maintenanceMode ?? current.maintenanceMode) ? 1 : 0,
    cleanText(d.maintenanceMessage ?? current.maintenanceMessage, 600),
    JSON.stringify(d.appearance ?? current.appearance),
    JSON.stringify(d.seo ?? current.seo),
  );

  res.json({ settings: getSiteSettings() });
});

// --- Admin Account Management ---
app.put('/api/admin/account', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = adminAccountUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid account settings' });
    return;
  }
  const d = parsed.data;
  const row = db.prepare('SELECT * FROM admin_users LIMIT 1').get() as Record<string, unknown> | undefined;
  if (!row) {
    res.status(400).json({ error: 'Account managed via environment configuration.' });
    return;
  }

  let newHash = String(row.password_hash);
  if (d.newPassword) {
    if (!d.currentPassword || !verifyPassword(d.currentPassword, newHash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    newHash = hashPassword(d.newPassword);
  }

  db.prepare(`
    UPDATE admin_users SET email = ?, username = ?, display_name = ?, session_timeout_minutes = ?, password_hash = ?, updated_at = ?
    WHERE id = ?
  `).run(
    cleanText(d.email ?? String(row.email), 160).toLowerCase(),
    cleanText(d.username ?? String(row.username), 40).toLowerCase(),
    cleanText(d.displayName ?? String(row.display_name), 60),
    d.sessionTimeoutMinutes ?? Number(row.session_timeout_minutes ?? 60),
    newHash,
    new Date().toISOString(),
    String(row.id),
  );

  res.json({ account: getAdminAccountInfo() });
});

// ==================== VITE / STATIC SERVING ====================
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Silence unused import warning for UPLOADS_DIR while keeping directory initialized
  void UPLOADS_DIR;

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
