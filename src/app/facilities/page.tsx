'use client';

import { CheckCircle2, Users } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { SmartImage } from '@/components/public/SmartImage';
import { useSiteContent } from '@/lib/siteContentStore';

export default function FacilitiesPage() {
  const { facilities } = useSiteContent();

  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
            Equipment &amp; Spaces
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase text-white sm:text-5xl">
            Gym Facilities
          </h1>
          <p className="mt-3 text-sm text-zinc-400 sm:text-base">
            12,000 sq.ft of dedicated strength, cardio, functional turf, ladies-only studio, and
            recovery amenities.
          </p>
        </div>

        <div className="mt-10 space-y-6">
          {facilities.map((fac, idx) => (
            <div
              key={fac.id}
              className="grid overflow-hidden rounded-2xl border border-zinc-800 bg-[#121216] md:grid-cols-2"
            >
              <div className={idx % 2 === 1 ? 'md:order-2' : ''}>
                <SmartImage
                  src={fac.imageUrl}
                  alt={fac.name}
                  className="h-64 w-full object-cover md:h-full"
                />
              </div>
              <div className="flex flex-col justify-center p-6 sm:p-8">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
                  {fac.category}
                </span>
                <h2 className="mt-1 font-display text-3xl font-bold uppercase text-white">
                  {fac.name}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">{fac.description}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {fac.highlights.map((h) => (
                    <span
                      key={h}
                      className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-200"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-lime-400" />
                      {h}
                    </span>
                  ))}
                </div>
                {fac.capacity && (
                  <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-zinc-500">
                    <Users className="h-3.5 w-3.5" /> Typical zone capacity: {fac.capacity}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
