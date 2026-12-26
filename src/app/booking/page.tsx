'use client';

import React from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import {
  PublicTrialBooking,
  PublicTrialSlot,
  trialsApi,
} from '@/lib/trialsApi';

interface RazorpayCheckoutSuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

type Tab = 'book' | 'lookup';

export default function BookingPage() {
  const [tab, setTab] = React.useState<Tab>('book');
  const [slots, setSlots] = React.useState<PublicTrialSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = React.useState(true);
  const [slotsError, setSlotsError] = React.useState('');

  const [selectedSlotId, setSelectedSlotId] = React.useState('');
  const [visitorName, setVisitorName] = React.useState('');
  const [mobile, setMobile] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [fitnessGoal, setFitnessGoal] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [paying, setPaying] = React.useState(false);
  const [paymentMessage, setPaymentMessage] = React.useState('');
  const [formError, setFormError] = React.useState('');
  const [createdBooking, setCreatedBooking] = React.useState<PublicTrialBooking | null>(null);

  // Lookup / reschedule / cancel
  const [lookupRef, setLookupRef] = React.useState('');
  const [lookupMobile, setLookupMobile] = React.useState('');
  const [lookupLoading, setLookupLoading] = React.useState(false);
  const [lookupError, setLookupError] = React.useState('');
  const [lookupNotice, setLookupNotice] = React.useState('');
  const [lookupResult, setLookupResult] = React.useState<PublicTrialBooking | null>(null);
  const [rescheduleSlotId, setRescheduleSlotId] = React.useState('');

  const loadSlots = React.useCallback(async () => {
    setSlotsLoading(true);
    setSlotsError('');
    try {
      const data = await trialsApi.listSlots();
      setSlots(data);
      const firstOpen = data.find((s) => s.remaining_capacity > 0);
      if (firstOpen) setSelectedSlotId((prev) => prev || firstOpen.id);
    } catch (err) {
      setSlotsError(
        err instanceof Error
          ? err.message
          : 'Could not load available trial slots from the server.'
      );
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const data = await trialsApi.listSlots();
        if (!active) return;
        setSlots(data);
        const firstOpen = data.find((s) => s.remaining_capacity > 0);
        if (firstOpen) setSelectedSlotId(firstOpen.id);
      } catch (err) {
        if (!active) return;
        setSlotsError(
          err instanceof Error
            ? err.message
            : 'Could not load available trial slots from the server.'
        );
      } finally {
        if (active) setSlotsLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  const handlePayRazorpay = async (
    bookingRef: string,
    phone: string,
    onUpdate: (updated: PublicTrialBooking) => void,
    onErr: (msg: string) => void
  ) => {
    setPaying(true);
    setPaymentMessage('');
    onErr('');
    try {
      const order = await trialsApi.createPaymentOrder(bookingRef, phone);
      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        onErr('Could not load Razorpay Checkout.js. Check your internet connection and retry.');
        return;
      }

      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount_paise,
        currency: order.currency,
        name: 'FITZONE',
        description: `Trial Session Fee (${order.booking_reference})`,
        order_id: order.order_id,
        prefill: {
          name: order.customer_name,
          email: order.customer_email || undefined,
          contact: order.customer_phone,
        },
        theme: { color: '#FF6B1A' },
        handler: async (resp: RazorpayCheckoutSuccess) => {
          try {
            const verified = await trialsApi.verifyPayment({
              booking_reference: order.booking_reference,
              provider_order_id: resp.razorpay_order_id,
              provider_payment_id: resp.razorpay_payment_id,
              signature: resp.razorpay_signature,
            });
            onUpdate(verified);
            setPaymentMessage(verified.message);
            await loadSlots();
          } catch (err) {
            onErr(
              err instanceof Error
                ? err.message
                : 'Payment verification failed on the server. Booking remains unconfirmed.'
            );
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaymentMessage(
              'Payment cancelled or closed before completion. Your booking remains PENDING until verified.'
            );
            setPaying(false);
          },
        },
      });

      rzp.on('payment.failed', (resp) => {
        onErr(
          resp?.error?.description ||
            'Razorpay Test Mode payment failed. No booking was confirmed.'
        );
        setPaying(false);
      });

      rzp.open();
    } catch (err) {
      onErr(
        err instanceof Error
          ? err.message
          : 'Unable to initiate Razorpay Test Mode checkout.'
      );
      setPaying(false);
    }
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setCreatedBooking(null);

    if (!selectedSlotId) {
      setFormError('Please select an available trial time slot.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await trialsApi.createBooking({
        trial_slot_id: selectedSlotId,
        full_name: visitorName.trim(),
        mobile: mobile.trim(),
        email: email.trim() || undefined,
        fitness_goal: fitnessGoal.trim() || undefined,
      });
      setCreatedBooking(result);
      await loadSlots();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to create booking. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupNotice('');
    setLookupResult(null);
    setLookupLoading(true);
    try {
      const data = await trialsApi.lookupBooking(lookupRef.trim(), lookupMobile.trim());
      setLookupResult(data);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Booking not found.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleReschedule = async () => {
    if (!lookupResult || !rescheduleSlotId) return;
    setLookupLoading(true);
    setLookupError('');
    setLookupNotice('');
    try {
      const updated = await trialsApi.rescheduleBooking(
        lookupResult.booking_reference,
        lookupMobile.trim(),
        rescheduleSlotId
      );
      setLookupResult(updated);
      setLookupNotice(updated.message);
      await loadSlots();
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Unable to reschedule booking.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!lookupResult) return;
    setLookupLoading(true);
    setLookupError('');
    setLookupNotice('');
    try {
      const updated = await trialsApi.cancelBooking(
        lookupResult.booking_reference,
        lookupMobile.trim()
      );
      setLookupResult(updated);
      setLookupNotice(updated.message);
      await loadSlots();
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="mb-8 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-orange-400">
            ₹199 Guided Trial Session
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold uppercase text-white sm:text-4xl">
            Book Your Trial Slot
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Reschedule or cancel up to 2 hours before your slot. Paid cancellations more than 24
            hours in advance qualify for a refund request.
          </p>
        </div>

        <div className="mb-6 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => setTab('book')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'book'
                ? 'bg-orange-500 text-zinc-950'
                : 'border border-zinc-800 bg-[#121216] text-zinc-300 hover:border-orange-500/50'
            }`}
          >
            <Calendar className="mr-1.5 inline h-4 w-4" /> Book Trial Slot
          </button>
          <button
            type="button"
            onClick={() => setTab('lookup')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'lookup'
                ? 'bg-orange-500 text-zinc-950'
                : 'border border-zinc-800 bg-[#121216] text-zinc-300 hover:border-orange-500/50'
            }`}
          >
            <Search className="mr-1.5 inline h-4 w-4" /> Manage Booking
          </button>
        </div>

        {tab === 'book' ? (
          <div className="space-y-6 rounded-2xl border border-zinc-800 bg-[#121216] p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Available Time Slots</h2>
              <button
                type="button"
                onClick={loadSlots}
                disabled={slotsLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-orange-500/60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${slotsLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {slotsError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                {slotsError}
              </div>
            )}

            {slotsLoading ? (
              <div className="flex items-center justify-center py-8 text-sm text-zinc-400">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-500" />
                Loading live trial slots...
              </div>
            ) : slots.length === 0 ? (
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 text-center text-sm text-zinc-400">
                No upcoming trial slots are published yet. Please check back later or contact the
                gym directly.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {slots.map((slot) => {
                  const full = slot.remaining_capacity <= 0;
                  const active = selectedSlotId === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={full}
                      onClick={() => setSelectedSlotId(slot.id)}
                      className={`rounded-xl border p-3.5 text-left transition ${
                        full
                          ? 'cursor-not-allowed border-zinc-800 bg-zinc-950/60 opacity-50'
                          : active
                          ? 'border-orange-500 bg-orange-500/10'
                          : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                      }`}
                    >
                      <p className="text-xs font-semibold text-orange-400">{slot.slot_date}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-white">
                        <Clock className="h-3.5 w-3.5 text-zinc-400" />
                        {slot.start_time} – {slot.end_time}
                      </p>
                      <p className="mt-1 text-xs text-zinc-400">
                        {full ? 'Full' : `${slot.remaining_capacity} of ${slot.capacity} left`}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleBook} className="space-y-4 border-t border-zinc-800 pt-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  required
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Full name"
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
                <input
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="10-digit Indian mobile"
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
                <input
                  value={fitnessGoal}
                  onChange={(e) => setFitnessGoal(e.target.value)}
                  placeholder="Fitness goal (optional)"
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>

              {formError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300"
                >
                  {formError}
                </p>
              )}

              {paymentMessage && (
                <p className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-200">
                  {paymentMessage}
                </p>
              )}

              {createdBooking && (
                <div
                  role="status"
                  className={`space-y-2 rounded-xl border p-4 text-sm ${
                    createdBooking.payment_status === 'PAID'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-100'
                  }`}
                >
                  <p className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="h-4 w-4" /> Slot Reserved — {createdBooking.booking_reference}
                  </p>
                  <p className="text-xs">{createdBooking.message}</p>
                  <p className="font-mono text-xs">
                    Status: {createdBooking.booking_status} • Payment: {createdBooking.payment_status} • Fee: ₹{createdBooking.amount}
                  </p>
                  {createdBooking.payment_status !== 'PAID' &&
                    createdBooking.booking_status !== 'CANCELLED' && (
                      <button
                        type="button"
                        disabled={paying}
                        onClick={() =>
                          handlePayRazorpay(
                            createdBooking.booking_reference,
                            mobile.trim(),
                            setCreatedBooking,
                            setFormError
                          )
                        }
                        className="mt-2 inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50"
                      >
                        {paying ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CreditCard className="h-3.5 w-3.5" />
                        )}
                        {paying ? 'Opening Razorpay...' : 'Pay ₹199 (Test Mode)'}
                      </button>
                    )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || slots.length === 0 || !selectedSlotId}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                {submitting ? 'Reserving Slot...' : 'Reserve Trial Slot (₹199)'}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6 rounded-2xl border border-zinc-800 bg-[#121216] p-6 sm:p-8">
            <form onSubmit={handleLookup} className="grid gap-3 sm:grid-cols-3">
              <input
                required
                value={lookupRef}
                onChange={(e) => setLookupRef(e.target.value)}
                placeholder="Booking Ref (e.g. FZ-TR-XXXXXX)"
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
              <input
                required
                value={lookupMobile}
                onChange={(e) => setLookupMobile(e.target.value)}
                placeholder="Registered Mobile"
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50"
              >
                {lookupLoading ? 'Checking...' : 'Find Booking'}
              </button>
            </form>

            {lookupError && (
              <p
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300"
              >
                {lookupError}
              </p>
            )}
            {lookupNotice && (
              <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                {lookupNotice}
              </p>
            )}

            {lookupResult && (
              <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-lg font-bold text-white">
                    {lookupResult.booking_reference}
                  </p>
                  <span className="rounded-full border border-orange-500/30 bg-orange-500/15 px-3 py-0.5 text-xs font-semibold text-orange-300">
                    {lookupResult.booking_status}
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  Slot: {lookupResult.slot_date} ({lookupResult.start_time} – {lookupResult.end_time}) • Payment:{' '}
                  {lookupResult.payment_status} • Fee: ₹{lookupResult.amount}
                </p>

                {lookupResult.booking_status !== 'CANCELLED' &&
                  lookupResult.booking_status !== 'COMPLETED' && (
                    <div className="space-y-3 border-t border-zinc-800 pt-3">
                      {lookupResult.payment_status !== 'PAID' && (
                        <button
                          type="button"
                          disabled={paying}
                          onClick={() =>
                            handlePayRazorpay(
                              lookupResult.booking_reference,
                              lookupMobile.trim(),
                              setLookupResult,
                              setLookupError
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          {paying ? 'Opening Razorpay...' : 'Pay ₹199 (Test Mode)'}
                        </button>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={rescheduleSlotId}
                          onChange={(e) => setRescheduleSlotId(e.target.value)}
                          className="flex-1 rounded-lg border border-zinc-700 bg-[#121216] px-3 py-2 text-xs text-white"
                        >
                          <option value="">Select a new slot to reschedule...</option>
                          {slots
                            .filter((s) => s.remaining_capacity > 0)
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.slot_date} • {s.start_time}–{s.end_time} ({s.remaining_capacity} left)
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          disabled={lookupLoading || !rescheduleSlotId}
                          onClick={handleReschedule}
                          className="rounded-lg border border-orange-500/40 bg-orange-500/15 px-3 py-2 text-xs font-semibold text-orange-300 hover:bg-orange-500/25 disabled:opacity-50"
                        >
                          Reschedule
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={lookupLoading}
                        onClick={handleCancel}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Cancel Booking
                      </button>
                    </div>
                  )}
              </div>
            )}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
