import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Link, useParams } from 'react-router-dom';
import { ProjectVisual } from '../components/ProjectVisual';
import { PublicFooter } from '../components/PublicFooter';
import { PublicHeader } from '../components/PublicHeader';
import {
  CornerFrameDraw,
  ImageMaskReveal,
  MagneticWrap,
  RevealBlock,
  STUDIO_EASE,
  useMotionCapabilities,
} from '../hooks/useMotionConfig';
import type { Project, PublicPortfolioData } from '../types/portfolio';
import { applySeoToDocument, isSafeDisplayUrl } from '../utils/appearance';

function renderVideoEmbed(videoUrl: string) {
  if (!videoUrl || !isSafeDisplayUrl(videoUrl)) return null;

  const ytMatch = videoUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (ytMatch) {
    return (
      <div className="aspect-video w-full overflow-hidden border border-[var(--svk-border)] bg-black" style={{ borderRadius: 'var(--svk-radius)' }}>
        <iframe
          src={`https://www.youtube.com/embed/${ytMatch[1]}`}
          title="Project video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full h-full"
        />
      </div>
    );
  }

  const vimeoMatch = videoUrl.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return (
      <div className="aspect-video w-full overflow-hidden border border-[var(--svk-border)] bg-black" style={{ borderRadius: 'var(--svk-radius)' }}>
        <iframe
          src={`https://player.vimeo.com/video/${vimeoMatch[1]}`}
          title="Project video"
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          className="w-full h-full"
        />
      </div>
    );
  }

  return (
    <video
      src={videoUrl}
      controls
      playsInline
      className="w-full aspect-video object-contain border border-[var(--svk-border)] bg-black"
      style={{ borderRadius: 'var(--svk-radius)' }}
    />
  );
}

