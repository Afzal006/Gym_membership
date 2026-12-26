'use client';

import React from 'react';
import { AlertCircle, Dumbbell, Loader2 } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { CmsFacility, publicCmsApi } from '@/lib/cmsApi';

export default function FacilitiesPage() {
  const [facilities, setFacilities] = React.useState<CmsFacility[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await publicCmsApi.getFacilities();
        if (active) setFacilities(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load facilities.');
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
          <p className="font-mono text-xs uppercase tracking-widest text-orange-400">Training Zones</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold uppercase text-white sm:text-4xl">
            Our Facilities
          </h1>
        </div>

        {error && (
          <div role="alert" className="mx-auto mb-6 flex max-w-xl items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-zinc-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-orange-500" /> Loading facilities...
          </div>
        ) : facilities.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-10 text-center text-sm text-zinc-400">
            No facilities are published yet.
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {facilities.map((fac) => (
              <div key={fac.id} className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#121216]">
                {fac.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={fac.image_url} alt={fac.name} className="h-48 w-full object-cover" />
                ) : (
                  <div className="flex h-48 items-center justify-center bg-zinc-950 text-zinc-600">
                    <Dumbbell className="h-12 w-12" />
                  </div>
                )}
                <div className="p-5">
                  <h2 className="font-display text-lg font-bold text-white">{fac.name}</h2>
                  {fac.description && <p className="mt-2 text-sm text-zinc-300">{fac.description}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
