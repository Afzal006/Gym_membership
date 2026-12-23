import Link from 'next/link';
import { ArrowRight, Check, Info, X } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { MEMBERSHIP_PLANS } from '@/data/gym';
import { formatCurrency } from '@/lib/utils';

export default function PlansPage() {
  return (
    <PublicShell>
      <section className="relative overflow-hidden py-16 lg:py-24">
        <div className="pointer-events-none absolute top-0 left-1/2 h-[420px] w-[700px] -translate-x-1/2 rounded-full bg-orange-500/15 blur-[140px]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-orange-400">
              Memberships
            </p>
            <h1 className="mt-2 font-display text-5xl font-extrabold uppercase text-white sm:text-6xl">
              Three Plans. Zero Hidden Fees.
            </h1>
            <p className="mt-3 text-sm text-zinc-300 sm:text-base">
              Transparent base price, 18% GST, and total GST-inclusive pricing.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-4 py-1.5 text-xs font-semibold text-orange-300">
              <Info className="h-3.5 w-3.5 shrink-0" />
              Sample / Demo Prices Only — Verified by backend in Phase 2
            </div>
          </div>

          <div className="mt-14 grid items-stretch gap-7 lg:grid-cols-3">
            {MEMBERSHIP_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`relative flex flex-col rounded-3xl p-8 transition duration-300 hover:-translate-y-2 ${
                  plan.popular
                    ? 'scale-[1.03] border-2 border-orange-500 bg-gradient-to-b from-orange-500/15 via-[#121218] to-[#0b0b0f] shadow-2xl shadow-orange-500/20'
                    : 'border border-white/10 bg-[#0e0e13] hover:border-white/25'
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-orange-500 px-4 py-1 text-[11px] font-extrabold uppercase tracking-wider text-zinc-950">
                    Most Popular
                  </span>
                )}

                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-3xl font-extrabold uppercase text-white">
                    {plan.name}
                  </h2>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-orange-300">
                    {plan.durationLabel}
                  </span>
                </div>
                <p className="mt-2 text-sm text-zinc-400">{plan.tagline}</p>

                <div className="mt-6 rounded-2xl border border-white/10 bg-black/40 p-5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      GST Inclusive
                    </span>
                    <span className="font-display text-5xl font-extrabold text-orange-400">
                      {formatCurrency(plan.totalPrice)}
                    </span>
                  </div>
                  <div className="mt-3 flex justify-between border-t border-white/10 pt-3 text-xs text-zinc-400">
                    <span>Base: {formatCurrency(plan.basePrice)}</span>
                    <span>GST ({plan.gstPercent}%): {formatCurrency(plan.gstAmount)}</span>
                  </div>
                </div>

                <ul className="mt-6 flex-1 space-y-3 text-sm text-zinc-200">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                  {plan.limitations?.map((lim) => (
                    <li key={lim} className="flex items-start gap-2.5 text-zinc-500">
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-zinc-600" />
                      <span>{lim}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-8 flex flex-col gap-2.5">
                  <Link
                    href="/contact"
                    className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-xs font-extrabold uppercase tracking-wider transition ${
                      plan.popular
                        ? 'bg-orange-500 text-zinc-950 hover:bg-orange-400'
                        : 'bg-white text-zinc-950 hover:bg-orange-400'
                    }`}
                  >
                    Choose Plan <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/booking"
                    className="inline-flex items-center justify-center rounded-full border border-white/15 px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-300 transition hover:border-orange-500 hover:text-white"
                  >
                    Try ₹199 Trial First
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
