export type PublishStatus = 'draft' | 'published' | 'archived';

export type ProjectCategory =
  | 'Branding'
  | 'Poster'
  | 'Logo'
  | 'Video'
  | 'Motion'
  | 'Print'
  | 'UI'
  | 'Other';

export type MediaCategory = 'Projects' | 'Profile' | 'Services' | 'Other';

export interface Project {
  id: string;
  slug: string;
  title: string;
  category: ProjectCategory;
  description: string;
  longDescription: string;
  client: string;
  year: string;
  tool: string;
  servicesUsed: string[];
  coverImage: string;
  galleryImages: string[];
  videoUrl: string;
  projectUrl: string;
  credits: string;
  featured: boolean;
  status: PublishStatus;
  publishAt: string | null;
  sortOrder: number;
  seoTitle: string;
  seoDescription: string;
  ogImage: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceItem {
  id: string;
  number: string;
  title: string;
  description: string;
  icon: string;
  learnMoreUrl: string;
  status: PublishStatus;
  publishAt: string | null;
  sortOrder: number;
}

export interface SkillItem {
  id: string;
  name: string;
  percentage: number;
  icon: string;
  category: string;
  status: PublishStatus;
  sortOrder: number;
}

export interface TestimonialItem {
  id: string;
  clientName: string;
  role: string;
  company: string;
  testimonial: string;
  avatarInitial: string;
  avatarUrl: string;
  status: PublishStatus;
  publishAt: string | null;
  sortOrder: number;
}

export interface ResumeEntry {
  id: string;
  entryType: 'timeline' | 'achievement';
  periodOrYear: string;
  title: string;
  organization: string;
  description: string;
  status: PublishStatus;
  sortOrder: number;
}

export interface MessageReply {
  id: string;
  messageId: string;
  toEmail: string;
  subject: string;
  body: string;
  deliveryMethod: 'smtp' | 'gmail' | 'mailto';
  sentAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  replies?: MessageReply[];
}

export interface MediaItem {
  id: string;
  filename: string;
  originalName: string;
  url: string;
  category: MediaCategory;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altText: string;
  createdAt: string;
}

export interface SocialLinks {
  instagram: string;
  behance: string;
  dribbble: string;
  linkedin: string;
  youtube: string;
  pinterest: string;
  facebook: string;
  other: string;
}

export interface AppearanceSettings {
  preset: 'electric-lime' | 'obsidian-gold' | 'monolith-silver' | 'midnight-cobalt' | 'ivory-editorial';
  mode: 'dark' | 'light';
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  buttonStyle: 'sharp' | 'rounded' | 'pill';
  borderRadius: 'none' | 'sm' | 'md' | 'lg';
}

export interface SeoSettings {
  title: string;
  description: string;
  keywords: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
}

export interface StatItem {
  value: string;
  label: string;
}

export interface NavigationItem {
  id: string;
  label: string;
  sectionId: string;
  visible: boolean;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  logoMark: string;
  logoUrl: string;
  faviconUrl: string;
  email: string;
  phone: string;
  location: string;
  footerText: string;
  cvUrl: string;
  cvFilename: string;
  cvUpdatedAt: string;
  heroBadge: string;
  heroHeading: string;
  heroRole: string;
  heroDescription: string;
  heroTags: string[];
  heroLocation: string;
  heroImage: string;
  heroStat1Value: string;
  heroStat1Label: string;
  heroStat2Value: string;
  heroStat2Label: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroSocialCta: string;
  aboutHeading: string;
  aboutStatement: string;
  aboutBody1: string;
  aboutBody2: string;
  aboutTools: string[];
  aboutImage: string;
  aboutStats: StatItem[];
  socialLinks: SocialLinks;
  navigationItems: NavigationItem[];
  maintenanceMode: boolean;
  maintenanceMessage: string;
  appearance: AppearanceSettings;
  seo: SeoSettings;
  pageViews: number;
}

export interface PublicPortfolioData {
  settings: SiteSettings;
  projects: Project[];
  services: ServiceItem[];
  skills: SkillItem[];
  testimonials: TestimonialItem[];
  resumeEntries: ResumeEntry[];
}

export interface AdminAccountInfo {
  email: string;
  username: string;
  displayName: string;
  sessionTimeoutMinutes: number;
  envPasscodeActive: boolean;
}

export interface AdminDashboardStats {
  totalProjects: number;
  publishedProjects: number;
  draftProjects: number;
  archivedProjects: number;
  totalServices: number;
  totalMessages: number;
  unreadMessages: number;
  totalTestimonials: number;
  totalSkills: number;
  pageViews: number;
}

export interface AdminBootstrapData {
  stats: AdminDashboardStats;
  settings: SiteSettings;
  projects: Project[];
  services: ServiceItem[];
  skills: SkillItem[];
  testimonials: TestimonialItem[];
  resumeEntries: ResumeEntry[];
  messages: ContactMessage[];
  media: MediaItem[];
  account: AdminAccountInfo;
  smtpConfigured?: boolean;
}
