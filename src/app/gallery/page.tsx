'use client';

import React from 'react';
import { X, Maximize2 } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { SmartImage } from '@/components/public/SmartImage';
import { useSiteContent } from '@/lib/siteContentStore';
import { GalleryItem } from '@/types';

const CATEGORIES = ['All', 'Strength Zone', 'Cardio', 'Functional', 'Classes', 'Interior'];

export default function GalleryPage() {
  const { gallery } = useSiteContent();
  const [selected, setSelected] = React.useState('All');
  const [lightbox, setLightbox] = React.useState<GalleryItem | null>(null);

  const filtered =
    selected === 'All'
      ? gallery
      : gallery.filter((item) => item.category === selected);

  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-orange-400">
            Inside FITZONE
          </p>
          <h1 className="mt-2 font-display text-5xl font-extrabold uppercase text-white sm:text-6xl">
            Photo Gallery
          </h1>
          <p className="mt-3 text-sm text-zinc-400">
            Click any photo to view full screen. Filter by zone to explore our floor.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelected(cat)}
              className={`rounded-full px-5 py-2 text-xs font-bold uppercase tracking-wider transition ${
                selected === cat
                  ? 'bg-orange-500 text-zinc-950'
                  : 'border border-white/15 bg-white/5 text-zinc-300 hover:border-orange-500 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightbox(item)}
              className="group relative h-72 overflow-hidden rounded-3xl text-left"
            >
              <SmartImage
                src={item.imageUrl}
                alt={item.title}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D]/90 via-[#0B0B0D]/20 to-transparent" />
              <span className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white opacity-0 backdrop-blur-md transition group-hover:opacity-100">
                <Maximize2 className="h-4 w-4" />
              </span>
              <div className="absolute right-0 bottom-0 left-0 p-5">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-orange-400">
                  {item.category}
                </span>
                <h2 className="mt-1 font-display text-2xl font-extrabold uppercase text-white">
                  {item.title}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-300">{item.caption}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-4xl overflow-hidden rounded-3xl border border-white/15 bg-[#0e0e13]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="absolute top-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white hover:bg-orange-500 hover:text-zinc-950"
              aria-label="Close image preview"
            >
              <X className="h-5 w-5" />
            </button>
            <SmartImage
              src={lightbox.imageUrl}
              alt={lightbox.title}
              className="max-h-[70vh] w-full object-cover"
            />
            <div className="p-6">
              <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-orange-400">
                {lightbox.category}
              </span>
              <h3 className="mt-1 font-display text-3xl font-extrabold uppercase text-white">
                {lightbox.title}
              </h3>
              <p className="mt-1 text-sm text-zinc-300">{lightbox.caption}</p>
            </div>
          </div>
        </div>
      )}
    </PublicShell>
  );
}
