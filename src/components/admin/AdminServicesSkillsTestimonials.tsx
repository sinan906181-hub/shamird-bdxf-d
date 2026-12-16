import { useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Trash2 } from 'lucide-react';
import type {
  MediaItem,
  PublishStatus,
  ServiceItem,
  SkillItem,
  TestimonialItem,
} from '../../types/portfolio';
import { AVAILABLE_ICONS, DynamicIcon } from '../DynamicIcon';
import { MediaPickerModal } from './MediaPickerModal';

// ==================== SERVICES MANAGER ====================
export function AdminServicesTab({
  services,
  onChange,
  onStatsRefresh,
  authFetch,
}: {
  services: ServiceItem[];
  onChange: (items: ServiceItem[]) => void;
  onStatsRefresh: () => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [form, setForm] = useState({
    number: '07',
    title: '',
    description: '',
    icon: 'Layers',
    learnMoreUrl: '#contact',
    status: 'published' as PublishStatus,
  });
  const [saving, setSaving] = useState(false);

  const startNew = () => {
    setEditing(null);
    setForm({
      number: String(services.length + 1).padStart(2, '0'),
      title: '',
      description: '',
      icon: 'Layers',
      learnMoreUrl: '#contact',
      status: 'published',
    });
  };

  const startEdit = (s: ServiceItem) => {
    setEditing(s);
    setForm({
      number: s.number,
      title: s.title,
      description: s.description,
      icon: s.icon,
      learnMoreUrl: s.learnMoreUrl,
      status: s.status,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch(editing ? `/api/admin/services/${editing.id}` : '/api/admin/services', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const data = await res.json();
        onChange(data.services);
        onStatsRefresh();
        startNew();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await authFetch(`/api/admin/services/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      onChange(data.services);
      onStatsRefresh();
    }
  };

  const handleStatus = async (s: ServiceItem, status: PublishStatus) => {
    const res = await authFetch(`/api/admin/services/${s.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...s, status }),
    });
    if (res.ok) {
      const data = await res.json();
      onChange(data.services);
      onStatsRefresh();
    }
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= services.length) return;
    const copy = [...services];
    const [moved] = copy.splice(idx, 1);
    copy.splice(next, 0, moved);
    onChange(copy);
    await authFetch('/api/admin/services/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: copy.map((s) => s.id) }),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Services</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">Manage service offerings, icons, order, and publishing status.</p>
        </div>
        {editing && (
          <button
            type="button"
            onClick={startNew}
            className="px-3.5 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white hover:border-[#00F6AC] cursor-pointer"
          >
            + Add New Instead
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-5 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4 text-sm">
        <p className="text-xs font-medium text-[#00F6AC]">{editing ? `Editing: ${editing.title}` : 'Add New Service'}</p>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Number</label>
            <input
              required
              value={form.number}
              onChange={(e) => setForm({ ...form, number: e.target.value })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white font-mono-tabular"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#8A8A8A] mb-1">Service Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Icon</label>
            <select
              value={form.icon}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            >
              {AVAILABLE_ICONS.map((ic) => (
                <option key={ic} value={ic}>
                  {ic}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#8A8A8A] mb-1">Description</label>
            <input
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as PublishStatus })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1">
            <label className="block text-xs text-[#8A8A8A] mb-1">Learn More URL</label>
            <input
              value={form.learnMoreUrl}
              onChange={(e) => setForm({ ...form, learnMoreUrl: e.target.value })}
              placeholder="#contact or https://..."
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Saving...' : editing ? 'Update Service' : 'Add Service'}</span>
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {services.map((s, idx) => (
          <div
            key={s.id}
            className="p-4 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg border border-[#1E1E1E] flex items-center justify-center text-[#00F6AC] shrink-0">
                <DynamicIcon name={s.icon} className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-xs text-[#8A8A8A]">{s.number}</span>
                  <h3 className="text-sm font-semibold text-white">{s.title}</h3>
                  <span className="text-[11px] capitalize text-[#8A8A8A]">· {s.status}</span>
                </div>
                <p className="text-xs text-[#8A8A8A] mt-0.5">{s.description}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleStatus(s, s.status === 'published' ? 'draft' : 'published')}
                className="px-2.5 py-1.5 text-xs border border-[#1E1E1E] rounded-lg text-white/85 hover:border-[#00F6AC] cursor-pointer"
              >
                {s.status === 'published' ? 'Unpublish' : 'Publish'}
              </button>
              <button
                type="button"
                onClick={() => handleStatus(s, s.status === 'archived' ? 'published' : 'archived')}
                className="px-2.5 py-1.5 text-xs border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white cursor-pointer"
              >
                {s.status === 'archived' ? 'Restore' : 'Archive'}
              </button>
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => handleMove(idx, -1)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === services.length - 1}
                onClick={() => handleMove(idx, 1)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => startEdit(s)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(s.id)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-[#FFFFFF] hover:border-[#FFFFFF]/40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==================== SKILLS MANAGER ====================
export function AdminSkillsTab({
  skills,
  onChange,
  onStatsRefresh,
  authFetch,
}: {
  skills: SkillItem[];
  onChange: (items: SkillItem[]) => void;
  onStatsRefresh: () => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [editing, setEditing] = useState<SkillItem | null>(null);
  const [form, setForm] = useState({
    name: '',
    percentage: 90,
    icon: 'Layers',
    category: 'Design & Imaging',
    status: 'published' as PublishStatus,
  });

  const resetForm = () => {
    setEditing(null);
    setForm({ name: '', percentage: 90, icon: 'Layers', category: 'Design & Imaging', status: 'published' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch(editing ? `/api/admin/skills/${editing.id}` : '/api/admin/skills', {
      method: editing ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      const data = await res.json();
      onChange(data.skills);
      onStatsRefresh();
      resetForm();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await authFetch(`/api/admin/skills/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      onChange(data.skills);
      onStatsRefresh();
    }
  };

  const handleStatus = async (sk: SkillItem, status: PublishStatus) => {
    const res = await authFetch(`/api/admin/skills/${sk.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...sk, status }),
    });
    if (res.ok) {
      const data = await res.json();
      onChange(data.skills);
      onStatsRefresh();
    }
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= skills.length) return;
    const copy = [...skills];
    const [moved] = copy.splice(idx, 1);
    copy.splice(next, 0, moved);
    onChange(copy);
    await authFetch('/api/admin/skills/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: copy.map((s) => s.id) }),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Skills</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">Edit skill percentages, categories, icons, and display order.</p>
        </div>
        {editing && (
          <button
            type="button"
            onClick={resetForm}
            className="px-3.5 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white cursor-pointer"
          >
            Cancel Edit
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-5 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#8A8A8A] mb-1">Skill Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Adobe Photoshop"
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Category</label>
            <input
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Icon</label>
            <select
              value={form.icon}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            >
              {AVAILABLE_ICONS.map((ic) => (
                <option key={ic} value={ic}>
                  {ic}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">
              Percentage ({form.percentage}%)
            </label>
            <input
              type="range"
              min={1}
              max={100}
              value={form.percentage}
              onChange={(e) => setForm({ ...form, percentage: Number(e.target.value) })}
              className="w-full accent-[#00F6AC]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as PublishStatus })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg hover:opacity-90 cursor-pointer"
          >
            {editing ? 'Update Skill' : 'Add Skill'}
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {skills.map((sk, idx) => (
          <div
            key={sk.id}
            className="p-4 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3 min-w-0">
              <DynamicIcon name={sk.icon} className="w-4 h-4 text-[#00F6AC] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  {sk.name} <span className="font-mono-tabular text-[#00F6AC] ml-2">{sk.percentage}%</span>
                </p>
                <p className="text-xs text-[#8A8A8A]">
                  {sk.category} · <span className="capitalize">{sk.status}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleStatus(sk, sk.status === 'published' ? 'draft' : 'published')}
                className="px-2.5 py-1.5 text-xs border border-[#1E1E1E] rounded-lg text-white/85 hover:border-[#00F6AC] cursor-pointer"
              >
                {sk.status === 'published' ? 'Unpublish' : 'Publish'}
              </button>
              <button
                type="button"
                onClick={() => handleStatus(sk, sk.status === 'archived' ? 'published' : 'archived')}
                className="px-2.5 py-1.5 text-xs border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white cursor-pointer"
              >
                {sk.status === 'archived' ? 'Restore' : 'Archive'}
              </button>
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => handleMove(idx, -1)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === skills.length - 1}
                onClick={() => handleMove(idx, 1)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(sk);
                  setForm({
                    name: sk.name,
                    percentage: sk.percentage,
                    icon: sk.icon,
                    category: sk.category,
                    status: sk.status,
                  });
                }}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(sk.id)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-[#FFFFFF] hover:border-[#FFFFFF]/40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==================== TESTIMONIALS MANAGER ====================
export function AdminTestimonialsTab({
  testimonials,
  media,
  onChange,
  onMediaChange,
  onStatsRefresh,
  authFetch,
}: {
  testimonials: TestimonialItem[];
  media: MediaItem[];
  onChange: (items: TestimonialItem[]) => void;
  onMediaChange: (items: MediaItem[]) => void;
  onStatsRefresh: () => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [editing, setEditing] = useState<TestimonialItem | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [form, setForm] = useState({
    clientName: '',
    role: '',
    company: '',
    testimonial: '',
    avatarInitial: '',
    avatarUrl: '',
    status: 'published' as PublishStatus,
  });

  const resetForm = () => {
    setEditing(null);
    setForm({
      clientName: '',
      role: '',
      company: '',
      testimonial: '',
      avatarInitial: '',
      avatarUrl: '',
      status: 'published',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch(
      editing ? `/api/admin/testimonials/${editing.id}` : '/api/admin/testimonials',
      {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      },
    );
    if (res.ok) {
      const data = await res.json();
      onChange(data.testimonials);
      onStatsRefresh();
      resetForm();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await authFetch(`/api/admin/testimonials/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      onChange(data.testimonials);
      onStatsRefresh();
    }
  };

  const handleStatus = async (t: TestimonialItem, status: PublishStatus) => {
    const res = await authFetch(`/api/admin/testimonials/${t.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...t, status }),
    });
    if (res.ok) {
      const data = await res.json();
      onChange(data.testimonials);
      onStatsRefresh();
    }
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= testimonials.length) return;
    const copy = [...testimonials];
    const [moved] = copy.splice(idx, 1);
    copy.splice(next, 0, moved);
    onChange(copy);
    await authFetch('/api/admin/testimonials/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: copy.map((t) => t.id) }),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Testimonials</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">Add, edit, reorder, or unpublish client reviews.</p>
        </div>
        {editing && (
          <button
            type="button"
            onClick={resetForm}
            className="px-3.5 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white cursor-pointer"
          >
            Cancel Edit
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-5 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            required
            placeholder="Client Name"
            value={form.clientName}
            onChange={(e) => setForm({ ...form, clientName: e.target.value })}
            className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
          />
          <input
            required
            placeholder="Role (e.g. Founder)"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
          />
          <input
            required
            placeholder="Company"
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
          />
        </div>

        <textarea
          required
          rows={3}
          placeholder="Client quote..."
          value={form.testimonial}
          onChange={(e) => setForm({ ...form, testimonial: e.target.value })}
          className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
        />

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
          <input
            placeholder="Initials (e.g. MT)"
            maxLength={4}
            value={form.avatarInitial}
            onChange={(e) => setForm({ ...form, avatarInitial: e.target.value })}
            className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
          />
          <div className="sm:col-span-2 flex gap-2">
            <input
              placeholder="Avatar URL (optional)"
              value={form.avatarUrl}
              onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })}
              className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            />
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="px-3 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white cursor-pointer"
            >
              Pick
            </button>
          </div>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as PublishStatus })}
            className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg hover:opacity-90 cursor-pointer"
        >
          {editing ? 'Update Testimonial' : 'Add Testimonial'}
        </button>
      </form>

      <div className="space-y-3">
        {testimonials.map((t, idx) => (
          <div
            key={t.id}
            className="p-4 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <p className="text-sm font-semibold text-white">
                {t.clientName}{' '}
                <span className="text-xs font-normal text-[#8A8A8A]">
                  · {t.role}, {t.company} · <span className="capitalize">{t.status}</span>
                </span>
              </p>
              <p className="text-xs text-white/80 mt-1">“{t.testimonial}”</p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleStatus(t, t.status === 'published' ? 'draft' : 'published')}
                className="px-2.5 py-1.5 text-xs border border-[#1E1E1E] rounded-lg text-white/85 hover:border-[#00F6AC] cursor-pointer"
              >
                {t.status === 'published' ? 'Unpublish' : 'Publish'}
              </button>
              <button
                type="button"
                onClick={() => handleStatus(t, t.status === 'archived' ? 'published' : 'archived')}
                className="px-2.5 py-1.5 text-xs border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white cursor-pointer"
              >
                {t.status === 'archived' ? 'Restore' : 'Archive'}
              </button>
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => handleMove(idx, -1)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === testimonials.length - 1}
                onClick={() => handleMove(idx, 1)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(t);
                  setForm({
                    clientName: t.clientName,
                    role: t.role,
                    company: t.company,
                    testimonial: t.testimonial,
                    avatarInitial: t.avatarInitial,
                    avatarUrl: t.avatarUrl,
                    status: t.status,
                  });
                }}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(t.id)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-[#FFFFFF] hover:border-[#FFFFFF]/40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {pickerOpen && (
        <MediaPickerModal
          media={media}
          defaultCategory="Profile"
          authFetch={authFetch}
          onUploaded={onMediaChange}
          onSelect={(url) => {
            setForm((f) => ({ ...f, avatarUrl: url }));
            setPickerOpen(false);
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
