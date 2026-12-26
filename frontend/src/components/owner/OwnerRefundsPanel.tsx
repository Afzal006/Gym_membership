'use client';

import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import { ownerRefundsApi, OwnerRefundRow } from '@/lib/ownerRefundsApi';

const STATUS_STYLE: Record<OwnerRefundRow['refund_status'], string> = {
  REQUESTED: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  APPROVED: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
  PROCESSED: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  REJECTED: 'border-red-500/30 bg-red-500/15 text-red-300',
};

export function OwnerRefundsPanel() {
  const [refunds, setRefunds] = React.useState<OwnerRefundRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');

  const notify = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  const loadRefunds = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRefunds(await ownerRefundsApi.listRefunds());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load refund requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const rows = await ownerRefundsApi.listRefunds();
        if (active) setRefunds(rows);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load refund requests.');
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  const handleProcess = async (row: OwnerRefundRow) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `Process full ₹${row.amount} refund via Razorpay Test Mode for booking ${row.booking_reference || row.refund_reference}?`
      )
    ) {
      return;
    }
    setBusyId(row.id);
    setError('');
    try {
      const res = await ownerRefundsApi.processRefund(row.id);
      await loadRefunds();
      notify(
        res.refund_status === 'PROCESSED'
          ? `Refund processed (${res.razorpay_refund_id}).`
          : `Refund initiated (${res.razorpay_refund_id}) — provider status: ${res.provider_status}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process refund.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (row: OwnerRefundRow) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Reject refund request ${row.refund_reference}?`)
    ) {
      return;
    }
    setBusyId(row.id);
    setError('');
    try {
      await ownerRefundsApi.rejectRefund(row.id);
      await loadRefunds();
      notify(`Refund ${row.refund_reference} rejected.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject refund.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Receipt className="h-5 w-5 text-orange-400" /> Refund Requests
          </h2>
          <p className="text-xs text-zinc-400">
            Razorpay Test Mode only. Refunds are confirmed only after provider verification.
          </p>
        </div>
        <button
          type="button"
          onClick={loadRefunds}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-orange-500/60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-zinc-800 bg-[#121216] p-12 text-sm text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-500" /> Loading refund requests...
        </div>
      ) : refunds.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-[#121216] p-10 text-center text-sm text-zinc-400">
          No refund requests exist yet. Eligible paid cancellations made more than 24 hours before
          a trial will appear here.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#121216]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 bg-zinc-950 uppercase text-zinc-400">
              <tr>
                <th className="px-4 py-3">Refund Ref</th>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Payment ID</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {refunds.map((row) => {
                const actionable =
                  row.refund_status === 'REQUESTED' || row.refund_status === 'APPROVED';
                const isBusy = busyId === row.id;
                return (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-mono text-white">{row.refund_reference}</td>
                    <td className="px-4 py-3 font-semibold text-orange-300">
                      {row.booking_reference || 'N/A'}
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-400">
                      {row.provider_payment_id || 'N/A'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-white">₹{row.amount}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_STYLE[row.refund_status]
                        }`}
                      >
                        {row.refund_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      {new Date(row.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      {actionable ? (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleProcess(row)}
                            className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                          >
                            {isBusy ? 'Processing...' : 'Process'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReject(row)}
                            className="rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
