'use client';

import React from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { ownerTrialsApi, OwnerTrialBookingRow } from '@/lib/ownerTrialsApi';
import { PublicTrialSlot } from '@/lib/trialsApi';

export function OwnerTrialsPanel() {
  const [slots, setSlots] = React.useState<PublicTrialSlot[]>([]);
  const [bookings, setBookings] = React.useState<OwnerTrialBookingRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [search, setSearch] = React.useState('');

  const [slotForm, setSlotForm] = React.useState({
    slot_date: '',
    start_time: '07:00',
    end_time: '08:00',
    capacity: '6',
  });
  const [editingSlotId, setEditingSlotId] = React.useState<string | null>(null);
  const [editCapacity, setEditCapacity] = React.useState('');

  const notify = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, b] = await Promise.all([
        ownerTrialsApi.listSlots(),
        ownerTrialsApi.listBookings(),
      ]);
      setSlots(s);
      setBookings(b);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load trials and slots.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [s, b] = await Promise.all([
          ownerTrialsApi.listSlots(),
          ownerTrialsApi.listBookings(),
        ]);
        if (!active) return;
        setSlots(s);
        setBookings(b);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load trials and slots.');
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await ownerTrialsApi.createSlot({
        slot_date: slotForm.slot_date,
        start_time: slotForm.start_time,
        end_time: slotForm.end_time,
        capacity: Number(slotForm.capacity),
        is_active: true,
      });
      setSlotForm({ slot_date: '', start_time: '07:00', end_time: '08:00', capacity: '6' });
      await loadAll();
      notify('Trial slot created.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create slot.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateCapacity = async (slotId: string) => {
    setBusy(true);
    setError('');
    try {
      await ownerTrialsApi.updateSlot(slotId, { capacity: Number(editCapacity) });
      setEditingSlotId(null);
      await loadAll();
      notify('Trial slot updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update slot.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivateSlot = async (slotId: string) => {
    setBusy(true);
    setError('');
    try {
      await ownerTrialsApi.deactivateSlot(slotId);
      await loadAll();
      notify('Trial slot deactivated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to deactivate slot.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdjustMembership = async (bookingRef: string) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Apply one-time ₹199 membership fee adjustment for ${bookingRef}?`)
    ) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await ownerTrialsApi.adjustMembership(bookingRef);
      await loadAll();
      notify(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not adjust trial fee.');
    } finally {
      setBusy(false);
    }
  };

  const activeSlots = slots.filter((s) => s.is_active);
  const inactiveSlots = slots.filter((s) => !s.is_active);
  const filteredBookings = bookings.filter((b) => {
    const q = search.toLowerCase();
    return (
      b.booking_reference.toLowerCase().includes(q) ||
      b.customer_name.toLowerCase().includes(q) ||
      b.customer_mobile.includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
          <Calendar className="h-5 w-5 text-orange-400" /> Trials &amp; Slots Management
        </h2>
        <button
          type="button"
          onClick={loadAll}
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
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-500" /> Loading trial slots and bookings...
        </div>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={handleCreateSlot} className="space-y-3 rounded-xl border border-zinc-800 bg-[#121216] p-5 lg:col-span-4">
              <h3 className="font-display text-base font-bold text-white">Create Trial Slot</h3>
              <input required type="date" value={slotForm.slot_date} onChange={(e) => setSlotForm({ ...slotForm, slot_date: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input required type="time" value={slotForm.start_time} onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
                <input required type="time" value={slotForm.end_time} onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
              </div>
              <input required type="number" min="1" max="50" value={slotForm.capacity} onChange={(e) => setSlotForm({ ...slotForm, capacity: e.target.value })} placeholder="Capacity" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
              <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50">
                <Plus className="h-3.5 w-3.5" /> Create Slot
              </button>
            </form>

            <div className="space-y-4 rounded-xl border border-zinc-800 bg-[#121216] p-5 lg:col-span-8">
              <h3 className="font-display text-base font-bold text-white">Active Slots ({activeSlots.length})</h3>
              {activeSlots.length === 0 ? (
                <p className="text-xs text-zinc-400">No active trial slots yet.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {activeSlots.map((slot) => (
                    <div key={slot.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                      <p className="font-semibold text-orange-400">{slot.slot_date}</p>
                      <p className="mt-0.5 flex items-center gap-1 font-bold text-white">
                        <Clock className="h-3.5 w-3.5 text-zinc-400" /> {slot.start_time} – {slot.end_time}
                      </p>
                      <p className="mt-1 text-zinc-400">
                        Booked: {slot.booked_count} / {slot.capacity} ({slot.remaining_capacity} left)
                      </p>
                      {editingSlotId === slot.id ? (
                        <div className="mt-2 flex gap-1.5">
                          <input type="number" min="1" max="50" value={editCapacity} onChange={(e) => setEditCapacity(e.target.value)} className="w-20 rounded border border-zinc-700 bg-[#121216] px-2 py-1 text-white" />
                          <button type="button" disabled={busy} onClick={() => handleUpdateCapacity(slot.id)} className="rounded bg-orange-500 px-2 py-1 font-bold text-zinc-950">Save</button>
                          <button type="button" onClick={() => setEditingSlotId(null)} className="rounded border border-zinc-700 px-2 py-1 text-zinc-300">Cancel</button>
                        </div>
                      ) : (
                        <div className="mt-2 flex gap-2">
                          <button type="button" onClick={() => { setEditingSlotId(slot.id); setEditCapacity(String(slot.capacity)); }} className="rounded border border-zinc-700 px-2 py-1 text-zinc-300 hover:border-orange-500">Edit Cap</button>
                          <button type="button" disabled={busy} onClick={() => handleDeactivateSlot(slot.id)} className="rounded border border-red-500/40 px-2 py-1 text-red-300 hover:bg-red-500/10">Deactivate</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {inactiveSlots.length > 0 && (
                <div className="border-t border-zinc-800 pt-3">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Inactive Slots ({inactiveSlots.length})
                  </h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {inactiveSlots.map((slot) => (
                      <div key={slot.id} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5 text-xs text-zinc-500">
                        {slot.slot_date} • {slot.start_time}–{slot.end_time} (Booked: {slot.booked_count}/{slot.capacity})
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="font-display text-base font-bold text-white">All Trial Bookings ({bookings.length})</h3>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref, name, mobile..." className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 pr-3 pl-9 text-xs text-white focus:border-orange-500 focus:outline-none" />
              </div>
            </div>

            {filteredBookings.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-400">No trial bookings found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 bg-zinc-950 uppercase text-zinc-400">
                    <tr>
                      <th className="px-3 py-2.5">Ref</th>
                      <th className="px-3 py-2.5">Customer</th>
                      <th className="px-3 py-2.5">Slot</th>
                      <th className="px-3 py-2.5">Booking</th>
                      <th className="px-3 py-2.5">Payment</th>
                      <th className="px-3 py-2.5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {filteredBookings.map((b) => (
                      <tr key={b.id}>
                        <td className="px-3 py-2.5 font-mono font-semibold text-white">{b.booking_reference}</td>
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-white">{b.customer_name}</p>
                          <p className="text-zinc-400">{b.customer_mobile}</p>
                        </td>
                        <td className="px-3 py-2.5 text-zinc-300">
                          {b.slot_date || 'N/A'} {b.start_time && b.end_time ? `(${b.start_time}–${b.end_time})` : ''}
                        </td>
                        <td className="px-3 py-2.5 text-orange-300">{b.booking_status}</td>
                        <td className="px-3 py-2.5 text-zinc-300">
                          {b.payment_status} • ₹{b.amount}
                        </td>
                        <td className="px-3 py-2.5">
                          {b.payment_status === 'PAID' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleAdjustMembership(b.booking_reference)}
                              className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                            >
                              Adjust ₹199
                            </button>
                          ) : (
                            <span className="text-zinc-500">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
