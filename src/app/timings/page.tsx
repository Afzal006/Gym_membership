import { Clock, CalendarDays, Users } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { BATCH_TIMINGS, TIMINGS } from '@/data/gym';

export default function TimingsPage() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
            Operating Hours
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase text-white sm:text-5xl">
            Timings & Daily Batches
          </h1>
          <p className="mt-3 text-sm text-zinc-400 sm:text-base">
            Flexible weekday, weekend, and holiday hours plus coach-led strength, fat-loss, teen, and
            ladies-only batches.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TIMINGS.map((t) => (
            <div key={t.id} className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
              <div className="flex items-center gap-2 text-orange-400">
                <Clock className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">{t.label}</span>
              </div>
              <p className="mt-3 text-sm font-medium text-zinc-300">{t.days}</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {t.hours}
              </p>
              {t.notes && <p className="mt-3 text-xs leading-relaxed text-zinc-500">{t.notes}</p>}
            </div>
          ))}
        </div>

        <div className="mt-14">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-orange-400" />
            <h2 className="font-display text-3xl font-bold uppercase text-white">
              Available Batch Timings
            </h2>
          </div>

          <div className="mt-6 overflow-x-auto rounded-2xl border border-zinc-800 bg-[#121216]">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-zinc-800 bg-zinc-950/70 text-xs uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-5 py-3.5">Batch Name</th>
                  <th className="px-5 py-3.5">Time</th>
                  <th className="px-5 py-3.5">Days</th>
                  <th className="px-5 py-3.5">Audience</th>
                  <th className="px-5 py-3.5">Lead Coach</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {BATCH_TIMINGS.map((b) => (
                  <tr key={b.id} className="hover:bg-zinc-900/40">
                    <td className="px-5 py-4 font-semibold text-white">{b.name}</td>
                    <td className="px-5 py-4 text-zinc-300">{b.timeRange}</td>
                    <td className="px-5 py-4 text-zinc-400">{b.days}</td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1 text-zinc-300">
                        <Users className="h-3.5 w-3.5 text-orange-400" />
                        {b.audience}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-zinc-300">{b.trainerHint}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          b.status === 'Open'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : b.status === 'Limited Seats'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-red-500/15 text-red-300'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