export function ProjectDetailPage({ data }: { data: PublicPortfolioData }) {
  const { slug } = useParams<{ slug: string }>();
  const { settings, projects } = data;
  const { reducedMotion } = useMotionCapabilities();

  const [fetchedProject, setFetchedProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(false);

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);

  const localMatch = useMemo(() => projects.find((p) => p.slug === slug) || null, [projects, slug]);
  const project = localMatch || fetchedProject;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setLightboxIdx(null);
    setZoomed(false);

    if (!localMatch && slug) {
      setLoading(true);
      fetch(`/api/projects/${encodeURIComponent(slug)}`, { headers: { Accept: 'application/json' } })
        .then((r) => {
          const isJson = (r.headers.get('content-type') || '').includes('application/json');
          return r.ok && isJson ? r.json() : null;
        })
        .then((payload) => {
          setFetchedProject(payload?.project || null);
        })
        .catch(() => setFetchedProject(null))
        .finally(() => setLoading(false));
    }
  }, [slug, localMatch]);

  useEffect(() => {
    if (project) {
      applySeoToDocument(settings.seo, settings, {
        title: project.seoTitle || `${project.title} — ${settings.siteName}`,
        description: project.seoDescription || project.description,
        ogTitle: project.seoTitle || project.title,
        ogDescription: project.seoDescription || project.description,
        ogImage: project.ogImage || project.coverImage,
      });
    }
    return () => {
      applySeoToDocument(settings.seo, settings);
    };
  }, [project, settings]);

  const allMediaSlides = useMemo(() => {
    if (!project) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const src of [project.coverImage, ...project.galleryImages]) {
      if (src && !seen.has(src)) {
        seen.add(src);
        list.push(src);
      }
    }
    return list;
  }, [project]);

  useEffect(() => {
    if (lightboxIdx === null || allMediaSlides.length === 0) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIdx(null);
        setZoomed(false);
      } else if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? 0 : (i + 1) % allMediaSlides.length));
        setZoomed(false);
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) => (i === null ? 0 : (i - 1 + allMediaSlides.length) % allMediaSlides.length));
        setZoomed(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIdx, allMediaSlides.length]);

  const currentIdx = projects.findIndex((p) => p.slug === slug);
  const prevProject = currentIdx > 0 ? projects[currentIdx - 1] : null;
  const nextProject = currentIdx >= 0 && currentIdx < projects.length - 1 ? projects[currentIdx + 1] : null;

  return (
    <div className="min-h-screen bg-[var(--svk-bg)] text-[var(--svk-text)] flex flex-col">
      <PublicHeader settings={settings} />

      <main className="flex-1 py-12 sm:py-20">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          {loading ? (
            <div className="py-24 text-center text-sm text-[var(--svk-muted)]">Loading case study...</div>
          ) : !project ? (
            <div className="py-24 text-center space-y-5">
              <p className="text-xs font-medium tracking-[0.14em] text-[var(--svk-accent)]">404</p>
              <h1 className="font-editorial text-4xl font-semibold">Case study not found.</h1>
              <p className="text-sm text-[var(--svk-muted)]">
                This project may be unpublished or moved.
              </p>
              <Link
                to="/"
                data-cursor="link"
                className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold bg-[var(--svk-accent)] text-[var(--svk-accent-ink)] hover:bg-[var(--svk-accent-2)] hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_18px_rgba(0,246,172,0.18)] transition-[transform,background-color,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ borderRadius: 'var(--svk-btn-radius)' }}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Portfolio</span>
              </Link>
            </div>
          ) : (
            <>
              {/* Breadcrumb */}
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: STUDIO_EASE }}
                className="flex items-center gap-2.5 text-xs text-[var(--svk-muted)] mb-8"
              >
                <Link
                  to="/#work"
                  data-cursor="link"
                  className="hover:text-[var(--svk-text)] transition-colors inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Work</span>
                </Link>
                <span aria-hidden="true">/</span>
                <span className="text-[var(--svk-text)]">{project.title}</span>
              </motion.div>

              {/* Title & Lead Stagger */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-12 border-b border-[var(--svk-border)]">
                <motion.div
                  initial={reducedMotion ? false : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.65, delay: 0.06, ease: STUDIO_EASE }}
                  className="lg:col-span-8"
                >
                  <div className="flex items-center gap-2.5 font-mono-tabular text-[11px] uppercase tracking-[0.2em] mb-4">
                    <span className="text-[var(--svk-accent)]">{project.category}</span>
                    <span aria-hidden="true" className="text-[var(--svk-muted)]">•</span>
                    <span className="text-[var(--svk-muted)]">{project.year}</span>
                  </div>
                  <h1 className="font-editorial text-[clamp(2.625rem,4.5vw,3.25rem)] md:text-[clamp(3.5rem,6.2vw,4.5rem)] lg:text-[clamp(4.5rem,5.8vw,5.75rem)] font-extrabold uppercase tracking-[-0.03em] leading-[0.94] text-[var(--svk-text)] [text-wrap:balance]">
                    {project.title}
                    <span className="text-[var(--svk-accent)]">.</span>
                  </h1>
                  <p className="mt-5 text-base sm:text-lg leading-relaxed text-[var(--svk-muted)] max-w-2xl">
                    {project.description}
                  </p>
                </motion.div>

                <motion.div
                  initial={reducedMotion ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.65, delay: 0.16, ease: STUDIO_EASE }}
                  className="lg:col-span-4 flex flex-col justify-end gap-4 text-sm"
                >
                  {project.client && (
                    <div className="flex justify-between py-2.5 border-b border-[var(--svk-border)]">
                      <span className="text-[var(--svk-muted)]">Client</span>
                      <span className="font-medium text-[var(--svk-text)]">{project.client}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-2.5 border-b border-[var(--svk-border)]">
                    <span className="text-[var(--svk-muted)]">Primary Tool</span>
                    <span className="font-medium text-[var(--svk-text)]">{project.tool}</span>
                  </div>
                  {project.credits && (
                    <div className="flex justify-between gap-4 py-2.5 border-b border-[var(--svk-border)]">
                      <span className="text-[var(--svk-muted)] shrink-0">Credits</span>
                      <span className="font-medium text-[var(--svk-text)] text-right">{project.credits}</span>
                    </div>
                  )}
                  {project.projectUrl && isSafeDisplayUrl(project.projectUrl) && (
                    <MagneticWrap strength={3}>
                      <a
                        href={project.projectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-cursor="link"
                        className="mt-2 inline-flex w-full items-center justify-center gap-2 px-5 py-3 text-xs font-semibold bg-[var(--svk-accent)] text-[var(--svk-accent-ink)] hover:bg-[var(--svk-accent-2)] hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_18px_rgba(0,246,172,0.18)] hover:shadow-[0_0_24px_rgba(0,246,172,0.3)] transition-[transform,background-color,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{ borderRadius: 'var(--svk-btn-radius)' }}
                      >
                        <span>Visit Live Project</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </a>
                    </MagneticWrap>
                  )}
                </motion.div>
              </div>

              {/* Hero Cover Artwork or Direct Video Stage */}
              <motion.div
                initial={
                  reducedMotion
                    ? { opacity: 1 }
                    : { opacity: 0, scale: 0.96, clipPath: 'inset(6% 0% 0% 0%)' }
                }
                animate={{ opacity: 1, scale: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
                transition={{ duration: 0.62, delay: 0.12, ease: STUDIO_EASE }}
                className="mt-10"
              >
                <div>
                  {/\.(mp4|webm|mov|m4v)(\?|$)/i.test(project.coverImage) && isSafeDisplayUrl(project.coverImage) ? (
                    <div
                      className="relative w-full aspect-[16/10] overflow-hidden border border-[var(--svk-border)] bg-[#020202]"
                      style={{ borderRadius: 'var(--svk-radius)' }}
                    >
                      <video
                        src={project.coverImage}
                        controls
                        autoPlay
                        playsInline
                        className="w-full h-full object-contain bg-[#020202]"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-cursor="image"
                      onClick={() => setLightboxIdx(0)}
                      className="group relative block w-full aspect-[16/10] overflow-hidden border border-[var(--svk-border)] bg-[#020202] cursor-zoom-in"
                      style={{ borderRadius: 'var(--svk-radius)' }}
                    >
                      <CornerFrameDraw delay={0.2} />
                      <ProjectVisual
                        src={project.coverImage}
                        alt={project.title}
                        title={project.title}
                        subtitle={project.tool}
                        className="object-contain p-3 sm:p-6 group-hover:scale-[1.03] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        priority
                      />
                      <span
                        className="absolute bottom-4 right-4 inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#020202]/85 text-[#FFFFFF] border border-[#1E1E1E] opacity-0 group-hover:opacity-100 transition-opacity"
                        style={{ borderRadius: 'var(--svk-btn-radius)' }}
                      >
                        <Maximize2 className="w-3.5 h-3.5 text-[var(--svk-accent)]" />
                        <span>Fullscreen</span>
                      </span>
                    </button>
                  )}
                </div>
              </motion.div>

              {/* Narrative & Services */}
              <div className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-10 pb-14 border-b border-[var(--svk-border)]">
                <RevealBlock className="lg:col-span-8">
                  <h2 className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] mb-4">
                    <span className="text-[var(--svk-accent)]">01</span>{' '}
                    <span className="text-[var(--svk-muted)]">/ OVERVIEW</span>
                  </h2>
                  <p className="text-base sm:text-lg leading-relaxed text-[var(--svk-text)]/90 whitespace-pre-line">
                    {project.longDescription || project.description}
                  </p>
                </RevealBlock>

                {project.servicesUsed.length > 0 && (
                  <RevealBlock delay={0.1} className="lg:col-span-4">
                    <h2 className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] mb-4">
                      <span className="text-[var(--svk-accent)]">02</span>{' '}
                      <span className="text-[var(--svk-muted)]">/ DELIVERABLES</span>
                    </h2>
                    <ul className="divide-y divide-[var(--svk-border)] border-t border-b border-[var(--svk-border)]">
                      {project.servicesUsed.map((srv) => (
                        <li key={srv} className="py-3 text-sm text-[var(--svk-text)]">
                          {srv}
                        </li>
                      ))}
                    </ul>
                  </RevealBlock>
                )}
              </div>

              {/* Video Player (if provided) */}
              {project.videoUrl && (
                <RevealBlock className="mt-14 space-y-5">
                  <h2 className="text-xs font-medium tracking-[0.14em] text-[var(--svk-accent)]">
                    Motion &amp; Film
                  </h2>
                  {renderVideoEmbed(project.videoUrl)}
                </RevealBlock>
              )}

              {/* Multi-image Gallery */}
              {allMediaSlides.length > 1 && (
                <div className="mt-14 space-y-6">
                  <RevealBlock className="flex items-center justify-between">
                    <h2 className="text-xs font-medium tracking-[0.14em] text-[var(--svk-accent)]">
                      Project Gallery
                    </h2>
                    <span className="font-mono-tabular text-xs text-[var(--svk-muted)]">
                      {allMediaSlides.length} frames
                    </span>
                  </RevealBlock>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {allMediaSlides.map((src, idx) => (
                      <div key={`${src}-${idx}`}>
                        <button
                          type="button"
                          data-cursor="image"
                          onClick={() => setLightboxIdx(idx)}
                          className="group relative w-full aspect-[4/3] overflow-hidden border border-[var(--svk-border)] bg-[var(--svk-surface)] cursor-zoom-in"
                          style={{ borderRadius: 'var(--svk-radius)' }}
                        >
                          <ProjectVisual
                            src={src}
                            alt={`${project.title} frame ${idx + 1}`}
                            title={project.title}
                            subtitle={`Frame ${idx + 1}`}
                            className="group-hover:scale-[1.03] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                          />
                          <span
                            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#020202]/85 text-[#FFFFFF] border border-[#1E1E1E] opacity-0 group-hover:opacity-100 transition-opacity"
                            style={{ borderRadius: 'var(--svk-btn-radius)' }}
                          >
                            <ZoomIn className="w-3.5 h-3.5 text-[var(--svk-accent)]" />
                            <span>Inspect</span>
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Next / Previous Case Studies */}
              {(prevProject || nextProject) && (
                <RevealBlock className="mt-20 pt-10 border-t border-[var(--svk-border)] grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    {prevProject && (
                      <Link
                        to={`/work/${prevProject.slug}`}
                        data-cursor="project"
                        className="group block p-6 border border-[var(--svk-border)] bg-[var(--svk-surface)] hover:border-[var(--svk-accent)]/60 transition-colors"
                        style={{ borderRadius: 'var(--svk-radius)' }}
                      >
                        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--svk-muted)]">
                          <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
                          <span>Previous Case Study</span>
                        </span>
                        <p className="mt-2 text-lg font-semibold text-[var(--svk-text)] group-hover:text-[var(--svk-accent)] transition-colors">
                          {prevProject.title}
                        </p>
                      </Link>
                    )}
                  </div>
                  <div>
                    {nextProject && (
                      <Link
                        to={`/work/${nextProject.slug}`}
                        data-cursor="project"
                        className="group block p-6 border border-[var(--svk-border)] bg-[var(--svk-surface)] hover:border-[var(--svk-accent)]/60 transition-colors text-right"
                        style={{ borderRadius: 'var(--svk-radius)' }}
                      >
                        <span className="inline-flex items-center justify-end gap-1.5 text-xs text-[var(--svk-muted)]">
                          <span>Next Case Study</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                        </span>
                        <p className="mt-2 text-lg font-semibold text-[var(--svk-text)] group-hover:text-[var(--svk-accent)] transition-colors">
                          {nextProject.title}
                        </p>
                      </Link>
                    )}
                  </div>
                </RevealBlock>
              )}
            </>
          )}
        </div>
      </main>

      <PublicFooter settings={settings} />

      {/* Animated Fullscreen Lightbox with Zoom & Prev/Next */}
      <AnimatePresence>
        {lightboxIdx !== null && project && allMediaSlides[lightboxIdx] && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Gallery Lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: STUDIO_EASE }}
            className="fixed inset-0 z-50 flex flex-col bg-[#020202]/95 backdrop-blur-md"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E1E1E]">
              <div className="flex items-center gap-4 text-xs text-[#8A8A8A]">
                <span className="font-semibold text-[#FFFFFF]">{project.title}</span>
                <span className="font-mono-tabular">
                  {lightboxIdx + 1} / {allMediaSlides.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-cursor="button"
                  onClick={() => setZoomed((z) => !z)}
                  aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#FFFFFF] border border-[#1E1E1E] bg-[#0B0B0B] hover:border-[var(--svk-accent)] hover:text-[var(--svk-accent)] transition-colors cursor-pointer"
                  style={{ borderRadius: 'var(--svk-btn-radius)' }}
                >
                  {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
                  <span>{zoomed ? '100%' : 'Zoom'}</span>
                </button>

                <button
                  type="button"
                  data-cursor="button"
                  onClick={() => {
                    setLightboxIdx(null);
                    setZoomed(false);
                  }}
                  aria-label="Close lightbox"
                  className="w-9 h-9 inline-flex items-center justify-center text-[#FFFFFF] border border-[#1E1E1E] bg-[#0B0B0B] hover:border-[var(--svk-accent)] hover:text-[var(--svk-accent)] transition-colors cursor-pointer"
                  style={{ borderRadius: 'var(--svk-btn-radius)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 flex items-center justify-center overflow-auto p-4 sm:p-10">
              <motion.div
                key={lightboxIdx}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.28, ease: STUDIO_EASE }}
                className={`transition-transform duration-300 ${
                  zoomed ? 'scale-150 cursor-zoom-out' : 'max-w-5xl w-full max-h-[80vh] aspect-[16/10] cursor-zoom-in'
                }`}
                onClick={() => setZoomed((z) => !z)}
              >
                <ProjectVisual
                  src={allMediaSlides[lightboxIdx]}
                  alt={`${project.title} frame ${lightboxIdx + 1}`}
                  title={project.title}
                  className="object-contain"
                />
              </motion.div>

              {allMediaSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    data-cursor="button"
                    aria-label="Previous image"
                    onClick={() => {
                      setLightboxIdx((i) => (i === null ? 0 : (i - 1 + allMediaSlides.length) % allMediaSlides.length));
                      setZoomed(false);
                    }}
                    className="fixed left-4 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center bg-[#0B0B0B] text-[#FFFFFF] border border-[#1E1E1E] hover:border-[var(--svk-accent)] hover:text-[var(--svk-accent)] transition-colors cursor-pointer"
                    style={{ borderRadius: 'var(--svk-btn-radius)' }}
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    data-cursor="button"
                    aria-label="Next image"
                    onClick={() => {
                      setLightboxIdx((i) => (i === null ? 0 : (i + 1) % allMediaSlides.length));
                      setZoomed(false);
                    }}
                    className="fixed right-4 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center bg-[#0B0B0B] text-[#FFFFFF] border border-[#1E1E1E] hover:border-[var(--svk-accent)] hover:text-[var(--svk-accent)] transition-colors cursor-pointer"
                    style={{ borderRadius: 'var(--svk-btn-radius)' }}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
