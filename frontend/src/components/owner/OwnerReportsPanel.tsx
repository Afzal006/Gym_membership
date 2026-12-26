'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  BarChart3,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  ConversionReport,
  EnquiryReport,
  ExtendedReportSummary,
  LostLeadsReport,
  ownerReportsApi,
  RevenueReport,
  StaffPerformanceRow,
  TrialReport,
} from '@/lib/ownerReportsApi';

type Granularity = 'daily' | 'weekly' | 'monthly';

export function OwnerReportsPanel() {
  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');
  const [source, setSource] = React.useState('');
  const [granularity, setGranularity] = React.useState<Granularity>('daily');

  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  const [summary, setSummary] = React.useState<ExtendedReportSummary | null>(null);
  const [enquiries, setEnquiries] = React.useState<EnquiryReport | null>(null);
  const [conversions, setConversions] = React.useState<ConversionReport | null>(null);
  const [trials, setTrials] = React.useState<TrialReport | null>(null);
  const [staffPerf, setStaffPerf] = React.useState<StaffPerformanceRow[]>([]);
  const [lostLeads, setLostLeads] = React.useState<LostLeadsReport | null>(null);
  const [revenue, setRevenue] = React.useState<RevenueReport | null>(null);

  const fetchReports = React.useCallback(
    async (sDate: string, eDate: string, src: string) => {
      setLoading(true);
      setError('');
      try {
        const [sum, enq, conv, tr, sp, lost, rev] = await Promise.all([
          ownerReportsApi.summary(),
          ownerReportsApi.enquiries(sDate, eDate, src),
          ownerReportsApi.conversions(sDate, eDate, src),
          ownerReportsApi.trials(sDate, eDate),
          ownerReportsApi.staffPerformance(),
          ownerReportsApi.lostLeads(sDate, eDate),
          ownerReportsApi.revenue(sDate, eDate),
        ]);
        setSummary(sum);
        setEnquiries(enq);
        setConversions(conv);
        setTrials(tr);
        setStaffPerf(sp);
        setLostLeads(lost);
        setRevenue(rev);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load analytics reports.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  React.useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [sum, enq, conv, tr, sp, lost, rev] = await Promise.all([
          ownerReportsApi.summary(),
          ownerReportsApi.enquiries(),
          ownerReportsApi.conversions(),
          ownerReportsApi.trials(),
          ownerReportsApi.staffPerformance(),
          ownerReportsApi.lostLeads(),
          ownerReportsApi.revenue(),
        ]);
        if (!active) return;
        setSummary(sum);
        setEnquiries(enq);
        setConversions(conv);
        setTrials(tr);
        setStaffPerf(sp);
        setLostLeads(lost);
        setRevenue(rev);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load analytics reports.');
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  const enquirySeries = enquiries ? enquiries[granularity] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <BarChart3 className="h-5 w-5 text-orange-400" /> Analytics &amp; Reports (IST)
          </h2>
          <p className="text-xs text-zinc-400">
            Real SQL-aggregated metrics from Supabase PostgreSQL. No AI estimates or demo data.
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchReports(startDate, endDate, source)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-orange-500/60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchReports(startDate, endDate, source);
        }}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-800 bg-[#121216] p-4"
      >
        <div>
          <label className="mb-1 block text-[11px] text-zinc-400">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-zinc-400">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-zinc-400">Source (optional)</label>
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="e.g. Website"
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-orange-500 px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50"
        >
          Apply Filters
        </button>
        <button
          type="button"
          onClick={() => {
            setStartDate('');
            setEndDate('');
            setSource('');
            fetchReports('', '', '');
          }}
          className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-orange-500/60"
        >
          Reset
        </button>
      </form>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-zinc-800 bg-[#121216] p-12 text-sm text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-500" /> Loading live analytics...
        </div>
      ) : (
        <>
          {/* KPI Row */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
              <p className="text-xs text-zinc-400">Total Enquiries</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-white">
                {enquiries?.total_enquiries ?? summary?.total_enquiries ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
              <p className="text-xs text-zinc-400">Conversion Rate</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-emerald-400">
                {conversions?.overall_conversion_rate ?? 0}%
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
              <p className="text-xs text-zinc-400">Trial Bookings</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-sky-400">
                {trials?.total_bookings ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
              <p className="text-xs text-zinc-400">Verified Revenue</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-orange-400">
                ₹{revenue?.total_paid_revenue ?? '0'}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
              <p className="text-xs text-zinc-400">Pending Refunds</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-amber-400">
                ₹{revenue?.pending_refund_amount ?? '0'}
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-white">Enquiry Trend</h3>
                <div className="flex gap-1">
                  {(['daily', 'weekly', 'monthly'] as Granularity[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGranularity(g)}
                      className={`rounded px-2 py-1 text-[10px] font-semibold uppercase ${
                        granularity === g
                          ? 'bg-orange-500 text-zinc-950'
                          : 'border border-zinc-700 text-zinc-400'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
              {enquirySeries.length === 0 ? (
                <p className="py-12 text-center text-xs text-zinc-400">
                  No enquiry records for the selected range.
                </p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={enquirySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="period" stroke="#a1a1aa" fontSize={10} />
                      <YAxis stroke="#a1a1aa" fontSize={10} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#121216',
                          border: '1px solid #3f3f46',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" fill="#FF6B1A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-5">
              <h3 className="mb-4 font-display text-base font-bold text-white">
                Conversion by Source
              </h3>
              {!conversions || conversions.by_source.length === 0 ? (
                <p className="py-12 text-center text-xs text-zinc-400">
                  No conversion data yet.
                </p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={conversions.by_source}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="source" stroke="#a1a1aa" fontSize={10} />
                      <YAxis stroke="#a1a1aa" fontSize={10} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#121216',
                          border: '1px solid #3f3f46',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="total_leads" name="Leads" fill="#52525b" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="joined_leads" name="Joined" fill="#4AE176" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Trial & Revenue Cards */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-5">
              <h3 className="mb-3 font-display text-base font-bold text-white">
                Trial Booking &amp; Attendance
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-zinc-400">Confirmed</p>
                  <p className="mt-1 text-lg font-bold text-white">{trials?.confirmed ?? 0}</p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-zinc-400">Completed</p>
                  <p className="mt-1 text-lg font-bold text-emerald-400">{trials?.completed ?? 0}</p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-zinc-400">Cancelled</p>
                  <p className="mt-1 text-lg font-bold text-red-400">{trials?.cancelled ?? 0}</p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-zinc-400">No-Show</p>
                  <p className="mt-1 text-lg font-bold text-amber-400">{trials?.no_show ?? 0}</p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-zinc-400">Show-up Rate</p>
                  <p className="mt-1 text-lg font-bold text-sky-400">{trials?.show_up_rate ?? 0}%</p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-zinc-400">Trial→Join</p>
                  <p className="mt-1 text-lg font-bold text-orange-400">
                    {trials?.trial_to_membership_conversion_rate ?? 0}%
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-5">
              <h3 className="mb-3 font-display text-base font-bold text-white">
                Revenue &amp; Payments
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-zinc-400">Successful Payments</p>
                  <p className="mt-1 text-lg font-bold text-emerald-400">
                    {revenue?.successful_payment_count ?? 0}
                  </p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-zinc-400">Failed Payments</p>
                  <p className="mt-1 text-lg font-bold text-red-400">
                    {revenue?.failed_payment_count ?? 0}
                  </p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-zinc-400">Refunded Amount</p>
                  <p className="mt-1 text-lg font-bold text-zinc-200">
                    ₹{revenue?.refunded_amount ?? '0'}
                  </p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-zinc-400">Pending Refunds</p>
                  <p className="mt-1 text-lg font-bold text-amber-400">
                    ₹{revenue?.pending_refund_amount ?? '0'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Lost Leads & Staff Performance */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-5 lg:col-span-4">
              <h3 className="mb-3 font-display text-base font-bold text-white">
                Lost Lead Reasons ({lostLeads?.total_lost_events ?? 0})
              </h3>
              {!lostLeads || lostLeads.by_reason.length === 0 ? (
                <p className="text-xs text-zinc-400">No lost leads recorded yet.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {lostLeads.by_reason.map((item) => (
                    <div
                      key={item.reason}
                      className="flex items-center justify-between rounded border border-zinc-800 bg-zinc-950 px-3 py-2"
                    >
                      <span className="text-zinc-300">{item.reason}</span>
                      <span className="font-bold text-orange-400">{item.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-5 lg:col-span-8">
              <h3 className="mb-3 font-display text-base font-bold text-white">
                Staff Performance
              </h3>
              {staffPerf.length === 0 ? (
                <p className="text-xs text-zinc-400">No staff accounts recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-800 bg-zinc-950 uppercase text-zinc-400">
                      <tr>
                        <th className="px-3 py-2">Staff</th>
                        <th className="px-3 py-2">Assigned</th>
                        <th className="px-3 py-2">Contacted</th>
                        <th className="px-3 py-2">Trials</th>
                        <th className="px-3 py-2">Joined</th>
                        <th className="px-3 py-2">Lost</th>
                        <th className="px-3 py-2">Overdue</th>
                        <th className="px-3 py-2">Conv %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {staffPerf.map((s) => (
                        <tr key={s.staff_profile_id}>
                          <td className="px-3 py-2 font-semibold text-white">{s.full_name}</td>
                          <td className="px-3 py-2 text-zinc-300">{s.assigned_leads}</td>
                          <td className="px-3 py-2 text-zinc-300">{s.leads_contacted}</td>
                          <td className="px-3 py-2 text-sky-300">{s.trials_booked}</td>
                          <td className="px-3 py-2 text-emerald-300">{s.joined_leads}</td>
                          <td className="px-3 py-2 text-red-300">{s.lost_leads}</td>
                          <td className="px-3 py-2 text-amber-300">{s.overdue_follow_ups}</td>
                          <td className="px-3 py-2 font-bold text-orange-300">
                            {s.conversion_rate}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
