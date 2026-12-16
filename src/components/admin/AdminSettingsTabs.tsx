import { useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Image as ImageIcon } from 'lucide-react';
import type {
  AdminAccountInfo,
  AppearanceSettings,
  MediaItem,
  NavigationItem,
  SeoSettings,
  SiteSettings,
  SocialLinks,
} from '../../types/portfolio';
import { APPEARANCE_PRESETS } from '../../utils/appearance';
import { MediaPickerModal } from './MediaPickerModal';

// ==================== SOCIAL LINKS TAB ====================
export function AdminSocialTab({
  settings,
  onSettingsChange,
  authFetch,
}: {
  settings: SiteSettings;
  onSettingsChange: (s: SiteSettings) => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [links, setLinks] = useState<SocialLinks>(settings.socialLinks);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const res = await authFetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ socialLinks: links }),
    });
    if (res.ok) {
      const data = await res.json();
      onSettingsChange(data.settings);
      setSaved(true);
    }
  };

  const fields: Array<{ key: keyof SocialLinks; label: string; placeholder: string }> = [
    { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/shamir.vk' },
    { key: 'behance', label: 'Behance', placeholder: 'https://behance.net/shamirvk' },
    { key: 'dribbble', label: 'Dribbble', placeholder: 'https://dribbble.com/shamirvk' },
    { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/shamirvk' },
    { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@shamirvk' },
    { key: 'pinterest', label: 'Pinterest', placeholder: 'https://pinterest.com/shamirvk' },
    { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/shamirvk' },
    { key: 'other', label: 'Other Link', placeholder: 'https://...' },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 text-sm max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Social Links</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">Only networks with a valid URL appear on the public website.</p>
        </div>
        <button type="submit" className="px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer">
          Save Links
        </button>
      </div>

      {saved && <div className="p-3 text-xs bg-[#00F6AC]/10 border border-[#00F6AC]/45 text-[#00F6AC] rounded-lg">Social links saved.</div>}

      <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-4">
        {fields.map((f) => (
          <div key={f.key}>
            <label className="block text-xs text-[#8A8A8A] mb-1">{f.label}</label>
            <input
              value={links[f.key]}
              onChange={(e) => setLinks({ ...links, [f.key]: e.target.value })}
              placeholder={f.placeholder}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            />
          </div>
        ))}
      </div>
    </form>
  );
}

// ==================== SITE SETTINGS TAB ====================
export function AdminSiteSettingsTab({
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
    siteName: settings.siteName,
    tagline: settings.tagline,
    logoMark: settings.logoMark,
    logoUrl: settings.logoUrl,
    faviconUrl: settings.faviconUrl,
    email: settings.email,
    phone: settings.phone,
    location: settings.location,
    footerText: settings.footerText,
    maintenanceMode: settings.maintenanceMode,
    maintenanceMessage: settings.maintenanceMessage,
  });
  const [pickerTarget, setPickerTarget] = useState<'logo' | 'favicon' | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const res = await authFetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      const data = await res.json();
      onSettingsChange(data.settings);
      setSaved(true);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 text-sm max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Site Settings</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">Configure branding, contact details, logo, favicon, and footer copy.</p>
        </div>
        <button type="submit" className="px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer">
          Save Settings
        </button>
      </div>

      {saved && <div className="p-3 text-xs bg-[#00F6AC]/10 border border-[#00F6AC]/45 text-[#00F6AC] rounded-lg">Site settings saved.</div>}

      <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Website Name</label>
            <input required value={form.siteName} onChange={(e) => setForm({ ...form, siteName: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Footer Monogram Mark</label>
            <input value={form.logoMark} maxLength={4} onChange={(e) => setForm({ ...form, logoMark: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#8A8A8A] mb-1">Tagline</label>
          <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Email</label>
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Phone</label>
            <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Location</label>
            <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Custom Logo URL (optional)</label>
            <div className="flex gap-2">
              <input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
              <button type="button" onClick={() => setPickerTarget('logo')} className="px-3 py-2 border border-[#1E1E1E] rounded-lg text-white cursor-pointer">
                <ImageIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Favicon URL (optional)</label>
            <div className="flex gap-2">
              <input value={form.faviconUrl} onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })} className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
              <button type="button" onClick={() => setPickerTarget('favicon')} className="px-3 py-2 border border-[#1E1E1E] rounded-lg text-white cursor-pointer">
                <ImageIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#8A8A8A] mb-1">Footer Text</label>
          <textarea rows={2} value={form.footerText} onChange={(e) => setForm({ ...form, footerText: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>

        <div className="pt-4 border-t border-[#1E1E1E] space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white">Maintenance Mode</p>
              <p className="text-xs text-[#8A8A8A]">Temporarily show a curated maintenance notice to public visitors while keeping Admin open.</p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.maintenanceMode}
                onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
                className="accent-[#00F6AC] w-4 h-4"
              />
              <span className="text-xs font-medium text-white">{form.maintenanceMode ? 'Active' : 'Off'}</span>
            </label>
          </div>
          {form.maintenanceMode && (
            <div>
              <label className="block text-xs text-[#8A8A8A] mb-1">Maintenance Message</label>
              <textarea
                rows={2}
                value={form.maintenanceMessage}
                onChange={(e) => setForm({ ...form, maintenanceMessage: e.target.value })}
                className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
              />
            </div>
          )}
        </div>
      </div>

      {pickerTarget && (
        <MediaPickerModal
          media={media}
          defaultCategory="Other"
          authFetch={authFetch}
          onUploaded={onMediaChange}
          onSelect={(url) => {
            if (pickerTarget === 'logo') setForm((f) => ({ ...f, logoUrl: url }));
            if (pickerTarget === 'favicon') setForm((f) => ({ ...f, faviconUrl: url }));
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}
    </form>
  );
}

// ==================== APPEARANCE CONTROL TAB ====================
export function AdminAppearanceTab({
  settings,
  onSettingsChange,
  authFetch,
}: {
  settings: SiteSettings;
  onSettingsChange: (s: SiteSettings) => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [app, setApp] = useState<AppearanceSettings>(settings.appearance);
  const [saved, setSaved] = useState(false);

  const applyPreset = (key: AppearanceSettings['preset']) => {
    setApp(APPEARANCE_PRESETS[key].settings);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const res = await authFetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appearance: app }),
    });
    if (res.ok) {
      const data = await res.json();
      onSettingsChange(data.settings);
      setSaved(true);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 text-sm max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Appearance</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">Select a curated visual preset or fine-tune palette and corner geometry.</p>
        </div>
        <button type="submit" className="px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer">
          Apply Appearance
        </button>
      </div>

      {saved && <div className="p-3 text-xs bg-[#00F6AC]/10 border border-[#00F6AC]/45 text-[#00F6AC] rounded-lg">Appearance updated across the live site.</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(Object.keys(APPEARANCE_PRESETS) as Array<AppearanceSettings['preset']>).map((key) => {
          const preset = APPEARANCE_PRESETS[key];
          const active = app.preset === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={`p-4 text-left border rounded-xl transition-colors cursor-pointer ${
                active ? 'border-[#00F6AC] bg-[#141414]' : 'border-[#1E1E1E] bg-[#0B0B0B] hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-white">{preset.label}</span>
                <span
                  className="w-5 h-5 rounded-full border border-white/20"
                  style={{ backgroundColor: preset.settings.accentColor }}
                />
              </div>
              <p className="text-xs text-[#8A8A8A]">{preset.description}</p>
            </button>
          );
        })}
      </div>

      <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1.5">Accent Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={app.accentColor}
                onChange={(e) => setApp({ ...app, accentColor: e.target.value })}
                className="w-10 h-9 rounded bg-transparent border border-[#1E1E1E] cursor-pointer"
              />
              <input
                value={app.accentColor}
                onChange={(e) => setApp({ ...app, accentColor: e.target.value })}
                className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white font-mono-tabular text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1.5">Background Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={app.backgroundColor}
                onChange={(e) => setApp({ ...app, backgroundColor: e.target.value })}
                className="w-10 h-9 rounded bg-transparent border border-[#1E1E1E] cursor-pointer"
              />
              <input
                value={app.backgroundColor}
                onChange={(e) => setApp({ ...app, backgroundColor: e.target.value })}
                className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white font-mono-tabular text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1.5">Text Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={app.textColor}
                onChange={(e) => setApp({ ...app, textColor: e.target.value })}
                className="w-10 h-9 rounded bg-transparent border border-[#1E1E1E] cursor-pointer"
              />
              <input
                value={app.textColor}
                onChange={(e) => setApp({ ...app, textColor: e.target.value })}
                className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white font-mono-tabular text-xs"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Theme Mode</label>
            <select
              value={app.mode}
              onChange={(e) => setApp({ ...app, mode: e.target.value as 'dark' | 'light' })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            >
              <option value="dark">Dark Luxury</option>
              <option value="light">Editorial Light</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Button Style</label>
            <select
              value={app.buttonStyle}
              onChange={(e) => setApp({ ...app, buttonStyle: e.target.value as AppearanceSettings['buttonStyle'] })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            >
              <option value="sharp">Sharp</option>
              <option value="rounded">Rounded</option>
              <option value="pill">Pill</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Card Border Radius</label>
            <select
              value={app.borderRadius}
              onChange={(e) => setApp({ ...app, borderRadius: e.target.value as AppearanceSettings['borderRadius'] })}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            >
              <option value="none">None (0px)</option>
              <option value="sm">Subtle (6px)</option>
              <option value="md">Balanced (12px)</option>
              <option value="lg">Soft (18px)</option>
            </select>
          </div>
        </div>
      </div>
    </form>
  );
}

// ==================== SEO CONTROL TAB ====================
export function AdminSeoTab({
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
  const [seo, setSeo] = useState<SeoSettings>(settings.seo);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const res = await authFetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seo }),
    });
    if (res.ok) {
      const data = await res.json();
      onSettingsChange(data.settings);
      setSaved(true);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 text-sm max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">SEO Settings</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">Manage search metadata, OpenGraph social cards, robots.txt, and sitemap.xml.</p>
        </div>
        <button type="submit" className="px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer">
          Save SEO
        </button>
      </div>

      {saved && <div className="p-3 text-xs bg-[#00F6AC]/10 border border-[#00F6AC]/45 text-[#00F6AC] rounded-lg">SEO metadata updated.</div>}

      <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4">
        <div>
          <label className="block text-xs text-[#8A8A8A] mb-1">SEO Title</label>
          <input required value={seo.title} onChange={(e) => setSeo({ ...seo, title: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>
        <div>
          <label className="block text-xs text-[#8A8A8A] mb-1">Meta Description</label>
          <textarea rows={2} value={seo.description} onChange={(e) => setSeo({ ...seo, description: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>
        <div>
          <label className="block text-xs text-[#8A8A8A] mb-1">Keywords</label>
          <input value={seo.keywords} onChange={(e) => setSeo({ ...seo, keywords: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
        </div>

        <div className="pt-3 border-t border-[#1E1E1E] space-y-4">
          <p className="text-xs font-medium text-[#00F6AC]">OpenGraph Social Sharing</p>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">OG Title</label>
            <input value={seo.ogTitle} onChange={(e) => setSeo({ ...seo, ogTitle: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">OG Description</label>
            <textarea rows={2} value={seo.ogDescription} onChange={(e) => setSeo({ ...seo, ogDescription: e.target.value })} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">OG Image URL</label>
            <div className="flex gap-2">
              <input value={seo.ogImage} onChange={(e) => setSeo({ ...seo, ogImage: e.target.value })} className="flex-1 px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
              <button type="button" onClick={() => setPickerOpen(true)} className="px-3 py-2 border border-[#1E1E1E] rounded-lg text-white cursor-pointer">
                <ImageIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-white">Generated Search Engine Files</p>
          <p className="text-xs text-[#8A8A8A]">Automatically reflects published projects and live routes.</p>
        </div>
        <div className="flex items-center gap-3">
          <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white hover:border-[#00F6AC]">
            <span>robots.txt</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white hover:border-[#00F6AC]">
            <span>sitemap.xml</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {pickerOpen && (
        <MediaPickerModal
          media={media}
          defaultCategory="Other"
          authFetch={authFetch}
          onUploaded={onMediaChange}
          onSelect={(url) => {
            setSeo((s) => ({ ...s, ogImage: url }));
            setPickerOpen(false);
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </form>
  );
}

// ==================== ADMIN ACCOUNT TAB ====================
export function AdminAccountTab({
  account,
  onAccountChange,
  authFetch,
}: {
  account: AdminAccountInfo;
  onAccountChange: (a: AdminAccountInfo) => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [displayName, setDisplayName] = useState(account.displayName);
  const [email, setEmail] = useState(account.email);
  const [username, setUsername] = useState(account.username);
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(account.sessionTimeoutMinutes);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);

    const payload: Record<string, unknown> = {
      displayName,
      email,
      username,
      sessionTimeoutMinutes,
    };
    if (newPassword.trim()) {
      payload.currentPassword = currentPassword;
      payload.newPassword = newPassword;
    }

    const res = await authFetch('/api/admin/account', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not update account.');
    } else {
      onAccountChange(data.account);
      setCurrentPassword('');
      setNewPassword('');
      setMsg('Admin account settings updated.');
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 text-sm max-w-2xl">
      <div>
        <h2 className="text-xl font-semibold text-white">Admin Account</h2>
        <p className="text-xs text-[#8A8A8A] mt-0.5">Manage credentials, display name, and session inactivity timeout.</p>
      </div>

      {msg && <div className="p-3 text-xs bg-[#00F6AC]/10 border border-[#00F6AC]/45 text-[#00F6AC] rounded-lg">{msg}</div>}
      {err && <div className="p-3 text-xs bg-[#141414] border border-[#FFFFFF]/30 text-[#FFFFFF] rounded-lg">{err}</div>}

      <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Display Name</label>
            <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Username</label>
            <input required value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Email</label>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-xs text-[#8A8A8A] mb-1">Session Timeout (minutes)</label>
            <input
              type="number"
              min={5}
              max={1440}
              value={sessionTimeoutMinutes}
              onChange={(e) => setSessionTimeoutMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white font-mono-tabular"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#1E1E1E] space-y-3">
          <p className="text-xs font-medium text-[#00F6AC]">Change Password (optional)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current Password"
              className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            />
            <input
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 8 chars)"
              className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white"
            />
          </div>
        </div>

        <button type="submit" className="px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer">
          Save Account Settings
        </button>
      </div>
    </form>
  );
}

// ==================== NAVIGATION TAB ====================
export function AdminNavigationTab({
  settings,
  onSettingsChange,
  authFetch,
}: {
  settings: SiteSettings;
  onSettingsChange: (s: SiteSettings) => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [items, setItems] = useState<NavigationItem[]>(settings.navigationItems || []);
  const [saved, setSaved] = useState(false);

  const move = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(next, 0, moved);
    setItems(copy);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const res = await authFetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ navigationItems: items }),
    });
    if (res.ok) {
      const data = await res.json();
      onSettingsChange(data.settings);
      setSaved(true);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 text-sm max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Navigation</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">
            Rename, reorder, or hide header and footer navigation links.
          </p>
        </div>
        <button type="submit" className="px-5 py-2.5 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer">
          Save Navigation
        </button>
      </div>

      {saved && (
        <div className="p-3 text-xs bg-[#00F6AC]/10 border border-[#00F6AC]/45 text-[#00F6AC] rounded-lg">
          Navigation updated across the public header and footer.
        </div>
      )}

      <div className="space-y-2.5">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className="p-4 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex flex-1 items-center gap-3">
              <input
                required
                value={item.label}
                onChange={(e) => {
                  const copy = [...items];
                  copy[idx] = { ...copy[idx], label: e.target.value };
                  setItems(copy);
                }}
                className="px-3 py-2 bg-[#020202] border border-[#1E1E1E] rounded-lg text-white text-sm w-44"
              />
              <span className="font-mono-tabular text-xs text-[#8A8A8A]">#{item.sectionId}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const copy = [...items];
                  copy[idx] = { ...copy[idx], visible: !copy[idx].visible };
                  setItems(copy);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs border rounded-lg cursor-pointer ${
                  item.visible
                    ? 'border-[#00F6AC]/45 text-[#00F6AC] bg-[#00F6AC]/10'
                    : 'border-[#1E1E1E] text-[#8A8A8A]'
                }`}
              >
                {item.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{item.visible ? 'Visible' : 'Hidden'}</span>
              </button>
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === items.length - 1}
                onClick={() => move(idx, 1)}
                className="p-2 border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </form>
  );
}
