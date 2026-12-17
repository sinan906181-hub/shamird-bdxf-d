import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AdminAccountInfo,
  AdminDashboardStats,
  AppearanceSettings,
  ContactMessage,
  MediaCategory,
  MediaItem,
  MessageReply,
  NavigationItem,
  Project,
  ProjectCategory,
  PublishStatus,
  ResumeEntry,
  SeoSettings,
  ServiceItem,
  SiteSettings,
  SkillItem,
  SocialLinks,
  StatItem,
  TestimonialItem,
} from '../src/types/portfolio.ts';
import { ensureDefaultCvPdf } from './cvGenerator.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const MEDIA_UPLOADS_DIR = path.join(UPLOADS_DIR, 'media');
export const CV_UPLOADS_DIR = path.join(UPLOADS_DIR, 'cv');
const DB_PATH = path.join(DATA_DIR, 'portfolio.db');

fs.mkdirSync(MEDIA_UPLOADS_DIR, { recursive: true });
fs.mkdirSync(CV_UPLOADS_DIR, { recursive: true });

const DEFAULT_CV_PATH = path.join(CV_UPLOADS_DIR, 'Shamir_VK_CV.pdf');
ensureDefaultCvPdf(DEFAULT_CV_PATH);

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    session_timeout_minutes INTEGER NOT NULL DEFAULT 60,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    site_name TEXT NOT NULL,
    tagline TEXT NOT NULL,
    logo_mark TEXT NOT NULL,
    logo_url TEXT NOT NULL,
    favicon_url TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    location TEXT NOT NULL,
    footer_text TEXT NOT NULL,
    cv_url TEXT NOT NULL,
    cv_filename TEXT NOT NULL,
    cv_updated_at TEXT NOT NULL,
    hero_badge TEXT NOT NULL,
    hero_heading TEXT NOT NULL,
    hero_role TEXT NOT NULL,
    hero_description TEXT NOT NULL,
    hero_tags TEXT NOT NULL,
    hero_location TEXT NOT NULL,
    hero_image TEXT NOT NULL,
    hero_stat1_value TEXT NOT NULL,
    hero_stat1_label TEXT NOT NULL,
    hero_stat2_value TEXT NOT NULL,
    hero_stat2_label TEXT NOT NULL,
    hero_primary_cta TEXT NOT NULL,
    hero_secondary_cta TEXT NOT NULL,
    hero_social_cta TEXT NOT NULL,
    about_heading TEXT NOT NULL,
    about_statement TEXT NOT NULL,
    about_body_1 TEXT NOT NULL,
    about_body_2 TEXT NOT NULL,
    about_tools TEXT NOT NULL,
    about_image TEXT NOT NULL,
    about_stats TEXT NOT NULL,
    social_links TEXT NOT NULL,
    navigation_items TEXT NOT NULL DEFAULT '[]',
    maintenance_mode INTEGER NOT NULL DEFAULT 0,
    maintenance_message TEXT NOT NULL DEFAULT '',
    appearance TEXT NOT NULL,
    seo TEXT NOT NULL,
    page_views INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    long_description TEXT NOT NULL,
    client TEXT NOT NULL,
    year TEXT NOT NULL,
    tool TEXT NOT NULL,
    services_used TEXT NOT NULL,
    cover_image TEXT NOT NULL,
    gallery_images TEXT NOT NULL,
    video_url TEXT NOT NULL,
    project_url TEXT NOT NULL,
    credits TEXT NOT NULL,
    featured INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'published',
    publish_at TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    seo_title TEXT NOT NULL,
    seo_description TEXT NOT NULL,
    og_image TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS services (
    id TEXT PRIMARY KEY,
    number TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT NOT NULL,
    learn_more_url TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'published',
    publish_at TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS skills (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    percentage INTEGER NOT NULL,
    icon TEXT NOT NULL,
    category TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'published',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS testimonials (
    id TEXT PRIMARY KEY,
    client_name TEXT NOT NULL,
    role TEXT NOT NULL,
    company TEXT NOT NULL,
    testimonial TEXT NOT NULL,
    avatar_initial TEXT NOT NULL,
    avatar_url TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'published',
    publish_at TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS resume_entries (
    id TEXT PRIMARY KEY,
    entry_type TEXT NOT NULL,
    period_or_year TEXT NOT NULL,
    title TEXT NOT NULL,
    organization TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'published',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    ip_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS message_replies (
    id TEXT PRIMARY KEY,
    message_id TEXT NOT NULL REFERENCES contact_messages(id) ON DELETE CASCADE,
    to_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    delivery_method TEXT NOT NULL,
    sent_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS media_items (
    id TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    original_name TEXT NOT NULL,
    url TEXT NOT NULL,
    category TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    width INTEGER,
    height INTEGER,
    alt_text TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_migrations (
    id TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );
`);

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const DEFAULT_NAVIGATION_ITEMS: NavigationItem[] = [
  { id: 'nav-home', label: 'Home', sectionId: 'home', visible: true },
  { id: 'nav-about', label: 'About', sectionId: 'about', visible: true },
  { id: 'nav-services', label: 'Services', sectionId: 'services', visible: true },
  { id: 'nav-skills', label: 'Skills', sectionId: 'skills', visible: true },
  { id: 'nav-work', label: 'Work', sectionId: 'work', visible: true },
  { id: 'nav-contact', label: 'Contact', sectionId: 'contact', visible: true },
];

const DEFAULT_MAINTENANCE_MESSAGE =
  'The studio archive is currently undergoing curation. Reach out directly by email for brand identity, editorial, or campaign commissions.';

// Ensure newer columns exist on pre-existing SQLite databases
(() => {
  const cols = db.prepare('PRAGMA table_info(site_settings)').all() as Array<{ name: string }>;
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('navigation_items')) {
    db.exec(`ALTER TABLE site_settings ADD COLUMN navigation_items TEXT NOT NULL DEFAULT '[]'`);
    db.prepare('UPDATE site_settings SET navigation_items = ? WHERE id = 1').run(
      JSON.stringify(DEFAULT_NAVIGATION_ITEMS),
    );
  }
  if (!names.has('maintenance_mode')) {
    db.exec(`ALTER TABLE site_settings ADD COLUMN maintenance_mode INTEGER NOT NULL DEFAULT 0`);
  }
  if (!names.has('maintenance_message')) {
    db.exec(`ALTER TABLE site_settings ADD COLUMN maintenance_message TEXT NOT NULL DEFAULT ''`);
    db.prepare('UPDATE site_settings SET maintenance_message = ? WHERE id = 1').run(DEFAULT_MAINTENANCE_MESSAGE);
  }
})();

function seedInitialData(): void {
  const existing = db.prepare('SELECT id FROM site_settings WHERE id = 1').get();
  if (existing) return;

  const now = new Date().toISOString();

  const defaultSocial: SocialLinks = {
    instagram: '',
    behance: '',
    dribbble: '',
    linkedin: 'https://www.linkedin.com/feed/',
    youtube: 'https://www.youtube.com/@Shamir_Talks_177',
    pinterest: 'https://pin.it/5vP4kgdbO',
    facebook: '',
    other: '',
  };

  const defaultAppearance: AppearanceSettings = {
    preset: 'electric-lime',
    mode: 'dark',
    accentColor: '#00F6AC',
    backgroundColor: '#020202',
    textColor: '#FFFFFF',
    buttonStyle: 'rounded',
    borderRadius: 'md',
  };

  const defaultSeo: SeoSettings = {
    title: 'Shamir VK — Graphic Designer & Visual Creator',
    description:
      'Graphic Designer & Visual Creator with 5+ years turning ambitious ideas into unforgettable visual identities — from luxury packaging to scroll-stopping social.',
    keywords:
      'Shamir VK, Graphic Designer, Visual Creator, Brand Identity, Poster Design, Logo Design, Video Editing, Nilambur, Kerala',
    ogTitle: 'Shamir VK — Graphic Designer & Visual Creator',
    ogDescription:
      'Graphic Designer & Visual Creator with 5+ years turning ambitious ideas into unforgettable visual identities — from luxury packaging to scroll-stopping social.',
    ogImage: '/assets/aistudio/profile-Beby89Yq_975facf8.jpg',
  };

  const defaultAboutStats: StatItem[] = [
    { value: '50+', label: 'Projects Completed' },
    { value: '30+', label: 'Happy Clients' },
    { value: '5+', label: 'Years Experience' },
    { value: '100%', label: 'Client Satisfaction' },
  ];

  db.prepare(`
    INSERT INTO site_settings (
      id, site_name, tagline, logo_mark, logo_url, favicon_url, email, phone, location, footer_text,
      cv_url, cv_filename, cv_updated_at,
      hero_badge, hero_heading, hero_role, hero_description, hero_tags, hero_location, hero_image,
      hero_stat1_value, hero_stat1_label, hero_stat2_value, hero_stat2_label,
      hero_primary_cta, hero_secondary_cta, hero_social_cta,
      about_heading, about_statement, about_body_1, about_body_2, about_tools, about_image, about_stats,
      social_links, navigation_items, maintenance_mode, maintenance_message, appearance, seo, page_views
    ) VALUES (
      1, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?
    )
  `).run(
    'Shamir.vk',
    'Graphic Designer & Visual Creator',
    'S',
    '',
    '',
    'shamirkarulai177@gmail.com',
    '9495058375',
    'Nilambur, Malappuram, Kerala',
    'Design with purpose. Create with character. Independent visual studio based in Nilambur, Kerala.',
    '/api/cv/download',
    'Shamir_VK_CV.pdf',
    now,
    'Available for Freelance',
    'Shamir VK',
    'VISUAL IDENTITIES BUILT TO REMEMBER.',
    'Graphic Designer & Visual Creator turning blank canvases into unmistakable brand systems, posters, and kinetic visuals.',
    JSON.stringify(['Poster Design', 'Logo Identity', 'Content Video', 'Motion Graphics', 'Print & Layout']),
    'Based in Kerala · Nilambur, IN',
    '/assets/aistudio/profile-Beby89Yq_975facf8.jpg',
    '5+',
    'Years exp.',
    '50+',
    'Projects',
    'View Selected Work',
    'Download Resume',
    'Follow',
    'WHAT I CREATE.',
    'I TURN IDEAS INTO VISUAL SYSTEMS PEOPLE REMEMBER.',
    "I'm a multidisciplinary graphic designer obsessed with the intersection of art and technology. For half a decade I've partnered with startups, luxury houses and cultural institutions to build identities that feel inevitable — strategic at the core, magnetic on the surface.",
    'My process is collaborative, research-driven and unapologetically detail-obsessed. Every kerning pair, every gradient stop, every grid is intentional.',
    JSON.stringify(['Adobe Illustrator', 'Photoshop', 'After Effects', 'InDesign', 'Premiere Pro', 'Art Direction', 'Typography']),
    '/assets/aistudio/shamir-portrait_769d4b39.png',
    JSON.stringify(defaultAboutStats),
    JSON.stringify(defaultSocial),
    JSON.stringify(DEFAULT_NAVIGATION_ITEMS),
    0,
    DEFAULT_MAINTENANCE_MESSAGE,
    JSON.stringify(defaultAppearance),
    JSON.stringify(defaultSeo),
    0,
  );

  const insertProject = db.prepare(`
    INSERT INTO projects (
      id, slug, title, category, description, long_description, client, year, tool,
      services_used, cover_image, gallery_images, video_url, project_url, credits,
      featured, status, publish_at, sort_order, seo_title, seo_description, og_image,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedProjects: Array<Omit<Project, 'createdAt' | 'updatedAt'>> = [
    {
      id: 'proj-poster-design',
      slug: 'poster-design',
      title: 'Poster design',
      category: 'Poster',
      description: 'Congratulations, programes, greeting and social media designs.',
      longDescription:
        'Bespoke poster designs created for congratulations, programmes, ceremonial greetings, and social media announcements. Crafted in Adobe Photoshop with structured layout hierarchy and clear Malayalam and English typography.',
      client: 'Cultural & Institutional Commissions',
      year: '2025',
      tool: 'ADOBE PHOTOSHOP',
      servicesUsed: ['Poster design', 'Art Direction', 'Typography', 'Social Media Design'],
      coverImage: '/assets/aistudio/Screenshot_2026-12-15_194327_e9a915d0.png',
      galleryImages: ['/assets/aistudio/Screenshot_2026-12-15_194327_e9a915d0.png'],
      videoUrl: '',
      projectUrl: '',
      credits: 'Design by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 0,
      seoTitle: 'Poster design — Shamir VK',
      seoDescription: 'Congratulations, programes, greeting and social media designs crafted in Adobe Photoshop.',
      ogImage: '/assets/aistudio/Screenshot_2026-12-15_194327_e9a915d0.png',
    },
    {
      id: 'proj-logo',
      slug: 'logo',
      title: 'Logo',
      category: 'Logo',
      description:
        'A minimalist geometric logo identity crafted with bold shapes, clean lines, and a modern visual language.',
      longDescription:
        'A minimalist geometric logo identity crafted with bold shapes, clean lines, and a modern visual language. Engineered in Adobe Illustrator for sharp scalability across digital and print applications.',
      client: 'ADAB — Associated Division for Active Brothers',
      year: '2025',
      tool: 'ADOBE ILLUSTRATOR',
      servicesUsed: ['Logo Design', 'Brand Identity', 'Vector Illustration'],
      coverImage: '/assets/aistudio/Screenshot_2026-12-15_194336_d9325038.png',
      galleryImages: ['/assets/aistudio/Screenshot_2026-12-15_194336_d9325038.png'],
      videoUrl: '',
      projectUrl: '',
      credits: 'Logo Identity by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 1,
      seoTitle: 'Logo — Shamir VK',
      seoDescription: 'A minimalist geometric logo identity crafted with bold shapes, clean lines, and a modern visual language.',
      ogImage: '/assets/aistudio/Screenshot_2026-12-15_194336_d9325038.png',
    },
    {
      id: 'proj-content-video',
      slug: 'content-video',
      title: 'Content Video',
      category: 'Video',
      description: 'Visuals, text, music, and editing designed to attract viewers on social media platforms.',
      longDescription:
        'Visuals, text, music, and editing designed to attract viewers on social media platforms. Edited in CapCut with kinetic bilingual captions, crisp pacing, and synchronized audio.',
      client: 'ADAB Students Union',
      year: '2025',
      tool: 'CAPCUT',
      servicesUsed: ['Content Video', 'Reels Editing', 'Subtitles & Typography'],
      coverImage: '/assets/aistudio/321ed6a328506436770c47bedf5f33cf_720w_e744dbaf.mp4',
      galleryImages: [],
      videoUrl: '/assets/aistudio/321ed6a328506436770c47bedf5f33cf_720w_e744dbaf.mp4',
      projectUrl: '',
      credits: 'Video Editing by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 2,
      seoTitle: 'Content Video — Shamir VK',
      seoDescription: 'Visuals, text, music, and editing designed to attract viewers on social media platforms.',
      ogImage: '',
    },
    {
      id: 'proj-animation-video',
      slug: 'animation-video',
      title: 'Animation video',
      category: 'Motion',
      description: 'Moving images, characters, and visual effects bring stories and ideas to life.',
      longDescription:
        'Moving images, characters, and visual effects bring stories and ideas to life. Animated in Adobe After Effects with 3D spatial depth, metallic light sweeps, and crisp typographic reveals.',
      client: 'ADAB Brand Reveal',
      year: '2025',
      tool: 'ADOBE AFTER EFFECT',
      servicesUsed: ['Animation video', 'Motion Graphics', 'Logo Animation'],
      coverImage: '/assets/aistudio/915ed8d36d3809d160b1bfef232bfd90_720w_ff336721.mp4',
      galleryImages: [],
      videoUrl: '/assets/aistudio/915ed8d36d3809d160b1bfef232bfd90_720w_ff336721.mp4',
      projectUrl: '',
      credits: 'Motion Animation by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 3,
      seoTitle: 'Animation video — Shamir VK',
      seoDescription: 'Moving images, characters, and visual effects bring stories and ideas to life.',
      ogImage: '',
    },
    {
      id: 'proj-memento-design',
      slug: 'memento-design',
      title: 'Memento Design',
      category: 'Print',
      description: 'A creative design made to preserve memories of special moments and events.',
      longDescription:
        'A creative design made to preserve memories of special moments and events. Custom commemorative plaque and print memento crafted for the Academic & Staff Council.',
      client: "Academic & Staff Council — Islamic Da'wa Academy",
      year: '2025',
      tool: 'PRINT DESIGN',
      servicesUsed: ['Memento Design', 'Print Layout', 'Award Plaque Design'],
      coverImage: '/assets/aistudio/Screenshot_2026-12-15_194400_2ba4f183.png',
      galleryImages: ['/assets/aistudio/Screenshot_2026-12-15_194400_2ba4f183.png'],
      videoUrl: '',
      projectUrl: '',
      credits: 'Memento Design by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 4,
      seoTitle: 'Memento Design — Shamir VK',
      seoDescription: 'A creative design made to preserve memories of special moments and events.',
      ogImage: '/assets/aistudio/Screenshot_2026-12-15_194400_2ba4f183.png',
    },
    {
      id: 'proj-mockup-design',
      slug: 'mockup-design',
      title: 'Mockup Design',
      category: 'Branding',
      description:
        'A realistic presentation of a design on products like T-shirts, posters, packaging, or devices.',
      longDescription:
        'A realistic presentation of a design on products like T-shirts, posters, packaging, or devices. Produced to showcase poster and campaign artwork in lifelike physical paper environments.',
      client: 'Studio Mockup Showcase',
      year: '2025',
      tool: 'CHAT GPT',
      servicesUsed: ['Mockup Design', 'Product Presentation', 'Print Visualization'],
      coverImage: '/assets/aistudio/Screenshot_2026-12-15_194414_4020585d.png',
      galleryImages: ['/assets/aistudio/Screenshot_2026-12-15_194414_4020585d.png'],
      videoUrl: '',
      projectUrl: '',
      credits: 'Mockup Presentation by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 5,
      seoTitle: 'Mockup Design — Shamir VK',
      seoDescription: 'A realistic presentation of a design on products like T-shirts, posters, packaging, or devices.',
      ogImage: '/assets/aistudio/Screenshot_2026-12-15_194414_4020585d.png',
    },
  ];

  for (const p of seedProjects) {
    insertProject.run(
      p.id,
      p.slug,
      p.title,
      p.category,
      p.description,
      p.longDescription,
      p.client,
      p.year,
      p.tool,
      JSON.stringify(p.servicesUsed),
      p.coverImage,
      JSON.stringify(p.galleryImages),
      p.videoUrl,
      p.projectUrl,
      p.credits,
      p.featured ? 1 : 0,
      p.status,
      p.publishAt,
      p.sortOrder,
      p.seoTitle,
      p.seoDescription,
      p.ogImage,
      now,
      now,
    );
  }

  const insertService = db.prepare(`
    INSERT INTO services (id, number, title, description, icon, learn_more_url, status, publish_at, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seedServices: ServiceItem[] = [
    {
      id: 'srv-01',
      number: '01',
      title: 'Poster Design',
      description: 'Bold visual communication built to stop the scroll.',
      icon: 'Frame',
      learnMoreUrl: '#contact',
      status: 'published',
      publishAt: null,
      sortOrder: 0,
    },
    {
      id: 'srv-02',
      number: '02',
      title: 'Logo Design',
      description: 'Distinct identities built from simple, memorable forms.',
      icon: 'Shapes',
      learnMoreUrl: '#contact',
      status: 'published',
      publishAt: null,
      sortOrder: 1,
    },
    {
      id: 'srv-03',
      number: '03',
      title: 'Video Editing',
      description: 'Visual rhythm, movement, and storytelling designed for attention.',
      icon: 'Film',
      learnMoreUrl: '#contact',
      status: 'published',
      publishAt: null,
      sortOrder: 2,
    },
    {
      id: 'srv-04',
      number: '04',
      title: 'Typography',
      description: 'Letterforms and type systems engineered with editorial precision.',
      icon: 'Type',
      learnMoreUrl: '#contact',
      status: 'published',
      publishAt: null,
      sortOrder: 3,
    },
    {
      id: 'srv-05',
      number: '05',
      title: 'Animations',
      description: 'Kinetic visuals and motion design that bring ideas to life.',
      icon: 'Play',
      learnMoreUrl: '#contact',
      status: 'published',
      publishAt: null,
      sortOrder: 4,
    },
    {
      id: 'srv-06',
      number: '06',
      title: 'Book Layout',
      description: 'Refined editorial layouts built with structural clarity.',
      icon: 'BookOpen',
      learnMoreUrl: '#contact',
      status: 'published',
      publishAt: null,
      sortOrder: 5,
    },
  ];
  for (const s of seedServices) {
    insertService.run(s.id, s.number, s.title, s.description, s.icon, s.learnMoreUrl, s.status, s.publishAt, s.sortOrder);
  }

  const insertSkill = db.prepare(`
    INSERT INTO skills (id, name, percentage, icon, category, status, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const seedSkills: SkillItem[] = [
    { id: 'sk-1', name: 'Adobe Photoshop', percentage: 95, icon: 'Layers', category: 'Design & Imaging', status: 'published', sortOrder: 0 },
    { id: 'sk-2', name: 'Adobe Illustrator', percentage: 98, icon: 'PenTool', category: 'Vector & Brand', status: 'published', sortOrder: 1 },
    { id: 'sk-3', name: 'Adobe InDesign', percentage: 90, icon: 'BookOpen', category: 'Editorial & Print', status: 'published', sortOrder: 2 },
    { id: 'sk-4', name: 'Adobe Premiere Pro', percentage: 92, icon: 'Film', category: 'Video & Post', status: 'published', sortOrder: 3 },
    { id: 'sk-5', name: 'Adobe After Effects', percentage: 88, icon: 'Clapperboard', category: 'Motion Graphics', status: 'published', sortOrder: 4 },
    { id: 'sk-6', name: 'Adobe Lightroom', percentage: 90, icon: 'Sliders', category: 'Color & Photo', status: 'published', sortOrder: 5 },
  ];
  for (const sk of seedSkills) {
    insertSkill.run(sk.id, sk.name, sk.percentage, sk.icon, sk.category, sk.status, sk.sortOrder);
  }

  const insertTestimonial = db.prepare(`
    INSERT INTO testimonials (id, client_name, role, company, testimonial, avatar_initial, avatar_url, status, publish_at, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seedTestimonials: TestimonialItem[] = [
    {
      id: 'test-1',
      clientName: 'Mira Tanaka',
      role: 'Founder',
      company: 'Lumière',
      testimonial: 'Aria turned a vague idea into a brand that people actually obsess over. Pure magic.',
      avatarInitial: 'MT',
      avatarUrl: '',
      status: 'published',
      publishAt: null,
      sortOrder: 0,
    },
    {
      id: 'test-2',
      clientName: 'Daniel Okafor',
      role: 'CMO',
      company: 'Pulse',
      testimonial: 'Our launch campaign hit 4× engagement. The visual system did most of the heavy lifting.',
      avatarInitial: 'DO',
      avatarUrl: '',
      status: 'published',
      publishAt: null,
      sortOrder: 1,
    },
    {
      id: 'test-3',
      clientName: 'Sofía Ramírez',
      role: 'CEO',
      company: 'Onyx',
      testimonial: 'Every detail is intentional. Packaging that customers literally photograph and post.',
      avatarInitial: 'SR',
      avatarUrl: '',
      status: 'published',
      publishAt: null,
      sortOrder: 2,
    },
  ];
  for (const t of seedTestimonials) {
    insertTestimonial.run(
      t.id,
      t.clientName,
      t.role,
      t.company,
      t.testimonial,
      t.avatarInitial,
      t.avatarUrl,
      t.status,
      t.publishAt,
      t.sortOrder,
    );
  }

  const insertResume = db.prepare(`
    INSERT INTO resume_entries (id, entry_type, period_or_year, title, organization, description, status, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seedResume: ResumeEntry[] = [
    {
      id: 'res-t1',
      entryType: 'timeline',
      periodOrYear: '2023 — Now',
      title: 'Senior Brand Designer',
      organization: 'Independent · Kerala',
      description: 'Leading comprehensive brand identity, packaging, editorial print, and visual campaign commissions globally.',
      status: 'published',
      sortOrder: 0,
    },
    {
      id: 'res-t2',
      entryType: 'timeline',
      periodOrYear: '2021 — 2023',
      title: 'Lead Designer',
      organization: 'Studio Northern, Berlin',
      description: 'Directed visual identity systems, typography guidelines, and launch campaigns for European cultural and tech brands.',
      status: 'published',
      sortOrder: 1,
    },
    {
      id: 'res-t3',
      entryType: 'timeline',
      periodOrYear: '2019 — 2021',
      title: 'MA Visual Communication',
      organization: 'Royal College of Art',
      description: 'Postgraduate research focused on typographic architecture, editorial systems, and contemporary visual identity.',
      status: 'published',
      sortOrder: 2,
    },
    {
      id: 'res-a1',
      entryType: 'achievement',
      periodOrYear: '2022',
      title: 'Awwwards Site of the Day',
      organization: 'Pulse Brand Launch',
      description: 'Recognized for art direction, kinetic typography, and cohesive campaign identity.',
      status: 'published',
      sortOrder: 0,
    },
    {
      id: 'res-a2',
      entryType: 'achievement',
      periodOrYear: '2024',
      title: 'Brand New — Notable',
      organization: 'Onyx Identity Refresh',
      description: 'Featured for tactile luxury packaging architecture and custom wordmark precision.',
      status: 'published',
      sortOrder: 1,
    },
  ];
  for (const r of seedResume) {
    insertResume.run(r.id, r.entryType, r.periodOrYear, r.title, r.organization, r.description, r.status, r.sortOrder);
  }

  const insertMedia = db.prepare(`
    INSERT INTO media_items (id, filename, original_name, url, category, mime_type, size_bytes, width, height, alt_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seedMedia: Array<Omit<MediaItem, 'createdAt'>> = [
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
    },
  ];
  for (const m of seedMedia) {
    insertMedia.run(m.id, m.filename, m.originalName, m.url, m.category, m.mimeType, m.sizeBytes, m.width, m.height, m.altText, now);
  }
}

seedInitialData();

// One-time migration: replace initial placeholder works with only the user's 6 real works
(() => {
  const migrationId = 'seed-works-v2-user-assets';
  const done = db.prepare('SELECT id FROM app_migrations WHERE id = ?').get(migrationId);
  if (done) return;

  const now = new Date().toISOString();
  db.prepare('DELETE FROM projects').run();

  const insertProject = db.prepare(`
    INSERT INTO projects (
      id, slug, title, category, description, long_description, client, year, tool,
      services_used, cover_image, gallery_images, video_url, project_url, credits,
      featured, status, publish_at, sort_order, seo_title, seo_description, og_image,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const userWorks: Array<Omit<Project, 'createdAt' | 'updatedAt'>> = [
    {
      id: 'proj-poster-design',
      slug: 'poster-design',
      title: 'Poster design',
      category: 'Poster',
      description: 'Congratulations, programes, greeting and social media designs.',
      longDescription:
        'Bespoke poster designs created for congratulations, programmes, ceremonial greetings, and social media announcements. Crafted in Adobe Photoshop with structured layout hierarchy and clear Malayalam and English typography.',
      client: 'Cultural & Institutional Commissions',
      year: '2025',
      tool: 'ADOBE PHOTOSHOP',
      servicesUsed: ['Poster design', 'Art Direction', 'Typography', 'Social Media Design'],
      coverImage: '/assets/aistudio/Screenshot_2026-12-15_194327_e9a915d0.png',
      galleryImages: ['/assets/aistudio/Screenshot_2026-12-15_194327_e9a915d0.png'],
      videoUrl: '',
      projectUrl: '',
      credits: 'Design by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 0,
      seoTitle: 'Poster design — Shamir VK',
      seoDescription: 'Congratulations, programes, greeting and social media designs crafted in Adobe Photoshop.',
      ogImage: '/assets/aistudio/Screenshot_2026-12-15_194327_e9a915d0.png',
    },
    {
      id: 'proj-logo',
      slug: 'logo',
      title: 'Logo',
      category: 'Logo',
      description:
        'A minimalist geometric logo identity crafted with bold shapes, clean lines, and a modern visual language.',
      longDescription:
        'A minimalist geometric logo identity crafted with bold shapes, clean lines, and a modern visual language. Engineered in Adobe Illustrator for sharp scalability across digital and print applications.',
      client: 'ADAB — Associated Division for Active Brothers',
      year: '2025',
      tool: 'ADOBE ILLUSTRATOR',
      servicesUsed: ['Logo Design', 'Brand Identity', 'Vector Illustration'],
      coverImage: '/assets/aistudio/Screenshot_2026-12-15_194336_d9325038.png',
      galleryImages: ['/assets/aistudio/Screenshot_2026-12-15_194336_d9325038.png'],
      videoUrl: '',
      projectUrl: '',
      credits: 'Logo Identity by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 1,
      seoTitle: 'Logo — Shamir VK',
      seoDescription: 'A minimalist geometric logo identity crafted with bold shapes, clean lines, and a modern visual language.',
      ogImage: '/assets/aistudio/Screenshot_2026-12-15_194336_d9325038.png',
    },
    {
      id: 'proj-content-video',
      slug: 'content-video',
      title: 'Content Video',
      category: 'Video',
      description: 'Visuals, text, music, and editing designed to attract viewers on social media platforms.',
      longDescription:
        'Visuals, text, music, and editing designed to attract viewers on social media platforms. Edited in CapCut with kinetic bilingual captions, crisp pacing, and synchronized audio.',
      client: 'ADAB Students Union',
      year: '2025',
      tool: 'CAPCUT',
      servicesUsed: ['Content Video', 'Reels Editing', 'Subtitles & Typography'],
      coverImage: '/assets/aistudio/321ed6a328506436770c47bedf5f33cf_720w_e744dbaf.mp4',
      galleryImages: [],
      videoUrl: '/assets/aistudio/321ed6a328506436770c47bedf5f33cf_720w_e744dbaf.mp4',
      projectUrl: '',
      credits: 'Video Editing by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 2,
      seoTitle: 'Content Video — Shamir VK',
      seoDescription: 'Visuals, text, music, and editing designed to attract viewers on social media platforms.',
      ogImage: '',
    },
    {
      id: 'proj-animation-video',
      slug: 'animation-video',
      title: 'Animation video',
      category: 'Motion',
      description: 'Moving images, characters, and visual effects bring stories and ideas to life.',
      longDescription:
        'Moving images, characters, and visual effects bring stories and ideas to life. Animated in Adobe After Effects with 3D spatial depth, metallic light sweeps, and crisp typographic reveals.',
      client: 'ADAB Brand Reveal',
      year: '2025',
      tool: 'ADOBE AFTER EFFECT',
      servicesUsed: ['Animation video', 'Motion Graphics', 'Logo Animation'],
      coverImage: '/assets/aistudio/915ed8d36d3809d160b1bfef232bfd90_720w_ff336721.mp4',
      galleryImages: [],
      videoUrl: '/assets/aistudio/915ed8d36d3809d160b1bfef232bfd90_720w_ff336721.mp4',
      projectUrl: '',
      credits: 'Motion Animation by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 3,
      seoTitle: 'Animation video — Shamir VK',
      seoDescription: 'Moving images, characters, and visual effects bring stories and ideas to life.',
      ogImage: '',
    },
    {
      id: 'proj-memento-design',
      slug: 'memento-design',
      title: 'Memento Design',
      category: 'Print',
      description: 'A creative design made to preserve memories of special moments and events.',
      longDescription:
        'A creative design made to preserve memories of special moments and events. Custom commemorative plaque and print memento crafted for the Academic & Staff Council.',
      client: "Academic & Staff Council — Islamic Da'wa Academy",
      year: '2025',
      tool: 'PRINT DESIGN',
      servicesUsed: ['Memento Design', 'Print Layout', 'Award Plaque Design'],
      coverImage: '/assets/aistudio/Screenshot_2026-12-15_194400_2ba4f183.png',
      galleryImages: ['/assets/aistudio/Screenshot_2026-12-15_194400_2ba4f183.png'],
      videoUrl: '',
      projectUrl: '',
      credits: 'Memento Design by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 4,
      seoTitle: 'Memento Design — Shamir VK',
      seoDescription: 'A creative design made to preserve memories of special moments and events.',
      ogImage: '/assets/aistudio/Screenshot_2026-12-15_194400_2ba4f183.png',
    },
    {
      id: 'proj-mockup-design',
      slug: 'mockup-design',
      title: 'Mockup Design',
      category: 'Branding',
      description:
        'A realistic presentation of a design on products like T-shirts, posters, packaging, or devices.',
      longDescription:
        'A realistic presentation of a design on products like T-shirts, posters, packaging, or devices. Produced to showcase poster and campaign artwork in lifelike physical paper environments.',
      client: 'Studio Mockup Showcase',
      year: '2025',
      tool: 'CHAT GPT',
      servicesUsed: ['Mockup Design', 'Product Presentation', 'Print Visualization'],
      coverImage: '/assets/aistudio/Screenshot_2026-12-15_194414_4020585d.png',
      galleryImages: ['/assets/aistudio/Screenshot_2026-12-15_194414_4020585d.png'],
      videoUrl: '',
      projectUrl: '',
      credits: 'Mockup Presentation by Shamir VK',
      featured: true,
      status: 'published',
      publishAt: null,
      sortOrder: 5,
      seoTitle: 'Mockup Design — Shamir VK',
      seoDescription: 'A realistic presentation of a design on products like T-shirts, posters, packaging, or devices.',
      ogImage: '/assets/aistudio/Screenshot_2026-12-15_194414_4020585d.png',
    },
  ];

  for (const p of userWorks) {
    insertProject.run(
      p.id,
      p.slug,
      p.title,
      p.category,
      p.description,
      p.longDescription,
      p.client,
      p.year,
      p.tool,
      JSON.stringify(p.servicesUsed),
      p.coverImage,
      JSON.stringify(p.galleryImages),
      p.videoUrl,
      p.projectUrl,
      p.credits,
      p.featured ? 1 : 0,
      p.status,
      p.publishAt,
      p.sortOrder,
      p.seoTitle,
      p.seoDescription,
      p.ogImage,
      now,
      now,
    );
  }

  db.prepare('DELETE FROM media_items WHERE id IN (?, ?, ?, ?, ?, ?)').run(
    'med-poster',
    'med-logo',
    'med-video',
    'med-motion',
    'med-memento',
    'med-mockup',
  );
  const insertMedia = db.prepare(`
    INSERT OR IGNORE INTO media_items (id, filename, original_name, url, category, mime_type, size_bytes, width, height, alt_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const mediaRows = [
    ['med-poster', 'Screenshot_2026-12-15_194327_e9a915d0.png', 'poster-design-photoshop.png', '/assets/aistudio/Screenshot_2026-12-15_194327_e9a915d0.png', 'Projects', 'image/png', 310000, 1080, 1350, 'Poster design — Adobe Photoshop', now],
    ['med-logo', 'Screenshot_2026-12-15_194336_d9325038.png', 'logo-adab-illustrator.png', '/assets/aistudio/Screenshot_2026-12-15_194336_d9325038.png', 'Projects', 'image/png', 220000, 1080, 1080, 'Logo — Adobe Illustrator', now],
    ['med-video', '321ed6a328506436770c47bedf5f33cf_720w_e744dbaf.mp4', 'content-video-capcut.mp4', '/assets/aistudio/321ed6a328506436770c47bedf5f33cf_720w_e744dbaf.mp4', 'Projects', 'video/mp4', 4200000, 720, 1280, 'Content Video — CapCut', now],
    ['med-motion', '915ed8d36d3809d160b1bfef232bfd90_720w_ff336721.mp4', 'animation-video-after-effects.mp4', '/assets/aistudio/915ed8d36d3809d160b1bfef232bfd90_720w_ff336721.mp4', 'Projects', 'video/mp4', 2400000, 720, 1280, 'Animation video — Adobe After Effects', now],
    ['med-memento', 'Screenshot_2026-12-15_194400_2ba4f183.png', 'memento-design-print.png', '/assets/aistudio/Screenshot_2026-12-15_194400_2ba4f183.png', 'Projects', 'image/png', 340000, 1080, 1350, 'Memento Design — Print Design', now],
    ['med-mockup', 'Screenshot_2026-12-15_194414_4020585d.png', 'mockup-design-chatgpt.png', '/assets/aistudio/Screenshot_2026-12-15_194414_4020585d.png', 'Projects', 'image/png', 280000, 1080, 1080, 'Mockup Design — ChatGPT', now],
  ];
  for (const r of mediaRows) {
    insertMedia.run(...r);
  }

  db.prepare('INSERT INTO app_migrations (id, applied_at) VALUES (?, ?)').run(migrationId, now);
})();

// One-time migration: apply Shamir's real portrait & dark luxury electric-lime palette
(() => {
  const migrationId = 'theme-electric-lime-profile-v3';
  const applied = db.prepare('SELECT id FROM app_migrations WHERE id = ?').get(migrationId);
  if (applied) return;

  const now = new Date().toISOString();
  const profileUrl = '/assets/aistudio/profile-Beby89Yq_975facf8.jpg';

  const row = db
    .prepare('SELECT hero_image, about_image, appearance, seo FROM site_settings WHERE id = 1')
    .get() as
    | { hero_image?: string; about_image?: string; appearance?: string; seo?: string }
    | undefined;

  if (row) {
    const nextAppearance: AppearanceSettings = {
      preset: 'electric-lime',
      mode: 'dark',
      accentColor: '#00F6AC',
      backgroundColor: '#020202',
      textColor: '#FFFFFF',
      buttonStyle: 'rounded',
      borderRadius: 'md',
    };

    const currentSeo = safeJsonParse<SeoSettings>(row.seo || '{}', {
      title: 'Shamir VK — Graphic Designer & Visual Creator',
      description:
        'Graphic Designer & Visual Creator with 5+ years turning ambitious ideas into unforgettable visual identities — from luxury packaging to scroll-stopping social.',
      keywords:
        'Shamir VK, Graphic Designer, Visual Creator, Brand Identity, Poster Design, Logo Design, Video Editing, Nilambur, Kerala',
      ogTitle: 'Shamir VK — Graphic Designer & Visual Creator',
      ogDescription:
        'Graphic Designer & Visual Creator with 5+ years turning ambitious ideas into unforgettable visual identities — from luxury packaging to scroll-stopping social.',
      ogImage: profileUrl,
    });
    const nextSeo: SeoSettings = {
      ...currentSeo,
      ogImage:
        !currentSeo.ogImage || currentSeo.ogImage.includes('shamir_hero_portrait')
          ? profileUrl
          : currentSeo.ogImage,
    };

    db.prepare(`
      UPDATE site_settings
      SET hero_image = ?,
          about_image = ?,
          appearance = ?,
          seo = ?
      WHERE id = 1
    `).run(profileUrl, profileUrl, JSON.stringify(nextAppearance), JSON.stringify(nextSeo));
  }

  db.prepare(`
    UPDATE media_items
    SET filename = ?, url = ?, alt_text = ?
    WHERE id = 'med-hero'
  `).run('profile-Beby89Yq_975facf8.jpg', profileUrl, 'Shamir VK studio portrait');

  db.prepare('INSERT INTO app_migrations (id, applied_at) VALUES (?, ?)').run(migrationId, now);
})();

// Upgrade placeholder seed social links if the DB still holds initial untouched defaults
(() => {
  const row = db.prepare('SELECT social_links FROM site_settings WHERE id = 1').get() as
    | { social_links?: string }
    | undefined;
  if (!row?.social_links) return;
  const parsed = safeJsonParse<Partial<SocialLinks>>(row.social_links, {});
  const isUntouchedPlaceholder =
    parsed.instagram === 'https://instagram.com' &&
    parsed.behance === 'https://behance.net' &&
    parsed.dribbble === 'https://dribbble.com' &&
    parsed.linkedin === 'https://linkedin.com' &&
    !parsed.youtube &&
    !parsed.pinterest;

  if (isUntouchedPlaceholder) {
    const updated: SocialLinks = {
      instagram: '',
      behance: '',
      dribbble: '',
      linkedin: 'https://www.linkedin.com/feed/',
      youtube: 'https://www.youtube.com/@Shamir_Talks_177',
      pinterest: 'https://pin.it/5vP4kgdbO',
      facebook: '',
      other: '',
    };
    db.prepare('UPDATE site_settings SET social_links = ? WHERE id = 1').run(JSON.stringify(updated));
  }
})();

// Upgrade untouched initial template copy into confident art-directed studio writing
(() => {
  const row = db
    .prepare('SELECT hero_heading, about_body_1, navigation_items, maintenance_message FROM site_settings WHERE id = 1')
    .get() as
    | {
        hero_heading?: string;
        about_body_1?: string;
        navigation_items?: string;
        maintenance_message?: string;
      }
    | undefined;
  if (!row) return;

  if (row.hero_heading === "Hey, I'm Shamir VK") {
    db.prepare(`
      UPDATE site_settings SET
        hero_badge = ?,
        hero_heading = ?,
        hero_role = ?,
        hero_description = ?,
        hero_location = ?,
        hero_primary_cta = ?,
        about_heading = ?,
        about_body_1 = ?,
        about_body_2 = ?,
        footer_text = ?
      WHERE id = 1
    `).run(
      'Available for Freelance',
      'Shamir VK',
      'Visual Identities Built to Remember.',
      'Graphic Designer & Visual Creator turning blank canvases into unmistakable brand systems, editorial posters, and kinetic visuals.',
      'Based in Nilambur, Kerala',
      'View Selected Work',
      'About Me',
      'Ideas are cheap. Execution is everything. Over five years of studio practice, I turn blank canvases into complete visual systems — strategic at the core, magnetic on the surface.',
      'Every kerning pair, frame rate, and grid line serves a single standard: visuals that don’t just look good, they stay with you.',
      'Design with purpose. Create with character. Independent visual studio based in Nilambur, Kerala.',
    );
  }

  const navParsed = safeJsonParse<NavigationItem[]>(row.navigation_items || '[]', []);
  if (!Array.isArray(navParsed) || navParsed.length === 0) {
    db.prepare('UPDATE site_settings SET navigation_items = ? WHERE id = 1').run(
      JSON.stringify(DEFAULT_NAVIGATION_ITEMS),
    );
  }
  if (!row.maintenance_message) {
    db.prepare('UPDATE site_settings SET maintenance_message = ? WHERE id = 1').run(DEFAULT_MAINTENANCE_MESSAGE);
  }
})();

// One-time migration: upgrade editorial copy & concise service writing
(() => {
  const migrationId = 'typography-editorial-upgrade-v4';
  const applied = db.prepare('SELECT id FROM app_migrations WHERE id = ?').get(migrationId);
  if (applied) return;

  const now = new Date().toISOString();
  const row = db
    .prepare('SELECT hero_role, about_heading, about_statement, about_body_1, about_body_2 FROM site_settings WHERE id = 1')
    .get() as
    | { hero_role?: string; about_heading?: string; about_statement?: string; about_body_1?: string; about_body_2?: string }
    | undefined;

  if (row) {
    const isUntouchedAbout =
      !row.about_statement ||
      row.about_statement === 'Designing the future of brands, one pixel at a time.';

    db.prepare(`
      UPDATE site_settings SET
        hero_role = ?,
        hero_description = ?,
        hero_location = ?,
        about_heading = ?,
        about_statement = ?,
        about_body_1 = ?,
        about_body_2 = ?
      WHERE id = 1
    `).run(
      'VISUAL IDENTITIES BUILT TO REMEMBER.',
      'Graphic Designer & Visual Creator turning blank canvases into unmistakable brand systems, posters, and kinetic visuals.',
      'Based in Kerala · Nilambur, IN',
      row.about_heading === 'About Me' || !row.about_heading ? 'WHAT I CREATE.' : row.about_heading,
      isUntouchedAbout ? 'I TURN IDEAS INTO VISUAL SYSTEMS PEOPLE REMEMBER.' : row.about_statement || '',
      isUntouchedAbout
        ? 'Every detail has a purpose. From blank canvas to complete visual identity — strategic at the core, unmistakable on the surface.'
        : row.about_body_1 || '',
      isUntouchedAbout
        ? 'Five years of disciplined craft across poster architecture, brand marks, print, and motion.'
        : row.about_body_2 || '',
    );
  }

  const serviceUpgrades: Array<[string, string, string]> = [
    ['srv-01', 'Bold visual communication built to stop the scroll.', 'Bold, attention-grabbing posters crafted for impact and storytelling.'],
    ['srv-02', 'Distinct identities built from simple, memorable forms.', 'Distinctive marks engineered for longevity, scale and meaning.'],
    ['srv-03', 'Visual rhythm, movement, and storytelling designed for attention.', 'Cinematic edits with seamless cuts, color, and sound design.'],
    ['srv-04', 'Letterforms and type systems engineered with editorial precision.', 'Custom letterforms and type systems with editorial precision.'],
    ['srv-05', 'Kinetic visuals and motion design that bring ideas to life.', 'Motion graphics and micro-animations that bring brands to life.'],
    ['srv-06', 'Refined editorial layouts built with structural clarity.', 'Refined editorial layouts for books, magazines, and zines.'],
  ];

  for (const [id, nextDesc, oldDesc] of serviceUpgrades) {
    db.prepare('UPDATE services SET description = ? WHERE id = ? AND description = ?').run(nextDesc, id, oldDesc);
  }

  db.prepare('INSERT INTO app_migrations (id, applied_at) VALUES (?, ?)').run(migrationId, now);
})();

// One-time migration: update electric lime signature color to #9CFF2E
(() => {
  const migrationId = 'single-lime-9cff2e-v5';
  const applied = db.prepare('SELECT id FROM app_migrations WHERE id = ?').get(migrationId);
  if (applied) return;

  const now = new Date().toISOString();
  const row = db.prepare('SELECT appearance FROM site_settings WHERE id = 1').get() as
    | { appearance?: string }
    | undefined;

  if (row) {
    const current = safeJsonParse<AppearanceSettings>(row.appearance || '{}', {
      preset: 'electric-lime',
      mode: 'dark',
      accentColor: '#9CFF2E',
      backgroundColor: '#080808',
      textColor: '#F5F5F0',
      buttonStyle: 'rounded',
      borderRadius: 'md',
    });

    if (current.preset === 'electric-lime' || current.accentColor?.toUpperCase() === '#C6FF00') {
      const next: AppearanceSettings = {
        ...current,
        accentColor: '#9CFF2E',
      };
      db.prepare('UPDATE site_settings SET appearance = ? WHERE id = 1').run(JSON.stringify(next));
    }
  }

  db.prepare('INSERT INTO app_migrations (id, applied_at) VALUES (?, ?)').run(migrationId, now);
})();

// One-time migration: update About section portrait to user-provided photo
(() => {
  const migrationId = 'about-portrait-v6';
  const applied = db.prepare('SELECT id FROM app_migrations WHERE id = ?').get(migrationId);
  if (applied) return;

  const now = new Date().toISOString();
  db.prepare('UPDATE site_settings SET about_image = ? WHERE id = 1').run(
    '/assets/aistudio/shamir-portrait_769d4b39.png',
  );
  db.prepare('INSERT INTO app_migrations (id, applied_at) VALUES (?, ?)').run(migrationId, now);
})();

// One-time migration: switch palette to #020202 / #FFFFFF / #00F6AC and update About paragraphs
(() => {
  const migrationId = 'mint-00f6ac-and-about-v7';
  const applied = db.prepare('SELECT id FROM app_migrations WHERE id = ?').get(migrationId);
  if (applied) return;

  const now = new Date().toISOString();
  const row = db.prepare('SELECT appearance FROM site_settings WHERE id = 1').get() as
    | { appearance?: string }
    | undefined;

  if (row) {
    const current = safeJsonParse<AppearanceSettings>(row.appearance || '{}', {
      preset: 'electric-lime',
      mode: 'dark',
      accentColor: '#00F6AC',
      backgroundColor: '#020202',
      textColor: '#FFFFFF',
      buttonStyle: 'rounded',
      borderRadius: 'md',
    });

    const nextAppearance: AppearanceSettings = {
      ...current,
      preset: 'electric-lime',
      mode: 'dark',
      accentColor: '#00F6AC',
      backgroundColor: '#020202',
      textColor: '#FFFFFF',
    };

    db.prepare(
      'UPDATE site_settings SET appearance = ?, about_body_1 = ?, about_body_2 = ? WHERE id = 1',
    ).run(
      JSON.stringify(nextAppearance),
      "I'm a multidisciplinary graphic designer obsessed with the intersection of art and technology. For half a decade I've partnered with startups, luxury houses and cultural institutions to build identities that feel inevitable — strategic at the core, magnetic on the surface.",
      'My process is collaborative, research-driven and unapologetically detail-obsessed. Every kerning pair, every gradient stop, every grid is intentional.',
    );
  }

  db.prepare('INSERT INTO app_migrations (id, applied_at) VALUES (?, ?)').run(migrationId, now);
})();

function mapSettingsRow(row: Record<string, unknown>): SiteSettings {
  return {
    siteName: String(row.site_name),
    tagline: String(row.tagline),
    logoMark: String(row.logo_mark),
    logoUrl: String(row.logo_url),
    faviconUrl: String(row.favicon_url),
    email: String(row.email),
    phone: String(row.phone),
    location: String(row.location),
    footerText: String(row.footer_text),
    cvUrl: String(row.cv_url),
    cvFilename: String(row.cv_filename),
    cvUpdatedAt: String(row.cv_updated_at),
    heroBadge: String(row.hero_badge),
    heroHeading: String(row.hero_heading),
    heroRole: String(row.hero_role),
    heroDescription: String(row.hero_description),
    heroTags: safeJsonParse<string[]>(String(row.hero_tags), []),
    heroLocation: String(row.hero_location),
    heroImage: String(row.hero_image),
    heroStat1Value: String(row.hero_stat1_value),
    heroStat1Label: String(row.hero_stat1_label),
    heroStat2Value: String(row.hero_stat2_value),
    heroStat2Label: String(row.hero_stat2_label),
    heroPrimaryCta: String(row.hero_primary_cta),
    heroSecondaryCta: String(row.hero_secondary_cta),
    heroSocialCta: String(row.hero_social_cta),
    aboutHeading: String(row.about_heading),
    aboutStatement: String(row.about_statement),
    aboutBody1: String(row.about_body_1),
    aboutBody2: String(row.about_body_2),
    aboutTools: safeJsonParse<string[]>(String(row.about_tools), []),
    aboutImage: String(row.about_image),
    aboutStats: safeJsonParse<StatItem[]>(String(row.about_stats), []),
    socialLinks: safeJsonParse<SocialLinks>(String(row.social_links), {
      instagram: '',
      behance: '',
      dribbble: '',
      linkedin: '',
      youtube: '',
      pinterest: '',
      facebook: '',
      other: '',
    }),
    navigationItems: safeJsonParse<NavigationItem[]>(String(row.navigation_items || '[]'), DEFAULT_NAVIGATION_ITEMS),
    maintenanceMode: Boolean(row.maintenance_mode),
    maintenanceMessage: String(row.maintenance_message || DEFAULT_MAINTENANCE_MESSAGE),
    appearance: safeJsonParse<AppearanceSettings>(String(row.appearance), {
      preset: 'electric-lime',
      mode: 'dark',
      accentColor: '#00F6AC',
      backgroundColor: '#020202',
      textColor: '#FFFFFF',
      buttonStyle: 'rounded',
      borderRadius: 'md',
    }),
    seo: safeJsonParse<SeoSettings>(String(row.seo), {
      title: 'Shamir VK — Graphic Designer & Visual Creator',
      description: '',
      keywords: '',
      ogTitle: '',
      ogDescription: '',
      ogImage: '',
    }),
    pageViews: Number(row.page_views ?? 0),
  };
}

function mapProjectRow(row: Record<string, unknown>): Project {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    category: String(row.category) as ProjectCategory,
    description: String(row.description),
    longDescription: String(row.long_description),
    client: String(row.client),
    year: String(row.year),
    tool: String(row.tool),
    servicesUsed: safeJsonParse<string[]>(String(row.services_used), []),
    coverImage: String(row.cover_image),
    galleryImages: safeJsonParse<string[]>(String(row.gallery_images), []),
    videoUrl: String(row.video_url),
    projectUrl: String(row.project_url),
    credits: String(row.credits),
    featured: Boolean(row.featured),
    status: String(row.status) as PublishStatus,
    publishAt: row.publish_at ? String(row.publish_at) : null,
    sortOrder: Number(row.sort_order),
    seoTitle: String(row.seo_title),
    seoDescription: String(row.seo_description),
    ogImage: String(row.og_image),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapServiceRow(row: Record<string, unknown>): ServiceItem {
  return {
    id: String(row.id),
    number: String(row.number),
    title: String(row.title),
    description: String(row.description),
    icon: String(row.icon),
    learnMoreUrl: String(row.learn_more_url),
    status: String(row.status) as PublishStatus,
    publishAt: row.publish_at ? String(row.publish_at) : null,
    sortOrder: Number(row.sort_order),
  };
}

function mapSkillRow(row: Record<string, unknown>): SkillItem {
  return {
    id: String(row.id),
    name: String(row.name),
    percentage: Number(row.percentage),
    icon: String(row.icon),
    category: String(row.category),
    status: String(row.status) as PublishStatus,
    sortOrder: Number(row.sort_order),
  };
}

function mapTestimonialRow(row: Record<string, unknown>): TestimonialItem {
  return {
    id: String(row.id),
    clientName: String(row.client_name),
    role: String(row.role),
    company: String(row.company),
    testimonial: String(row.testimonial),
    avatarInitial: String(row.avatar_initial),
    avatarUrl: String(row.avatar_url),
    status: String(row.status) as PublishStatus,
    publishAt: row.publish_at ? String(row.publish_at) : null,
    sortOrder: Number(row.sort_order),
  };
}

function mapResumeRow(row: Record<string, unknown>): ResumeEntry {
  return {
    id: String(row.id),
    entryType: String(row.entry_type) as 'timeline' | 'achievement',
    periodOrYear: String(row.period_or_year),
    title: String(row.title),
    organization: String(row.organization),
    description: String(row.description),
    status: String(row.status) as PublishStatus,
    sortOrder: Number(row.sort_order),
  };
}

function mapReplyRow(row: Record<string, unknown>): MessageReply {
  return {
    id: String(row.id),
    messageId: String(row.message_id),
    toEmail: String(row.to_email),
    subject: String(row.subject),
    body: String(row.body),
    deliveryMethod: (String(row.delivery_method) as MessageReply['deliveryMethod']) || 'smtp',
    sentAt: String(row.sent_at),
  };
}

function mapMessageRow(row: Record<string, unknown>, replies: MessageReply[] = []): ContactMessage {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    subject: String(row.subject),
    message: String(row.message),
    isRead: Boolean(row.is_read),
    createdAt: String(row.created_at),
    replies,
  };
}

function mapMediaRow(row: Record<string, unknown>): MediaItem {
  return {
    id: String(row.id),
    filename: String(row.filename),
    originalName: String(row.original_name),
    url: String(row.url),
    category: String(row.category) as MediaCategory,
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    width: row.width === null || row.width === undefined ? null : Number(row.width),
    height: row.height === null || row.height === undefined ? null : Number(row.height),
    altText: String(row.alt_text),
    createdAt: String(row.created_at),
  };
}

export function isItemLive(status: PublishStatus, publishAt: string | null): boolean {
  if (status !== 'published') return false;
  if (!publishAt) return true;
  const scheduled = Date.parse(publishAt);
  if (Number.isNaN(scheduled)) return true;
  return scheduled <= Date.now();
}

export function getSiteSettings(): SiteSettings {
  const row = db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as Record<string, unknown>;
  return mapSettingsRow(row);
}

export function getPublicPortfolioData() {
  const settings = getSiteSettings();
  const projects = (db.prepare('SELECT * FROM projects ORDER BY sort_order ASC, created_at DESC').all() as Record<string, unknown>[])
    .map(mapProjectRow)
    .filter((p) => isItemLive(p.status, p.publishAt));
  const services = (db.prepare('SELECT * FROM services ORDER BY sort_order ASC').all() as Record<string, unknown>[])
    .map(mapServiceRow)
    .filter((s) => isItemLive(s.status, s.publishAt));
  const skills = (db.prepare('SELECT * FROM skills ORDER BY sort_order ASC').all() as Record<string, unknown>[])
    .map(mapSkillRow)
    .filter((sk) => sk.status === 'published');
  const testimonials = (db.prepare('SELECT * FROM testimonials ORDER BY sort_order ASC').all() as Record<string, unknown>[])
    .map(mapTestimonialRow)
    .filter((t) => isItemLive(t.status, t.publishAt));
  const resumeEntries = (db.prepare('SELECT * FROM resume_entries ORDER BY sort_order ASC').all() as Record<string, unknown>[])
    .map(mapResumeRow)
    .filter((r) => r.status === 'published');

  return { settings, projects, services, skills, testimonials, resumeEntries };
}

export function getPublicProjectBySlug(slug: string): Project | null {
  const row = db.prepare('SELECT * FROM projects WHERE slug = ?').get(slug) as Record<string, unknown> | undefined;
  if (!row) return null;
  const project = mapProjectRow(row);
  if (!isItemLive(project.status, project.publishAt)) return null;
  return project;
}

export function getAllAdminProjects(): Project[] {
  return (db.prepare('SELECT * FROM projects ORDER BY sort_order ASC, created_at DESC').all() as Record<string, unknown>[]).map(
    mapProjectRow,
  );
}

export function getAllAdminServices(): ServiceItem[] {
  return (db.prepare('SELECT * FROM services ORDER BY sort_order ASC').all() as Record<string, unknown>[]).map(
    mapServiceRow,
  );
}

export function getAllAdminSkills(): SkillItem[] {
  return (db.prepare('SELECT * FROM skills ORDER BY sort_order ASC').all() as Record<string, unknown>[]).map(
    mapSkillRow,
  );
}

export function getAllAdminTestimonials(): TestimonialItem[] {
  return (db.prepare('SELECT * FROM testimonials ORDER BY sort_order ASC').all() as Record<string, unknown>[]).map(
    mapTestimonialRow,
  );
}

export function getAllAdminResumeEntries(): ResumeEntry[] {
  return (db.prepare('SELECT * FROM resume_entries ORDER BY sort_order ASC').all() as Record<string, unknown>[]).map(
    mapResumeRow,
  );
}

export function getAllAdminMessages(): ContactMessage[] {
  const replyRows = db
    .prepare('SELECT * FROM message_replies ORDER BY sent_at ASC')
    .all() as Record<string, unknown>[];
  const repliesByMsg = new Map<string, MessageReply[]>();
  for (const r of replyRows) {
    const mapped = mapReplyRow(r);
    const list = repliesByMsg.get(mapped.messageId) || [];
    list.push(mapped);
    repliesByMsg.set(mapped.messageId, list);
  }
  return (db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all() as Record<string, unknown>[]).map(
    (row) => mapMessageRow(row, repliesByMsg.get(String(row.id)) || []),
  );
}

export function getAllMediaItems(): MediaItem[] {
  return (db.prepare('SELECT * FROM media_items ORDER BY created_at DESC').all() as Record<string, unknown>[]).map(
    mapMediaRow,
  );
}

export function getAdminAccountInfo(): AdminAccountInfo {
  const row = db.prepare('SELECT email, username, display_name, session_timeout_minutes FROM admin_users LIMIT 1').get() as
    | Record<string, unknown>
    | undefined;
  const envPasscodeActive = Boolean(
    (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0) ||
      (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0),
  );
  if (!row) {
    return {
      email: process.env.ADMIN_EMAIL || 'shamirkarulai177@gmail.com',
      username: 'shamir',
      displayName: 'Shamir',
      sessionTimeoutMinutes: 60,
      envPasscodeActive,
    };
  }
  return {
    email: String(row.email),
    username: String(row.username),
    displayName: String(row.display_name),
    sessionTimeoutMinutes: Number(row.session_timeout_minutes ?? 60),
    envPasscodeActive,
  };
}

export function getAdminDashboardStats(): AdminDashboardStats {
  const projects = getAllAdminProjects();
  const services = getAllAdminServices();
  const messages = getAllAdminMessages();
  const testimonials = getAllAdminTestimonials();
  const skills = getAllAdminSkills();
  const settings = getSiteSettings();
  return {
    totalProjects: projects.length,
    publishedProjects: projects.filter((p) => p.status === 'published').length,
    draftProjects: projects.filter((p) => p.status === 'draft').length,
    archivedProjects: projects.filter((p) => p.status === 'archived').length,
    totalServices: services.length,
    totalMessages: messages.length,
    unreadMessages: messages.filter((m) => !m.isRead).length,
    totalTestimonials: testimonials.length,
    totalSkills: skills.length,
    pageViews: settings.pageViews,
  };
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
