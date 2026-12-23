'use client';

import React from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  CreditCard,
  Search,
  Sparkles,
  Users,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { TRIAL_SLOTS_TEMPLATE } from '@/data/crm';
import {
  getSlotsForDate,
  isValidIndianMobile,
  saveTrialBookings,
  useTrialBookings,
} from '@/lib/trialBookingStore';
import { TrialBooking } from '@/types';
import { generateDemoBookingCode } from '@/lib/utils';

type Tab = 'book' | 'conversational' | 'lookup';

export default function BookingPage() {
  const [tab, setTab] = React.useState<Tab>('book');
  const bookings = useTrialBookings();

  // Standard booking form
  const [date, setDate] = React.useState('2026-12-24');
  const [selectedSlotId, setSelectedSlotId] = React.useState('slot-1');
  const [visitorName, setVisitorName] = React.useState('');
  const [mobile, setMobile] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [fitnessGoal, setFitnessGoal] = React.useState('');
  const [error, setError] = React.useState('');
  const [createdBooking, setCreatedBooking] = React.useState<TrialBooking | null>(null);

  // Conversational AI booking helper (Feature 2 - Mock)
  const [aiPrompt, setAiPrompt] = React.useState('Tomorrow evening around 6:30 PM');
  const [aiSuggestedSlot, setAiSuggestedSlot] = React.useState(TRIAL_SLOTS_TEMPLATE[4]);

  // Lookup
  const [lookupCode, setLookupCode] = React.useState('DEMO-TR-8K4M2P');
  const [lookupResult, setLookupResult] = React.useState<TrialBooking | null>(null);
  const [lookupMessage, setLookupMessage] = React.useState('');
  const [rescheduleDate, setRescheduleDate] = React.useState('2026-12-26');

  const slots = React.useMemo(() => getSlotsForDate(date, bookings), [date, bookings]);
  const selectedSlot = slots.find((s) => s.id === selectedSlotId) || slots[0];
  const displayedLookup =
    lookupResult || bookings.find((b) => b.bookingCode.toLowerCase() === lookupCode.trim().toLowerCase()) || null;

  const handleConfirmDemo = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (visitorName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidIndianMobile(mobile)) {
      setError('Please enter a valid 10-digit Indian mobile number (starting with 6–9).');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address or leave it blank.');
      return;
    }
    if (!selectedSlot || selectedSlot.remaining <= 0) {
      setError('Selected time slot is full. Please choose another available slot.');
      return;
    }
    const duplicate = bookings.some(
      (b) =>
        b.status !== 'Cancelled' &&
        b.date === date &&
        b.slotId === selectedSlot.id &&
        b.mobile === mobile.trim()
    );
    if (duplicate) {
      setError('You already have an active demo booking for this date and slot.');
      return;
    }

    const demoCode = generateDemoBookingCode();
    const newBooking: TrialBooking = {
      id: `tb-${Date.now()}`,
      bookingCode: demoCode,
      visitorName: visitorName.trim(),
      mobile: mobile.trim(),
      email: email.trim() || undefined,
      fitnessGoal: fitnessGoal.trim() || undefined,
      date,
      slotId: selectedSlot.id,
      slotLabel: `${selectedSlot.timeRange} (${selectedSlot.label})`,
      feeAmount: 199,
      paymentStatus: 'Pending Verification',
      status: 'Pending Backend Verification',
      assignedStaffId: 'staff-1',
      assignedStaffName: 'Kavya Subramanian',
      createdAt: new Date().toISOString(),
    };

    saveTrialBookings([newBooking, ...bookings]);
    setCreatedBooking(newBooking);
    setLookupCode(demoCode);
    setLookupResult(newBooking);
  };

  const handleAiInterpret = () => {
    const q = aiPrompt.toLowerCase();
    if (q.includes('morning') || q.includes('6') || q.includes('7')) {
      setAiSuggestedSlot(TRIAL_SLOTS_TEMPLATE[0]);
    } else if (q.includes('ladies') || q.includes('9')) {
      setAiSuggestedSlot(TRIAL_SLOTS_TEMPLATE[1]);
    } else if (q.includes('afternoon') || q.includes('4') || q.includes('5')) {
      setAiSuggestedSlot(TRIAL_SLOTS_TEMPLATE[3]);
    } else {
      setAiSuggestedSlot(TRIAL_SLOTS_TEMPLATE[4]);
    }
  };

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setLookupMessage('');
    const found = bookings.find(
      (b) => b.bookingCode.toLowerCase() === lookupCode.trim().toLowerCase()
    );
    if (!found) {
      setLookupResult(null);
      setLookupMessage('No demonstration booking found with that code.');
    } else {
      setLookupResult(found);
    }
  };

  const handleRescheduleDemo = () => {
    if (!displayedLookup) return;
    const updated: TrialBooking = {
      ...displayedLookup,
      date: rescheduleDate,
      status: 'Rescheduled',
    };
    saveTrialBookings(bookings.map((b) => (b.id === updated.id ? updated : b)));
    setLookupResult(updated);
    setLookupMessage('Reschedule request saved in demo state (backend verification required in Phase 2).');
  };

  const handleCancelDemo = () => {
    if (!displayedLookup) return;
    const updated: TrialBooking = {
      ...displayedLookup,
      status: 'Cancelled',
      paymentStatus: 'Refund Eligible',
    };
    saveTrialBookings(bookings.map((b) => (b.id === updated.id ? updated : b)));
    setLookupResult(updated);
    setLookupMessage('Cancellation request saved in demo state. Refund eligibility verified by backend.');
  };

  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
            Single-Day Trial Pass • ₹199
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase text-white sm:text-5xl">
            Book Your Trial Visit
          </h1>
          <p className="mt-3 text-sm text-zinc-400">
            Experience the strength floor, cardio deck, or ladies-only studio before committing.
            Demonstration UI only — no real payment is processed and no booking is confirmed without
            future backend verification.
          </p>
        </div>

        {/* Policies */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4 text-xs text-zinc-300">
            <strong className="text-orange-400">2-Hour Policy:</strong> Rescheduling and cancellation
            are permitted up to 2 hours before the trial slot.
          </div>
          <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4 text-xs text-zinc-300">
            <strong className="text-orange-400">24-Hour Refund:</strong> Cancellation more than 24
            hours before the slot is eligible for a refund.
          </div>
          <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4 text-xs text-zinc-300">
            <strong className="text-lime-400">₹199 Adjustment:</strong> Adjusted against your
            membership fee if you join within 7 days.
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-8 flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
          <button
            type="button"
            onClick={() => setTab('book')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'book'
                ? 'bg-orange-500 text-zinc-950'
                : 'border border-zinc-800 bg-[#121216] text-zinc-300 hover:border-zinc-600'
            }`}
          >
            Standard Booking
          </button>
          <button
            type="button"
            onClick={() => setTab('conversational')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'conversational'
                ? 'bg-orange-500 text-zinc-950'
                : 'border border-zinc-800 bg-[#121216] text-zinc-300 hover:border-zinc-600'
            }`}
          >
            <Sparkles className="h-4 w-4" /> AI Conversational Booking (Demo)
          </button>
          <button
            type="button"
            onClick={() => setTab('lookup')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'lookup'
                ? 'bg-orange-500 text-zinc-950'
                : 'border border-zinc-800 bg-[#121216] text-zinc-300 hover:border-zinc-600'
            }`}
          >
            <Search className="h-4 w-4" /> Lookup / Reschedule / Cancel
          </button>
        </div>

        {tab === 'book' && (
          <div className="mt-8 grid gap-8 lg:grid-cols-5">
            <form
              onSubmit={handleConfirmDemo}
              className="space-y-6 rounded-2xl border border-zinc-800 bg-[#121216] p-6 lg:col-span-3"
            >
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-200">
                  1. Select Trial Date
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-zinc-500" />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 py-2.5 pr-3 pl-10 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-200">
                  2. Choose Available Slot (Demo Capacity)
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {slots.map((slot) => {
                    const active = slot.id === selectedSlotId;
                    const full = slot.remaining <= 0;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={full}
                        onClick={() => setSelectedSlotId(slot.id)}
                        className={`rounded-xl border p-3.5 text-left transition ${
                          full
                            ? 'cursor-not-allowed border-zinc-800/60 bg-zinc-950/40 opacity-50'
                            : active
                            ? 'border-orange-500 bg-orange-500/10'
                            : 'border-zinc-800 bg-zinc-950 hover:border-zinc-600'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-white">{slot.timeRange}</span>
                          {full ? (
                            <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-red-300">
                              Full
                            </span>
                          ) : slot.isPeak ? (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                              Peak
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-zinc-400">{slot.label}</p>
                        <p className={`mt-2 inline-flex items-center gap-1 text-[11px] ${full ? 'text-red-400' : 'text-lime-400'}`}>
                          <Users className="h-3 w-3" /> {slot.remaining} of {slot.capacity} spots left (demo)
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-zinc-200">
                    3. Visitor Name *
                  </label>
                  <input
                    type="text"
                    value={visitorName}
                    onChange={(e) => setVisitorName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-zinc-200">
                    4. Mobile Number (10 digits) *
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9840123456"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-zinc-200">
                    5. Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-zinc-200">
                    6. Fitness Goal (Optional)
                  </label>
                  <select
                    value={fitnessGoal}
                    onChange={(e) => setFitnessGoal(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
                  >
                    <option value="">Select goal (optional)</option>
                    <option value="Weight loss">Weight loss</option>
                    <option value="Muscle gain">Muscle gain</option>
                    <option value="General fitness">General fitness</option>
                    <option value="Sport">Sport conditioning</option>
                  </select>
                </div>
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}

              <button
                type="submit"
                className="w-full rounded-lg bg-orange-500 px-5 py-3 text-sm font-bold text-zinc-950 transition hover:bg-orange-400"
              >
                Confirm Trial Request (Demo — No Payment Charged)
              </button>
            </form>

            {/* Summary & Payment Placeholder */}
            <div className="space-y-5 lg:col-span-2">
              <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-6">
                <h2 className="font-display text-2xl font-bold uppercase text-white">
                  Booking Summary
                </h2>
                <div className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Date</span>
                    <span className="text-white">{date}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Time Slot</span>
                    <span className="text-white">{selectedSlot.timeRange}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Category</span>
                    <span className="text-white">{selectedSlot.label}</span>
                  </div>
                  <div className="flex justify-between border-t border-zinc-800 pt-3">
                    <span className="font-semibold text-white">Trial Pass Fee</span>
                    <span className="font-display text-2xl font-extrabold text-orange-400">
                      ₹199
                    </span>
                  </div>
                </div>

                {/* Payment Placeholder */}
                <div className="mt-5 rounded-xl border border-dashed border-zinc-700 bg-zinc-950 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
                    <CreditCard className="h-4 w-4 text-orange-400" />
                    Payment Checkout Placeholder
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-500">
                    No real payment gateway is connected in Phase 1. Do not enter card or UPI details.
                    Backend verification will happen in Phase 2.
                  </p>
                </div>
              </div>

              {createdBooking && (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-sm">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                    <div>
                      <p className="font-bold text-amber-300">
                        Pending Backend Verification (Demo)
                      </p>
                      <p className="mt-1 text-xs text-amber-100/90">
                        This booking is NOT confirmed or paid. In Phase 2, FastAPI will verify slot
                        availability and ₹199 payment before confirming.
                      </p>
                      <div className="mt-3 rounded-lg bg-zinc-950/80 px-3 py-2 font-mono text-xs text-white">
                        Demo Code: <span className="text-orange-400">{createdBooking.bookingCode}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'conversational' && (
          <div className="mt-8 rounded-2xl border border-zinc-800 bg-[#121216] p-6">
            <div className="flex items-center gap-2 text-orange-400">
              <Sparkles className="h-5 w-5" />
              <h2 className="text-lg font-bold text-white">
                AI Feature 2 — Conversational Trial Booking (Demo)
              </h2>
            </div>
            <p className="mt-1 text-sm text-zinc-400">
              Describe your preferred date and time in natural language. The UI shows a suggested demo
              slot and requires explicit confirmation.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
                placeholder="e.g., Tomorrow evening around 6:30 PM"
              />
              <button
                type="button"
                onClick={handleAiInterpret}
                className="rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-orange-400"
              >
                Find Demo Slot
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Suggested Demo Slot
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-base font-bold text-white">
                    {aiSuggestedSlot.timeRange} — {aiSuggestedSlot.label}
                  </p>
                  <p className="text-xs text-lime-400">
                    {aiSuggestedSlot.remaining} spots remaining (demo data)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSlotId(aiSuggestedSlot.id);
                    setTab('book');
                  }}
                  className="rounded-lg border border-orange-500/60 bg-orange-500/10 px-4 py-2 text-xs font-semibold text-orange-300 hover:bg-orange-500/20"
                >
                  Continue to Summary & Confirm →
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'lookup' && (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-6">
              <h2 className="text-lg font-bold text-white">Booking Lookup</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Try sample code <span className="font-mono text-orange-400">DEMO-TR-8K4M2P</span> or
                a code you just created.
              </p>
              <form onSubmit={handleLookup} className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="DEMO-TR-XXXXXX"
                  className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 font-mono text-sm text-white focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-orange-400"
                >
                  Search
                </button>
              </form>
              {lookupMessage && (
                <p className="mt-3 text-xs text-amber-300">{lookupMessage}</p>
              )}
            </div>

            {displayedLookup && (
              <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-orange-400">
                    {displayedLookup.bookingCode}
                  </span>
                  <span className="rounded-full bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200">
                    {displayedLookup.status}
                  </span>
                </div>
                <div className="grid gap-2 text-sm text-zinc-300">
                  <p><span className="text-zinc-500">Visitor:</span> {displayedLookup.visitorName}</p>
                  <p><span className="text-zinc-500">Mobile:</span> {displayedLookup.mobile}</p>
                  <p className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-orange-400" />
                    {displayedLookup.date} • {displayedLookup.slotLabel}
                  </p>
                  <p>
                    <span className="text-zinc-500">Payment Status:</span>{' '}
                    <span className="text-amber-300">{displayedLookup.paymentStatus}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-4">
                  <input
                    type="date"
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleRescheduleDemo}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-white hover:border-orange-500"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Reschedule (Demo)
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelDemo}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel (Demo)
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
