import { useState } from 'react';
import { Check, Upload, X } from 'lucide-react';
import type { MediaCategory, MediaItem } from '../../types/portfolio';
import { optimizeImageFile } from '../../utils/appearance';
import { ProjectVisual } from '../ProjectVisual';

interface MediaPickerModalProps {
  media: MediaItem[];
  defaultCategory?: MediaCategory;
  onSelect: (url: string) => void;
  onUploaded: (media: MediaItem[], url: string) => void;
  onClose: () => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

export function MediaPickerModal({
  media,
  defaultCategory = 'Projects',
  onSelect,
  onUploaded,
  onClose,
  authFetch,
}: MediaPickerModalProps) {
  const [filter, setFilter] = useState<'All' | MediaCategory>('All');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = filter === 'All' ? media : media.filter((m) => m.category === filter);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);

    try {
      const isVideo = file.type.startsWith('video/');
      const fd = new FormData();
      if (isVideo) {
        fd.append('image', file);
      } else {
        const opt = await optimizeImageFile(file);
        fd.append('image', opt.file);
        if (opt.width) fd.append('width', String(opt.width));
        if (opt.height) fd.append('height', String(opt.height));
      }
      fd.append('category', defaultCategory);
      fd.append('altText', file.name.replace(/\.[^.]+$/, ''));

      const res = await authFetch('/api/admin/media/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Upload failed.');
      } else {
        onUploaded(data.media, data.uploadedUrl);
        onSelect(data.uploadedUrl);
      }
    } catch {
      setError('Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-4xl max-h-[85vh] flex flex-col bg-[#0B0B0B] border border-[#1E1E1E] rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#1E1E1E] flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-white">Select or Upload Media</h3>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer hover:opacity-90">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload New'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                className="hidden"
                onChange={handleUpload}
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[#1E1E1E] text-white/70 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-6 py-3 border-b border-[#1E1E1E] flex flex-wrap items-center gap-2">
          {(['All', 'Projects', 'Profile', 'Services', 'Other'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                filter === cat ? 'bg-[#00F6AC] text-[#020202] font-medium' : 'text-[#8A8A8A] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {error && <div className="mx-6 mt-4 p-3 text-xs bg-[#141414] border border-[#FFFFFF]/30 text-[#FFFFFF] rounded-lg">{error}</div>}

        <div className="p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.url)}
              className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-[#1E1E1E] hover:border-[#00F6AC] bg-[#020202] text-left cursor-pointer"
            >
              <ProjectVisual src={item.url} alt={item.altText || item.originalName} title={item.originalName} />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-md">
                  <Check className="w-3.5 h-3.5" /> Select
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
