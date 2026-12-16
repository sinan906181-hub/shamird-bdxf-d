import { useState } from 'react';
import { ArrowDown, ArrowUp, Download, Edit3, FileText, Image as ImageIcon, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import type { MediaItem, PublishStatus, ResumeEntry, SiteSettings } from '../../types/portfolio';
import { MediaPickerModal } from './MediaPickerModal';

// ==================== ABOUT & HERO EDITOR ====================
export function AdminAboutTab({
  settings,
  media,
  onSettingsChange,
  onMediaChange,
  authFetch,
}: {
  settings: SiteSettings;
  media: MediaItem[];
  onSettingsChange: (s: SiteSettings) => void;
  onMediaChange: (m: MediaItem[]) => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [form, setForm] = useState({
    heroBadge: settings.heroBadge,
    heroHeading: settings.heroHeading,
    heroRole: settings.heroRole,
    heroDescription: settings.heroDescription,
    heroTagsText: settings.heroTags.join(', '),
    heroLocation: settings.heroLocation,
    heroImage: settings.heroImage,
    heroStat1Value: settings.heroStat1Value,
    heroStat1Label: settings.heroStat1Label,
    heroStat2Value: settings.heroStat2Value,
    heroStat2Label: settings.heroStat2Label,
    heroPrimaryCta: settings.heroPrimaryCta,
    heroSecondaryCta: settings.heroSecondaryCta,
    heroSocialCta: settings.heroSocialCta,
    aboutHeading: settings.aboutHeading,
    aboutStatement: settings.aboutStatement,
    aboutBody1: settings.aboutBody1,
    aboutBody2: settings.aboutBody2,
    aboutToolsText: settings.aboutTools.join(', '),
    aboutImage: settings.aboutImage,
    aboutStats: settings.aboutStats,
  });

  const [pickerTarget, setPickerTarget] = useState<'hero' | 'about' | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    const res = await authFetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        heroBadge: form.heroBadge,
        heroHeading: form.heroHeading,
        heroRole: form.heroRole,
        heroDescription: form.heroDescription,
        heroTags: form.heroTagsText.split(',').map((t) => t.trim()).filter(Boolean),
        heroLocation: form.heroLocation,
        heroImage: form.heroImage,
        heroStat1Value: form.heroStat1Value,
        heroStat1Label: form.heroStat1Label,
        heroStat2Value: form.heroStat2Value,
        heroStat2Label: form.heroStat2Label,
        heroPrimaryCta: form.heroPrimaryCta,
        heroSecondaryCta: form.heroSecondaryCta,
        heroSocialCta: form.heroSocialCta,
        aboutHeading: form.aboutHeading,
        aboutStatement: form.aboutStatement,
        aboutBody1: form.aboutBody1,
        aboutBody2: form.aboutBody2,
        aboutTools: form.aboutToolsText.split(',').map((t) => t.trim()).filter(Boolean),
        aboutImage: form.aboutImage,
        aboutStats: form.aboutStats,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      onSettingsChange(data.settings);
      setSavedMsg('Hero & About content updated live.');
    }
    setSaving(false);
  };

  return (
    <form onSubmit={handleSave} className="space-y-8 text-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">Hero &amp; About Content</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">Edit headlines, portraits, bio copy, tools, and statistics.</p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg hover:opacity-90 cursor-pointer w-fit"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {savedMsg && <div className="p-3 text-xs bg-[#00F6AC]/10 border border-[#00F6AC]/45 text-[#00F6AC] rounded-lg">{savedMsg}</div>}

      {/* Hero Section Fields */}
      <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4">
        <h3 className="text-sm font-semibold text-[#00F6AC]">Hero Section</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Availability Badge</label>
            <input value={form.heroBadge} onChange={(e) => setForm({ ...form, heroBadge: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Location Text</label>
            <input value={form.heroLocation} onChange={(e) => setForm({ ...form, heroLocation: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Main Heading</label>
            <input value={form.heroHeading} onChange={(e) => setForm({ ...form, heroHeading: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Role Heading</label>
            <input value={form.heroRole} onChange={(e) => setForm({ ...form, heroRole: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#8A8A8A] mb-1">Hero Description</label>
          <textarea rows={2} value={form.heroDescription} onChange={(e) => setForm({ ...form, heroDescription: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Service Tags (comma separated)</label>
            <input value={form.heroTagsText} onChange={(e) => setForm({ ...form, heroTagsText: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Hero Portrait Image</label>
            <div className="flex gap-2">
              <input value={form.heroImage} onChange={(e) => setForm({ ...form, heroImage: e.target.value })} className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
              <button type="button" onClick={() => setPickerTarget('hero')} className="px-3 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white cursor-pointer">
                <ImageIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <input value={form.heroStat1Value} onChange={(e) => setForm({ ...form, heroStat1Value: e.target.value })} placeholder="5+" className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          <input value={form.heroStat1Label} onChange={(e) => setForm({ ...form, heroStat1Label: e.target.value })} placeholder="Years exp." className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          <input value={form.heroStat2Value} onChange={(e) => setForm({ ...form, heroStat2Value: e.target.value })} placeholder="50+" className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          <input value={form.heroStat2Label} onChange={(e) => setForm({ ...form, heroStat2Label: e.target.value })} placeholder="Projects" className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>
      </div>

      {/* About Section Fields */}
      <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4">
        <h3 className="text-sm font-semibold text-[#00F6AC]">About Section</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">About Heading</label>
            <input value={form.aboutHeading} onChange={(e) => setForm({ ...form, aboutHeading: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">About Portrait Image</label>
            <div className="flex gap-2">
              <input value={form.aboutImage} onChange={(e) => setForm({ ...form, aboutImage: e.target.value })} className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
              <button type="button" onClick={() => setPickerTarget('about')} className="px-3 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white cursor-pointer">
                <ImageIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#8A8A8A] mb-1">Main Statement</label>
          <input value={form.aboutStatement} onChange={(e) => setForm({ ...form, aboutStatement: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>
        <div>
          <label className="block text-xs text-[#8A8A8A] mb-1">Paragraph 1</label>
          <textarea rows={3} value={form.aboutBody1} onChange={(e) => setForm({ ...form, aboutBody1: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>
        <div>
          <label className="block text-xs text-[#8A8A8A] mb-1">Paragraph 2</label>
          <textarea rows={2} value={form.aboutBody2} onChange={(e) => setForm({ ...form, aboutBody2: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>
        <div>
          <label className="block text-xs text-[#8A8A8A] mb-1">Tools &amp; Skills (comma separated)</label>
          <input value={form.aboutToolsText} onChange={(e) => setForm({ ...form, aboutToolsText: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>

        <div className="space-y-2 pt-2">
          <p className="text-xs text-[#8A8A8A]">About Statistics</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {form.aboutStats.map((st, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  value={st.value}
                  onChange={(e) => {
                    const copy = [...form.aboutStats];
                    copy[idx] = { ...copy[idx], value: e.target.value };
                    setForm({ ...form, aboutStats: copy });
                  }}
                  className="w-24 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white font-mono-tabular"
                />
                <input
                  value={st.label}
                  onChange={(e) => {
                    const copy = [...form.aboutStats];
                    copy[idx] = { ...copy[idx], label: e.target.value };
                    setForm({ ...form, aboutStats: copy });
                  }}
                  className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {pickerTarget && (
        <MediaPickerModal
          media={media}
          defaultCategory="Profile"
          authFetch={authFetch}
          onUploaded={onMediaChange}
          onSelect={(url) => {
            if (pickerTarget === 'hero') setForm((f) => ({ ...f, heroImage: url }));
            if (pickerTarget === 'about') setForm((f) => ({ ...f, aboutImage: url }));
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}
    </form>
  );
}

// ==================== RESUME & CV MANAGER ====================
export function AdminResumeTab({
  settings,
  entries,
  onSettingsChange,
  onEntriesChange,
  authFetch,
}: {
  settings: SiteSettings;
  entries: ResumeEntry[];
  onSettingsChange: (s: SiteSettings) => void;
  onEntriesChange: (e: ResumeEntry[]) => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [editing, setEditing] = useState<ResumeEntry | null>(null);
  const [form, setForm] = useState({
    entryType: 'timeline' as 'timeline' | 'achievement',
    periodOrYear: '',
    title: '',
    organization: '',
    description: '',
    status: 'published' as PublishStatus,
  });
  const [cvMsg, setCvMsg] = useState<string | null>(null);
  const [cvErr, setCvErr] = useState<string | null>(null);

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvErr(null);
    setCvMsg(null);
    const fd = new FormData();
    fd.append('cv', file);
    const res = await authFetch('/api/admin/resume/cv', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) {
      setCvErr(data.error || 'CV upload failed.');
    } else {
      onSettingsChange(data.settings);
      setCvMsg('CV uploaded and active on the public site.');
    }
  };

  const handleCvDelete = async (restoreDefault = false) => {
    const res = await authFetch(`/api/admin/resume/cv${restoreDefault ? '?restore=default' : ''}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = await res.json();
      onSettingsChange(data.settings);
      setCvMsg(restoreDefault ? 'Default CV restored.' : 'CV removed.');
    }
  };

  const handleEntrySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch(
      editing ? `/api/admin/resume/entries/${editing.id}` : '/api/admin/resume/entries',
      {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      },
    );
    if (res.ok) {
      const data = await res.json();
      onEntriesChange(data.resumeEntries);
      setEditing(null);
      setForm({ entryType: 'timeline', periodOrYear: '', title: '', organization: '', description: '', status: 'published' });
    }
  };

  const handleDeleteEntry = async (id: string) => {
    const res = await authFetch(`/api/admin/resume/entries/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      onEntriesChange(data.resumeEntries);
    }
  };

  const handleMoveEntry = async (type: 'timeline' | 'achievement', idx: number, dir: -1 | 1) => {
    const group = entries.filter((e) => e.entryType === type);
    const other = entries.filter((e) => e.entryType !== type);
    const next = idx + dir;
    if (next < 0 || next >= group.length) return;
    const [moved] = group.splice(idx, 1);
    group.splice(next, 0, moved);
    const combined = [...group, ...other];
    onEntriesChange(combined);
    await authFetch('/api/admin/resume/entries/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: group.map((g) => g.id) }),
    });
  };

  return (
    <div className="space-y-8 text-sm">
      <div>
        <h2 className="text-xl font-semibold text-white">Resume &amp; CV</h2>
        <p className="text-xs text-[#8A8A8A] mt-0.5">Upload your latest PDF CV and manage timeline &amp; achievement entries.</p>
      </div>

      {/* CV File Control */}
      <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg border border-[#1E1E1E] flex items-center justify-center text-[#00F6AC]">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">
                {settings.cvFilename || 'No CV uploaded'}
              </p>
              <p className="text-xs text-[#8A8A8A]">
                {settings.cvUrl ? 'Active on public "Download Resume" & "Download Full CV" buttons' : 'Download buttons hidden until a PDF CV is uploaded.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {settings.cvUrl && (
              <a
                href={settings.cvUrl}
                download
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white hover:border-[#00F6AC]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            )}
            <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer hover:opacity-90">
              <Upload className="w-3.5 h-3.5" />
              <span>{settings.cvFilename ? 'Replace PDF CV' : 'Upload PDF CV'}</span>
              <input type="file" accept="application/pdf" className="hidden" onChange={handleCvUpload} />
            </label>
            {settings.cvFilename ? (
              <button
                type="button"
                onClick={() => handleCvDelete(false)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#1E1E1E] text-[#8A8A8A] hover:text-[#FFFFFF] hover:border-[#FFFFFF]/40 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleCvDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#1E1E1E] text-white rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Default PDF</span>
              </button>
            )}
          </div>
        </div>
        {cvErr && <p className="text-xs text-[#FFFFFF]">{cvErr}</p>}
        {cvMsg && <p className="text-xs text-[#00F6AC]">{cvMsg}</p>}
      </div>

      {/* Add / Edit Entry */}
      <form onSubmit={handleEntrySubmit} className="p-5 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-[#00F6AC]">{editing ? 'Edit Entry' : 'Add Timeline or Achievement Entry'}</p>
          {editing && (
            <button type="button" onClick={() => setEditing(null)} className="text-xs text-[#8A8A8A] hover:text-white cursor-pointer">
              Cancel
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={form.entryType}
            onChange={(e) => setForm({ ...form, entryType: e.target.value as 'timeline' | 'achievement' })}
            className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
          >
            <option value="timeline">Timeline Entry</option>
            <option value="achievement">Achievement</option>
          </select>
          <input
            required
            placeholder="Period / Year (e.g. 2023 — Now)"
            value={form.periodOrYear}
            onChange={(e) => setForm({ ...form, periodOrYear: e.target.value })}
            className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
          />
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as PublishStatus })}
            className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            required
            placeholder="Role / Award Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
          />
          <input
            required
            placeholder="Studio / Institution / Project"
            value={form.organization}
            onChange={(e) => setForm({ ...form, organization: e.target.value })}
            className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
          />
        </div>

        <input
          placeholder="Optional description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
        />

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{editing ? 'Update Entry' : 'Add Entry'}</span>
        </button>
      </form>

      {(['timeline', 'achievement'] as const).map((groupType) => {
        const list = entries.filter((e) => e.entryType === groupType);
        return (
          <div key={groupType} className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A8A8A]">
              {groupType === 'timeline' ? 'Timeline' : 'Achievements'}
            </h3>
            {list.map((item, idx) => (
              <div
                key={item.id}
                className="p-4 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-mono-tabular text-[#00F6AC]">{item.periodOrYear}</p>
                  <p className="text-sm font-semibold text-white">
                    {item.title} <span className="font-normal text-[#8A8A8A]">· {item.organization}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveEntry(groupType, idx, -1)}
                    className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === list.length - 1}
                    onClick={() => handleMoveEntry(groupType, idx, 1)}
                    className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(item);
                      setForm({
                        entryType: item.entryType,
                        periodOrYear: item.periodOrYear,
                        title: item.title,
                        organization: item.organization,
                        description: item.description,
                        status: item.status,
                      });
                    }}
                    className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteEntry(item.id)}
                    className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-[#FFFFFF] hover:border-[#FFFFFF]/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
