import { useState } from 'react';
import { Check, Copy, Eye, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import type { MediaCategory, MediaItem } from '../../types/portfolio';
import { optimizeImageFile } from '../../utils/appearance';
import { ProjectVisual } from '../ProjectVisual';

export function AdminMediaTab({
  media,
  onChange,
  authFetch,
}: {
  media: MediaItem[];
  onChange: (items: MediaItem[]) => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [filter, setFilter] = useState<'All' | MediaCategory>('All');
  const [uploadCat, setUploadCat] = useState<MediaCategory>('Projects');
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);

  const filtered = filter === 'All' ? media : media.filter((m) => m.category === filter);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      let totalSaved = 0;
      let lastMedia = media;
      for (const rawFile of Array.from(files)) {
        const opt = await optimizeImageFile(rawFile);
        totalSaved += Math.max(0, opt.originalSize - opt.optimizedSize);

        const fd = new FormData();
        fd.append('image', opt.file);
        fd.append('category', uploadCat);
        fd.append('altText', rawFile.name.replace(/\.[^.]+$/, ''));
        if (opt.width) fd.append('width', String(opt.width));
        if (opt.height) fd.append('height', String(opt.height));

        const res = await authFetch('/api/admin/media/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || 'Upload failed.');
        } else {
          lastMedia = data.media;
        }
      }
      onChange(lastMedia);
      setStatusMsg(
        totalSaved > 1024
          ? `Uploaded & auto-optimized (${Math.round(totalSaved / 1024)} KB saved).`
          : 'Image uploaded to Media Library.',
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleReplace = async (id: string, file: File) => {
    setErrorMsg(null);
    const opt = await optimizeImageFile(file);
    const fd = new FormData();
    fd.append('image', opt.file);
    const res = await authFetch(`/api/admin/media/${id}/replace`, { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Replace failed.');
    } else {
      onChange(data.media);
      setStatusMsg('Image replaced.');
    }
  };

  const handleDelete = async (id: string) => {
    const res = await authFetch(`/api/admin/media/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      onChange(data.media);
    }
  };

  const copyUrl = async (item: MediaItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">Media Library</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">
            Upload, organize, optimize, replace, preview, and copy image URLs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={uploadCat}
            onChange={(e) => setUploadCat(e.target.value as MediaCategory)}
            className="px-3 py-2 text-xs bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg text-white"
          >
            <option value="Projects">Folder: Projects</option>
            <option value="Profile">Folder: Profile</option>
            <option value="Services">Folder: Services</option>
            <option value="Other">Folder: Other</option>
          </select>

          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer hover:opacity-90">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Optimizing...' : 'Upload Images'}</span>
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={handleUpload}
            />
          </label>
        </div>
      </div>

      {statusMsg && <div className="p-3 text-xs bg-[#00F6AC]/10 border border-[#00F6AC]/45 text-[#00F6AC] rounded-lg">{statusMsg}</div>}
      {errorMsg && <div className="p-3 text-xs bg-[#141414] border border-[#FFFFFF]/30 text-[#FFFFFF] rounded-lg">{errorMsg}</div>}

      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg w-fit">
        {(['All', 'Projects', 'Profile', 'Services', 'Other'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              filter === cat ? 'bg-[#00F6AC] text-[#020202]' : 'text-[#8A8A8A] hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => (
          <div key={item.id} className="border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl overflow-hidden flex flex-col">
            <div className="relative aspect-[4/3] bg-[#020202]">
              <ProjectVisual src={item.url} alt={item.altText || item.originalName} title={item.originalName} />
            </div>

            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-white truncate">{item.originalName}</p>
                <p className="text-[11px] text-[#8A8A8A] font-mono-tabular mt-0.5">
                  {item.category} · {Math.round(item.sizeBytes / 1024)} KB
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] border border-[#1E1E1E] rounded-md text-white hover:border-[#00F6AC] cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span>Preview</span>
                </button>

                <button
                  type="button"
                  onClick={() => copyUrl(item)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] border border-[#1E1E1E] rounded-md text-white hover:border-[#00F6AC] cursor-pointer"
                >
                  {copiedId === item.id ? <Check className="w-3 h-3 text-[#00F6AC]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedId === item.id ? 'Copied' : 'Copy URL'}</span>
                </button>

                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] border border-[#1E1E1E] rounded-md text-white hover:border-[#00F6AC] cursor-pointer">
                  <RefreshCw className="w-3 h-3" />
                  <span>Replace</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleReplace(item.id, f);
                    }}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] border border-[#1E1E1E] rounded-md text-[#8A8A8A] hover:text-[#FFFFFF] hover:border-[#FFFFFF]/40 cursor-pointer ml-auto"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="max-w-3xl w-full bg-[#0B0B0B] border border-[#1E1E1E] rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 border-b border-[#1E1E1E] flex items-center justify-between">
              <span className="text-xs font-medium text-white truncate">{previewItem.originalName}</span>
              <button type="button" onClick={() => setPreviewItem(null)} className="text-[#8A8A8A] hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-[16/10] bg-black">
              <ProjectVisual src={previewItem.url} alt={previewItem.altText} title={previewItem.originalName} className="object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
