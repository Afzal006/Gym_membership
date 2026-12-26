'use client';

import React from 'react';
import { ImagePlus, RefreshCw, Trash2, Loader2 } from 'lucide-react';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  readFileAsDataUrl,
  storeImageBlob,
} from '@/lib/imageDb';
import { SmartImage } from '@/components/public/SmartImage';

interface ImageUploaderProps {
  label: string;
  value: string;
  keyPrefix?: string;
  onChange: (newRef: string) => void;
  onRemove?: () => void;
  previewClassName?: string;
}

export function ImageUploader({
  label,
  value,
  keyPrefix = 'fitzone',
  onChange,
  onRemove,
  previewClassName = 'h-40 w-full',
}: ImageUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError('Unsupported format. Please upload JPG, JPEG, PNG, or WEBP.');
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setError('File is too large. Please select an image under 2 MB.');
      return;
    }

    setBusy(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const ref = await storeImageBlob(dataUrl, keyPrefix);
      onChange(ref);
    } catch {
      setError('Could not process this image file. Please try another.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{label}</p>
      <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
        <SmartImage
          src={value}
          alt={label}
          className={`${previewClassName} object-cover`}
        />
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-xs font-semibold text-white">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-400" />
            Uploading...
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={handleFileSelected}
        className="hidden"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-orange-400 disabled:opacity-50"
        >
          {value ? (
            <>
              <RefreshCw className="h-3.5 w-3.5" /> Replace Image
            </>
          ) : (
            <>
              <ImagePlus className="h-3.5 w-3.5" /> Upload Image
            </>
          )}
        </button>

        {onRemove && value && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setError('');
              onRemove();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/10 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Remove Image
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-[11px] font-medium text-red-400">
          {error}
        </p>
      )}
      <p className="text-[10px] text-zinc-500">JPG, PNG, or WEBP • Max 2 MB • Saved locally in IndexedDB</p>
    </div>
  );
}
