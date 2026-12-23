import Link from 'next/link';
import { Calendar, CheckCircle2, Tag, XCircle } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { OFFERS } from '@/data/gym';
import { formatDate } from '@/lib/utils';

export default function OffersPage() {
  const activeOffers = OFFERS.filter((o) => o.isActive);
  const expiredOffers = OFFERS.filter((o) => !o.isActive);

  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime-400">
            Promotions & Deals
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase text-white sm:text-5xl">
            Offers & Terms
          </h1>
          <p className="mt-3 text-sm text-zinc-400">
            Active offers can be referenced by staff and the future AI follow-up assistant. Expired
            offers are clearly separated and never promoted.
          </p>
        </div>

        <h2 className="mt-10 flex items-center gap-2 text-lg font-bold text-white">
          <CheckCircle2 className="h-5 w-5 text-lime-400" /> Active Offers ({activeOffers.length})
        </h2>
        <div className="mt-4 grid gap-6 md:grid-cols-3">
          {activeOffers.map((offer) => (
            <div
              key={offer.id}
              className="flex flex-col rounded-2xl border border-lime-500/30 bg-[#121216] p-6"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-full bg-lime-400/15 px-2.5 py-0.5 text-xs font-semibold text-lime-300">
                  <Tag className="h-3 w-3" /> Active
                </span>
                <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-xs text-orange-400">
                  {offer.code}
                </span>
              </div>
              <h3 className="mt-4 text-xl font-bold text-white">{offer.title}</h3>
              <p className="mt-1 font-display text-3xl font-extrabold text-orange-400">
                {offer.discountLabel}
              </p>
              <p className="mt-2 text-sm text-zinc-400">{offer.description}</p>
              <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-zinc-400">
                <Calendar className="h-3.5 w-3.5 text-orange-400" />
                Valid until {formatDate(offer.validUntil)}
              </p>
              <ul className="mt-4 flex-1 space-y-1.5 border-t border-zinc-800 pt-4 text-xs text-zinc-400">
                {offer.terms.map((t) => (
                  <li key={t}>• {t}</li>
                ))}
              </ul>
              <Link
                href="/contact"
                className="mt-5 inline-flex justify-center rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-orange-400"
              >
                Enquire with Offer
              </Link>
            </div>
          ))}
        </div>

        <h2 className="mt-14 flex items-center gap-2 text-lg font-bold text-zinc-400">
          <XCircle className="h-5 w-5 text-zinc-500" /> Expired Offers ({expiredOffers.length})
        </h2>
        <div className="mt-4 grid gap-6 md:grid-cols-3">
          {expiredOffers.map((offer) => (
            <div
              key={offer.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-6 opacity-70"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-semibold text-zinc-400">
                  Expired
                </span>
                <span className="font-mono text-xs text-zinc-500 line-through">{offer.code}</span>
              </div>
              <h3 className="mt-4 text-lg font-bold text-zinc-300">{offer.title}</h3>
              <p className="mt-1 text-sm text-zinc-500">{offer.description}</p>
              <p className="mt-3 text-xs text-zinc-500">Expired on {formatDate(offer.validUntil)}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
