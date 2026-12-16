import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  Eye,
  Image as ImageIcon,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { MediaItem, Project, ProjectCategory, PublishStatus } from '../../types/portfolio';
import { ProjectVisual } from '../ProjectVisual';
import { MediaPickerModal } from './MediaPickerModal';

const CATEGORIES: ProjectCategory[] = ['Branding', 'Poster', 'Logo', 'Video', 'Motion', 'Print', 'UI', 'Other'];

interface AdminProjectsTabProps {
  projects: Project[];
  media: MediaItem[];
  onProjectsChange: (projects: Project[]) => void;
  onMediaChange: (media: MediaItem[]) => void;
  onStatsRefresh: () => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const EMPTY_FORM = {
  title: '',
  slug: '',
  category: 'Branding' as ProjectCategory,
  description: '',
  longDescription: '',
  client: '',
  year: String(new Date().getFullYear()),
  tool: '',
  servicesUsedText: '',
  coverImage: '',
  galleryImages: [] as string[],
  videoUrl: '',
  projectUrl: '',
  credits: '',
  featured: true,
  status: 'published' as PublishStatus,
  scheduleMode: 'immediate' as 'immediate' | 'scheduled',
  publishAt: '',
  seoTitle: '',
  seoDescription: '',
  ogImage: '',
};

export function AdminProjectsTab({
  projects,
  media,
  onProjectsChange,
  onMediaChange,
  onStatsRefresh,
  authFetch,
}: AdminProjectsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [statusFilter, setStatusFilter] = useState<'all' | PublishStatus>('all');
  const [pickerTarget, setPickerTarget] = useState<'cover' | 'gallery' | 'og' | 'video' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = statusFilter === 'all' ? projects : projects.filter((p) => p.status === statusFilter);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditingId(p.id);
    setForm({
      title: p.title,
      slug: p.slug,
      category: p.category,
      description: p.description,
      longDescription: p.longDescription,
      client: p.client,
      year: p.year,
      tool: p.tool,
      servicesUsedText: p.servicesUsed.join(', '),
      coverImage: p.coverImage,
      galleryImages: p.galleryImages,
      videoUrl: p.videoUrl,
      projectUrl: p.projectUrl,
      credits: p.credits,
      featured: p.featured,
      status: p.status,
      scheduleMode: p.publishAt ? 'scheduled' : 'immediate',
      publishAt: p.publishAt ? p.publishAt.slice(0, 16) : '',
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      ogImage: p.ogImage,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const payload = {
      title: form.title,
      slug: form.slug,
      category: form.category,
      description: form.description,
      longDescription: form.longDescription,
      client: form.client,
      year: form.year,
      tool: form.tool,
      servicesUsed: form.servicesUsedText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      coverImage: form.coverImage,
      galleryImages: form.galleryImages,
      videoUrl: form.videoUrl,
      projectUrl: form.projectUrl,
      credits: form.credits,
      featured: form.featured,
      status: form.status,
      publishAt: form.status === 'published' && form.scheduleMode === 'scheduled' && form.publishAt
        ? new Date(form.publishAt).toISOString()
        : null,
      seoTitle: form.seoTitle,
      seoDescription: form.seoDescription,
      ogImage: form.ogImage,
    };

    try {
      const res = await authFetch(editingId ? `/api/admin/projects/${editingId}` : '/api/admin/projects', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save project.');
      } else {
        onProjectsChange(data.projects);
        onStatsRefresh();
        setModalOpen(false);
      }
    } catch {
      setError('Network error saving project.');
    } finally {
      setSaving(false);
    }
  };

  const quickUpdate = async (p: Project, patch: Partial<Project>) => {
    const res = await authFetch(`/api/admin/projects/${p.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...p, ...patch }),
    });
    if (res.ok) {
      const data = await res.json();
      onProjectsChange(data.projects);
      onStatsRefresh();
    }
  };

  const handleDuplicate = async (id: string) => {
    const res = await authFetch(`/api/admin/projects/${id}/duplicate`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      onProjectsChange(data.projects);
      onStatsRefresh();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await authFetch(`/api/admin/projects/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      onProjectsChange(data.projects);
      onStatsRefresh();
    }
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= projects.length) return;
    const copy = [...projects];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    onProjectsChange(copy);
    await authFetch('/api/admin/projects/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: copy.map((c) => c.id) }),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">Projects</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">
            Create, schedule, reorder, feature, and publish case studies.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg hover:opacity-90 cursor-pointer w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Work</span>
        </button>
      </div>

      {/* Status Filter */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg w-fit">
        {(['all', 'published', 'draft', 'archived'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
              statusFilter === st ? 'bg-white text-black' : 'text-[#8A8A8A] hover:text-white'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Project Cards / List */}
      <div className="space-y-3">
        {filtered.map((project, idx) => (
          <div
            key={project.id}
            className="p-4 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="flex items-start sm:items-center gap-4 min-w-0">
              <div className="w-24 h-16 shrink-0 rounded-lg overflow-hidden border border-[#1E1E1E] bg-[#020202]">
                <ProjectVisual src={project.coverImage} alt={project.title} title={project.title} />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-white truncate">{project.title}</h3>
                  {project.featured && (
                    <span className="text-[11px] font-medium text-[#00F6AC]">· Featured</span>
                  )}
                  <span
                    className={`text-[11px] font-medium capitalize ${
                      project.status === 'published'
                        ? 'text-[#00F6AC]'
                        : project.status === 'draft'
                          ? 'text-[#FFFFFF]/80'
                          : 'text-[#8A8A8A]'
                    }`}
                  >
                    · {project.status}
                  </span>
                </div>
                <p className="text-xs text-[#8A8A8A] mt-0.5 truncate">
                  {project.category} · {project.tool} · /work/{project.slug}
                </p>
                <p className="text-xs text-white/70 mt-1 line-clamp-1">{project.description}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {statusFilter === 'all' && (
                <>
                  <button
                    type="button"
                    aria-label="Move up"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    disabled={idx === projects.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              <button
                type="button"
                title={project.featured ? 'Unfeature' : 'Feature'}
                onClick={() => quickUpdate(project, { featured: !project.featured })}
                className={`p-2 border rounded-lg cursor-pointer ${
                  project.featured
                    ? 'border-[#00F6AC]/50 text-[#00F6AC] bg-[#00F6AC]/10'
                    : 'border-[#1E1E1E] text-[#8A8A8A] hover:text-white'
                }`}
              >
                <Star className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() =>
                  quickUpdate(project, {
                    status: project.status === 'published' ? 'draft' : 'published',
                  })
                }
                className="px-2.5 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white/85 hover:border-[#00F6AC] cursor-pointer"
              >
                {project.status === 'published' ? 'Unpublish' : 'Publish'}
              </button>

              <button
                type="button"
                onClick={() =>
                  quickUpdate(project, {
                    status: project.status === 'archived' ? 'published' : 'archived',
                  })
                }
                className="px-2.5 py-2 text-xs border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white hover:border-white/30 cursor-pointer"
              >
                {project.status === 'archived' ? 'Restore' : 'Archive'}
              </button>

              <a
                href={`/work/${project.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                title="View case study"
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white"
              >
                <Eye className="w-3.5 h-3.5" />
              </a>

              <button
                type="button"
                title="Duplicate"
                onClick={() => handleDuplicate(project.id)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                title="Edit"
                onClick={() => openEdit(project)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                title="Delete"
                onClick={() => handleDelete(project.id)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-[#FFFFFF] hover:border-[#FFFFFF]/40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#0B0B0B] border border-[#1E1E1E] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#1E1E1E] flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                {editingId ? 'Edit Work' : 'Add New Work'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#8A8A8A] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-5 text-sm">
              {error && (
                <div className="p-3 text-xs bg-[#141414] border border-[#FFFFFF]/30 text-[#FFFFFF] rounded-lg">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#8A8A8A] mb-1">Project Name *</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#8A8A8A] mb-1">URL Slug (auto if blank)</label>
                  <input
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="poster-design"
                    className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-[#8A8A8A] mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as ProjectCategory })}
                    className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#8A8A8A] mb-1">Primary Tool *</label>
                  <input
                    required
                    value={form.tool}
                    onChange={(e) => setForm({ ...form, tool: e.target.value })}
                    placeholder="Adobe Photoshop"
                    className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#8A8A8A] mb-1">Year</label>
                  <input
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: e.target.value })}
                    className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#8A8A8A] mb-1">Client</label>
                  <input
                    value={form.client}
                    onChange={(e) => setForm({ ...form, client: e.target.value })}
                    className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#8A8A8A] mb-1">Credits</label>
                  <input
                    value={form.credits}
                    onChange={(e) => setForm({ ...form, credits: e.target.value })}
                    className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#8A8A8A] mb-1">Short Description *</label>
                <textarea
                  required
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-[#8A8A8A] mb-1">Case Study Long Description</label>
                <textarea
                  rows={4}
                  value={form.longDescription}
                  onChange={(e) => setForm({ ...form, longDescription: e.target.value })}
                  className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#8A8A8A] mb-1">Services Used (comma separated)</label>
                  <input
                    value={form.servicesUsedText}
                    onChange={(e) => setForm({ ...form, servicesUsedText: e.target.value })}
                    placeholder="Branding, Typography, Print"
                    className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#8A8A8A] mb-1">Project URL</label>
                  <input
                    value={form.projectUrl}
                    onChange={(e) => setForm({ ...form, projectUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#8A8A8A] mb-1">Video URL (YouTube, Vimeo, or MP4/WebM)</label>
                <div className="flex gap-2">
                  <input
                    value={form.videoUrl}
                    onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                    placeholder="/uploads/media/... or https://youtube.com/watch?v=..."
                    className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setPickerTarget('video')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#1E1E1E] bg-[#141414] rounded-lg text-white hover:border-[#00F6AC] cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Upload Video</span>
                  </button>
                </div>
              </div>

              {/* Cover Image */}
              <div>
                <label className="block text-xs text-[#8A8A8A] mb-1">Cover Image</label>
                <div className="flex gap-2">
                  <input
                    value={form.coverImage}
                    onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                    placeholder="/uploads/media/..."
                    className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setPickerTarget('cover')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#1E1E1E] bg-[#141414] rounded-lg text-white hover:border-[#00F6AC] cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Browse / Upload</span>
                  </button>
                </div>
              </div>

              {/* Gallery Images */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-[#8A8A8A]">Gallery Images ({form.galleryImages.length})</label>
                  <button
                    type="button"
                    onClick={() => setPickerTarget('gallery')}
                    className="inline-flex items-center gap-1 text-xs text-[#00F6AC] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Gallery Image
                  </button>
                </div>
                {form.galleryImages.length > 0 && (
                  <div className="flex flex-wrap gap-2.5">
                    {form.galleryImages.map((imgUrl, gIdx) => (
                      <div key={`${imgUrl}-${gIdx}`} className="relative w-20 h-16 rounded-lg overflow-hidden border border-[#1E1E1E]">
                        <ProjectVisual src={imgUrl} alt={`Gallery ${gIdx + 1}`} title="Gallery" />
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              galleryImages: form.galleryImages.filter((_, i) => i !== gIdx),
                            })
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Publishing & Scheduling */}
              <div className="p-4 border border-[#1E1E1E] bg-[#020202] rounded-lg space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                  <div>
                    <label className="block text-xs text-[#8A8A8A] mb-1">Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value as PublishStatus })}
                      className="w-full px-3 py-2 bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg text-white"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>

                  {form.status === 'published' && (
                    <div>
                      <label className="block text-xs text-[#8A8A8A] mb-1">Publishing Timing</label>
                      <select
                        value={form.scheduleMode}
                        onChange={(e) =>
                          setForm({ ...form, scheduleMode: e.target.value as 'immediate' | 'scheduled' })
                        }
                        className="w-full px-3 py-2 bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg text-white"
                      >
                        <option value="immediate">Publish Immediately</option>
                        <option value="scheduled">Schedule Date/Time</option>
                      </select>
                    </div>
                  )}

                  <label className="flex items-center gap-2.5 text-xs text-white cursor-pointer pt-4">
                    <input
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                      className="accent-[#00F6AC] w-4 h-4"
                    />
                    <span>Featured Project</span>
                  </label>
                </div>

                {form.status === 'published' && form.scheduleMode === 'scheduled' && (
                  <div>
                    <label className="block text-xs text-[#8A8A8A] mb-1">Publish Date &amp; Time</label>
                    <input
                      type="datetime-local"
                      value={form.publishAt}
                      onChange={(e) => setForm({ ...form, publishAt: e.target.value })}
                      className="px-3 py-2 bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg text-white"
                    />
                  </div>
                )}
              </div>

              {/* Project SEO */}
              <div className="p-4 border border-[#1E1E1E] bg-[#020202] rounded-lg space-y-3">
                <p className="text-xs font-medium text-[#00F6AC]">Project SEO Metadata</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={form.seoTitle}
                    onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                    placeholder="SEO Title"
                    className="px-3 py-2 bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg text-white text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      value={form.ogImage}
                      onChange={(e) => setForm({ ...form, ogImage: e.target.value })}
                      placeholder="OG Image URL"
                      className="flex-1 px-3 py-2 bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg text-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setPickerTarget('og')}
                      className="px-2.5 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white/80 cursor-pointer"
                    >
                      Pick
                    </button>
                  </div>
                </div>
                <input
                  value={form.seoDescription}
                  onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                  placeholder="SEO Meta Description"
                  className="w-full px-3 py-2 bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg text-white text-xs"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 text-xs border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Work'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {pickerTarget && (
        <MediaPickerModal
          media={media}
          defaultCategory="Projects"
          authFetch={authFetch}
          onUploaded={(newMedia) => onMediaChange(newMedia)}
          onSelect={(url) => {
            if (pickerTarget === 'cover') setForm((f) => ({ ...f, coverImage: url }));
            if (pickerTarget === 'og') setForm((f) => ({ ...f, ogImage: url }));
            if (pickerTarget === 'video') {
              setForm((f) => ({
                ...f,
                videoUrl: url,
                coverImage: f.coverImage ? f.coverImage : url,
              }));
            }
            if (pickerTarget === 'gallery')
              setForm((f) => ({
                ...f,
                galleryImages: f.galleryImages.includes(url) ? f.galleryImages : [...f.galleryImages, url],
              }));
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}
    </div>
  );
}
