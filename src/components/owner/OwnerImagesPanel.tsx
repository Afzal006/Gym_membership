'use client';

import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CmsGalleryImage,
  MediaFolder,
  MediaUploadResult,
  ownerCmsApi,
} from '@/lib/cmsApi';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

export function OwnerImagesPanel() {
  const [gallery, setGallery] = React.useState<CmsGalleryImage[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');

  const [folder, setFolder] = React.useState<MediaFolder>('gallery');
  const [file, setFile] = React.useState<File | null>(null);
  const [caption, setCaption] = React.useState('');
  const [category, setCategory] = React.useState('Gym Floor');
  const [lastUpload, setLastUpload] = React.useState<MediaUploadResult | null>(null);

  const notify = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const loadGallery = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setGallery(await ownerCmsApi.listGallery());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load gallery images.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const rows = await ownerCmsApi.listGallery();
        if (active) setGallery(rows);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load gallery images.');
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!file) {
      setError('Please choose an image file first.');
      return;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Unsupported format. Please select a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File size exceeds the 5 MB limit.');
      return;
    }

    setUploading(true);
    try {
      const uploaded = await ownerCmsApi.uploadMedia(folder, file);
      setLastUpload(uploaded);
      if (folder === 'gallery') {
        await ownerCmsApi.createGalleryImage({
          image_url: uploaded.public_url,
          caption: caption.trim() || undefined,
          category: category.trim() || undefined,
          display_order: gallery.length,
          is_active: true,
        });
        await loadGallery();
        notify('Image uploaded to Supabase Storage and added to the public gallery.');
      } else {
        notify(`Image uploaded to "${folder}". Copy the URL below for your ${folder} record.`);
      }
      setFile(null);
      setCaption('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteStoragePath = async (path: string) => {
    setError('');
    try {
      await ownerCmsApi.deleteMedia(path);
      setLastUpload(null);
      notify(`Deleted ${path} from Supabase Storage.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete media file.');
    }
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <form onSubmit={handleUpload} className="space-y-4 rounded-xl border border-zinc-800 bg-[#121216] p-5">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Upload className="h-5 w-5 text-orange-400" /> Upload Image (fitzone-media)
          </h3>
          <span className="text-[11px] text-zinc-400">JPG / PNG / WEBP • Max 5 MB</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <select value={folder} onChange={(e) => setFolder(e.target.value as MediaFolder)} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white">
            <option value="gallery">Gallery (adds to public gallery)</option>
            <option value="trainers">Trainers</option>
            <option value="facilities">Facilities</option>
            <option value="website">Website</option>
          </select>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-300"
          />
          {folder === 'gallery' && (
            <>
              <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption (optional)" className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
              <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category (e.g. Gym Floor)" className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </>
          )}
        </div>

        <button type="submit" disabled={uploading || !file} className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {uploading ? 'Uploading to Supabase Storage...' : 'Upload Image'}
        </button>

        {lastUpload && (
          <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
            <p className="font-semibold text-emerald-300">Uploaded Path: {lastUpload.path}</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="truncate rounded bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300">{lastUpload.public_url}</code>
              <button type="button" onClick={() => navigator.clipboard?.writeText(lastUpload.public_url)} className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2 py-1 text-zinc-300 hover:border-orange-500"><Copy className="h-3 w-3" /> Copy URL</button>
              <button type="button" onClick={() => handleDeleteStoragePath(lastUpload.path)} className="inline-flex items-center gap-1 rounded border border-red-500/40 px-2 py-1 text-red-300 hover:bg-red-500/10"><Trash2 className="h-3 w-3" /> Delete File</button>
            </div>
          </div>
        )}
      </form>

      <div className="rounded-xl border border-zinc-800 bg-[#121216] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <ImageIcon className="h-5 w-5 text-orange-400" /> Gallery Images ({gallery.length})
          </h3>
          <button type="button" onClick={loadGallery} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-orange-500/60">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8 text-sm text-zinc-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-500" /> Loading gallery...
          </div>
        ) : gallery.length === 0 ? (
          <p className="py-6 text-center text-sm text-zinc-400">No gallery images uploaded yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((img) => (
              <div key={img.id} className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.image_url} alt={img.caption || 'FITZONE gallery image'} className="h-40 w-full object-cover" />
                <div className="flex items-center justify-between gap-2 p-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{img.caption || 'Untitled'}</p>
                    <p className="text-zinc-400">{img.category || 'General'} • {img.is_active ? 'Active' : 'Inactive'}</p>
                  </div>
                  {img.is_active && (
                    <button
                      type="button"
                      onClick={async () => {
                        await ownerCmsApi.deactivateGalleryImage(img.id);
                        await loadGallery();
                        notify('Gallery image deactivated.');
                      }}
                      className="shrink-0 rounded border border-red-500/40 px-2 py-1 text-red-300 hover:bg-red-500/10"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
