'use client';

import React from 'react';
import { AlertCircle, Loader2, User } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { CmsTrainer, publicCmsApi } from '@/lib/cmsApi';

export default function TrainersPage() {
  const [trainers, setTrainers] = React.useState<CmsTrainer[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await publicCmsApi.getTrainers();
        if (active) setTrainers(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load trainers.');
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
          <p className="font-mono text-xs uppercase tracking-widest text-orange-400">Coaching Team</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold uppercase text-white sm:text-4xl">
            Meet Our Trainers
          </h1>
        </div>

        {error && (
          <div role="alert" className="mx-auto mb-6 flex max-w-xl items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-zinc-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-orange-500" /> Loading trainers...
          </div>
        ) : trainers.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-10 text-center text-sm text-zinc-400">
            No trainer profiles are published yet.
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {trainers.map((t) => (
              <div key={t.id} className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#121216]">
                {t.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.image_url} alt={t.full_name} className="h-56 w-full object-cover" />
                ) : (
                  <div className="flex h-56 items-center justify-center bg-zinc-950 text-zinc-600">
                    <User className="h-14 w-14" />
                  </div>
                )}
                <div className="p-5">
                  <h2 className="font-display text-lg font-bold text-white">{t.full_name}</h2>
                  <p className="text-xs font-semibold text-orange-400">{t.designation}</p>
                  {t.experience && <p className="mt-1 text-xs text-zinc-400">Experience: {t.experience}</p>}
                  {t.bio && <p className="mt-2 text-sm text-zinc-300">{t.bio}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
