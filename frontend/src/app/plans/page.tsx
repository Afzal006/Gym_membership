'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { CmsPlan, publicCmsApi } from '@/lib/cmsApi';

export default function PlansPage() {
  const [plans, setPlans] = React.useState<CmsPlan[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await publicCmsApi.getPlans();
        if (active) setPlans(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load membership plans.');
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
          <p className="font-mono text-xs uppercase tracking-widest text-orange-400">
            Membership Plans
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold uppercase text-white sm:text-4xl">
            Train On Your Terms
          </h1>
          <p className="mt-2 text-sm text-zinc-400">All displayed plan prices are GST-inclusive.</p>
        </div>

        {error && (
          <div role="alert" className="mx-auto mb-6 flex max-w-xl items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-zinc-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-orange-500" /> Loading membership plans...
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-10 text-center text-sm text-zinc-400">
            No active membership plans are published yet. Please contact the gym for current pricing.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {plans.map((plan) => (
              <div key={plan.id} className="flex flex-col rounded-2xl border border-zinc-800 bg-[#121216] p-6">
                <h2 className="font-display text-xl font-bold text-white">{plan.name}</h2>
                <p className="mt-1 text-xs text-zinc-400">{plan.duration_months} month(s)</p>
                <p className="mt-4 font-display text-4xl font-extrabold text-orange-400">
                  ₹{Number(plan.price).toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-zinc-500">GST-inclusive</p>
                {plan.description && <p className="mt-3 text-sm text-zinc-300">{plan.description}</p>}
                <ul className="mt-5 flex-1 space-y-2 text-xs text-zinc-300">
                  {(plan.includes_json || []).map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{String(item)}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/contact"
                  className="mt-6 block rounded-lg bg-orange-500 px-4 py-2.5 text-center text-sm font-bold text-zinc-950 hover:bg-orange-400"
                >
                  Enquire Now
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
