'use client';

import React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { CmsGalleryImage, publicCmsApi } from '@/lib/cmsApi';

export default function GalleryPage() {
  const [images, setImages] = React.useState<CmsGalleryImage[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await publicCmsApi.getGallery();
        if (active) setImages(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load gallery.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicShell>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-10 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-orange-400">Inside FITZONE</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold uppercase text-white sm:text-4xl">
            Gym Gallery
          </h1>
        </div>

        {error && (
          <div role="alert" className="mx-auto mb-6 flex max-w-xl items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-zinc-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-orange-500" /> Loading gallery...
          </div>
        ) : images.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-10 text-center text-sm text-zinc-400">
            No gallery images are published yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((img) => (
              <figure key={img.id} className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#121216]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.image_url} alt={img.caption || 'FITZONE gym'} className="h-60 w-full object-cover" />
                {(img.caption || img.category) && (
                  <figcaption className="p-3 text-xs">
                    {img.caption && <p className="font-semibold text-white">{img.caption}</p>}
                    {img.category && <p className="text-zinc-400">{img.category}</p>}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
