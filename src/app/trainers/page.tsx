'use client';

import { Award, Languages, Clock } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { SmartImage } from '@/components/public/SmartImage';
import { useSiteContent } from '@/lib/siteContentStore';

export default function TrainersPage() {
  const { trainers } = useSiteContent();

  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-orange-400">
            Certified Coaching Team
          </p>
          <h1 className="mt-2 font-display text-5xl font-extrabold uppercase text-white sm:text-6xl">
            Our Trainers
          </h1>
          <p className="mt-3 text-sm text-zinc-400 sm:text-base">
            Experienced coaches specializing in strength, weight loss, ladies-only conditioning,
            athletic performance, and mobility — fluent in English and Tamil.
          </p>
        </div>

        <div className="mt-12 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
          {trainers.map((trainer) => (
            <article
              key={trainer.id}
              className="group relative flex h-[540px] flex-col justify-end overflow-hidden rounded-3xl"
            >
              <SmartImage
                src={trainer.photoUrl}
                alt={trainer.name}
                className="absolute inset-0 h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/65 to-transparent" />

              <div className="relative z-10 p-6">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-orange-500 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-zinc-950">
                    {trainer.experienceLabel}
                  </span>
                  <span className="rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
                    {trainer.role}
                  </span>
                </div>

                <h2 className="mt-3 font-display text-4xl font-extrabold uppercase leading-none text-white">
                  {trainer.name}
                </h2>
                <p className="mt-1 text-sm font-bold text-orange-400">{trainer.specialization}</p>
                <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">{trainer.bio}</p>

                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-white/15 pt-3 text-[11px] font-semibold text-zinc-300">
                  <span className="inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-lime-400" />
                    {trainer.certifications.join(' • ')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Languages className="h-3.5 w-3.5 text-orange-400" />
                    {trainer.languages.join(', ')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" />
                    {trainer.shift}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
