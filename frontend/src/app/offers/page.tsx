'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle, Loader2, Tag } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { CmsOffer, publicCmsApi } from '@/lib/cmsApi';

export default function OffersPage() {
  const [offers, setOffers] = React.useState<CmsOffer[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await publicCmsApi.getOffers();
        if (active) setOffers(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load offers.');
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
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="mb-10 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-orange-400">Special Offers</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold uppercase text-white sm:text-4xl">
            Active Promotions
          </h1>
        </div>

        {error && (
          <div role="alert" className="mx-auto mb-6 flex max-w-xl items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-zinc-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-orange-500" /> Loading offers...
          </div>
        ) : offers.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-10 text-center text-sm text-zinc-400">
            No active offers are published right now. Check back soon or contact the front desk.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {offers.map((offer) => (
              <div key={offer.id} className="rounded-2xl border border-zinc-800 bg-[#121216] p-6">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-orange-400">
                  <Tag className="h-4 w-4" /> {offer.discount}
                </div>
                <h2 className="mt-2 font-display text-xl font-bold text-white">{offer.title}</h2>
                {offer.description && <p className="mt-2 text-sm text-zinc-300">{offer.description}</p>}
                <p className="mt-3 font-mono text-xs text-zinc-500">
                  Valid: {offer.start_date} – {offer.end_date}
                </p>
                <Link href="/contact" className="mt-4 inline-block text-xs font-semibold text-orange-400 hover:underline">
                  Claim via Enquiry →
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
