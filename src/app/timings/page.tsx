'use client';

import React from 'react';
import { AlertCircle, Clock, Loader2 } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { CmsGymSetting, publicCmsApi } from '@/lib/cmsApi';

export default function TimingsPage() {
  const [settings, setSettings] = React.useState<CmsGymSetting[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await publicCmsApi.getSettings();
        if (active) setSettings(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load gym timings.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const timings = settings.find((s) => s.setting_key === 'timings')?.setting_value || null;

  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="mb-10 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-orange-400">Opening Hours</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold uppercase text-white sm:text-4xl">
            Gym Timings
          </h1>
        </div>

        {error && (
          <div role="alert" className="mb-6 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-zinc-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-orange-500" /> Loading timings...
          </div>
        ) : !timings ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-10 text-center text-sm text-zinc-400">
            Gym timings have not been published in CMS settings yet.
          </div>
        ) : (
          <div className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121216] p-6">
            {Object.entries(timings)
              .filter(([k]) => k !== 'is_demo')
              .map(([key, val]) => (
                <div key={key} className="flex items-center justify-between border-b border-zinc-800 pb-3 last:border-0 last:pb-0">
                  <span className="flex items-center gap-2 text-sm font-semibold capitalize text-white">
                    <Clock className="h-4 w-4 text-orange-400" /> {key.replace(/_/g, ' ')}
                  </span>
                  <span className="text-sm text-zinc-300">{String(val)}</span>
                </div>
              ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
