'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CreditCard,
  Flame,
  Loader2,
  Users,
  X,
} from 'lucide-react';
import {
  getSlotsForDate,
  isValidIndianMobile,
  saveTrialBookings,
  useTrialBookings,
} from '@/lib/trialBookingStore';
import { TrialBooking } from '@/types';
import { generateDemoBookingCode } from '@/lib/utils';

interface TrialBookingModalProps {
  open: boolean;
  onClose: () => void;
}

type Step = 'form' | 'payment' | 'confirmed';

export function TrialBookingModal({ open, onClose }: TrialBookingModalProps) {
  const bookings = useTrialBookings();
  const [step, setStep] = React.useState<Step>('form');
  const [date, setDate] = React.useState('2026-12-24');
  const [selectedSlotId, setSelectedSlotId] = React.useState('');
  const [visitorName, setVisitorName] = React.useState('');
  const [mobile, setMobile] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [fitnessGoal, setFitnessGoal] = React.useState('');
  const [error, setError] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [createdBooking, setCreatedBooking] = React.useState<TrialBooking | null>(null);

  const slots = React.useMemo(() => getSlotsForDate(date, bookings), [date, bookings]);
  const selectedSlot = slots.find((s) => s.id === selectedSlotId) || null;

  const resetAndClose = () => {
    setStep('form');
    setError('');
    setSubmitting(false);
    setCreatedBooking(null);
    onClose();
  };

  if (!open) return null;

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (visitorName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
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
    if (!date) {
      setError('Please select a preferred trial date.');
      return;
    }
    if (!selectedSlot) {
      setError('Please select an available trial time slot.');
      return;
    }
    if (selectedSlot.remaining <= 0) {
      setError('This time slot is full. Please choose another available slot.');
      return;
    }
    const isDuplicate = bookings.some(
      (b) =>
        b.status !== 'Cancelled' &&
        b.date === date &&
        b.slotId === selectedSlot.id &&
        b.mobile === mobile.trim()
    );
    if (isDuplicate) {
      setError('You already have an active demo booking for this date and time slot.');
      return;
    }

    setStep('payment');
  };

  const handleConfirmDemoPayment = () => {
    if (!selectedSlot) return;
    setSubmitting(true);
    setError('');

    setTimeout(() => {
      const bookingCode = generateDemoBookingCode();
      const newBooking: TrialBooking = {
        id: `tb-${Date.now()}`,
        bookingCode,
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
        notes: fitnessGoal.trim() ? `Goal: ${fitnessGoal.trim()}` : undefined,
      };

      saveTrialBookings([newBooking, ...bookings]);
      setCreatedBooking(newBooking);
      setSubmitting(false);
      setStep('confirmed');
    }, 450);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trial-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-outline-variant bg-surface-container p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-outline-variant pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
              <Flame className="h-3.5 w-3.5 fill-primary" /> ₹199 Guided Trial Pass
            </p>
            <h2 id="trial-modal-title" className="mt-1 font-display text-2xl font-black uppercase text-on-surface">
              {step === 'form' && 'Book Your Trial Session'}
              {step === 'payment' && 'Review & Demo Payment'}
              {step === 'confirmed' && 'Booking Request Saved'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close trial booking modal"
            className="rounded-lg p-1.5 text-on-surface-variant transition hover:bg-surface-container-high hover:text-on-surface"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step 1: Form */}
        {step === 'form' && (
          <form onSubmit={handleProceedToPayment} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="tm-name" className="mb-1 block text-xs font-medium text-on-surface-variant">
                  Customer Name *
                </label>
                <input
                  id="tm-name"
                  type="text"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="tm-mobile" className="mb-1 block text-xs font-medium text-on-surface-variant">
                  Indian Mobile Number *
                </label>
                <input
                  id="tm-mobile"
                  type="tel"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="9840123456"
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3.5 py-2.5 font-mono text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="tm-email" className="mb-1 block text-xs font-medium text-on-surface-variant">
                  Email Address (Optional)
                </label>
                <input
                  id="tm-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="tm-goal" className="mb-1 block text-xs font-medium text-on-surface-variant">
                  Fitness Goal (Optional)
                </label>
                <select
                  id="tm-goal"
                  value={fitnessGoal}
                  onChange={(e) => setFitnessGoal(e.target.value)}
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="">Select goal (optional)</option>
                  <option value="Weight loss">Weight loss</option>
                  <option value="Muscle gain">Muscle gain</option>
                  <option value="General fitness">General fitness</option>
                  <option value="Sport">Sport conditioning</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="tm-date" className="mb-1 block text-xs font-medium text-on-surface-variant">
                Preferred Date *
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-on-surface-variant" />
                <input
                  id="tm-date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setSelectedSlotId('');
                  }}
                  className="w-full rounded-lg border border-outline-variant bg-surface py-2.5 pr-3 pl-10 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-on-surface-variant">
                Available Time Slots *
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {slots.map((slot) => {
                  const full = slot.remaining <= 0;
                  const active = selectedSlotId === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={full}
                      onClick={() => setSelectedSlotId(slot.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        full
                          ? 'cursor-not-allowed border-outline-variant/50 bg-surface/40 opacity-50'
                          : active
                          ? 'border-primary bg-primary-container/50'
                          : 'border-outline-variant bg-surface hover:border-outline'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-on-surface">{slot.timeRange}</span>
                        {full ? (
                          <span className="rounded bg-error/20 px-1.5 py-0.5 text-[10px] font-semibold text-error">
                            Full
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] text-success">
                            <Users className="h-3 w-3" /> {slot.remaining} left
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-on-surface-variant">{slot.label}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between border-t border-outline-variant pt-4">
              <div>
                <p className="text-[11px] text-on-surface-variant">Single-Day Trial Fee</p>
                <p className="font-display text-2xl font-black text-primary">₹199</p>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-primary px-6 py-3 font-label text-sm font-bold uppercase tracking-wider text-on-primary transition hover:bg-primary-hover"
              >
                Continue to Summary →
              </button>
            </div>
          </form>
        )}

        {/* Step 2: Summary & Simulated Payment */}
        {step === 'payment' && selectedSlot && (
          <div className="mt-5 space-y-4">
            <div className="space-y-2 rounded-xl border border-outline-variant bg-surface p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Name</span>
                <span className="font-semibold text-on-surface">{visitorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Mobile</span>
                <span className="font-mono text-on-surface">{mobile}</span>
              </div>
              {email && (
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Email</span>
                  <span className="text-on-surface">{email}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Date & Slot</span>
                <span className="text-on-surface">{date} • {selectedSlot.timeRange}</span>
              </div>
              {fitnessGoal && (
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Fitness Goal</span>
                  <span className="text-on-surface">{fitnessGoal}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-outline-variant pt-3">
                <span className="font-semibold text-on-surface">Trial Pass Fee</span>
                <span className="font-display text-2xl font-black text-primary">₹199</span>
              </div>
            </div>

            <div className="rounded-xl border border-dashed border-warning/50 bg-warning/10 p-4 text-xs text-warning">
              <p className="flex items-center gap-2 font-bold uppercase tracking-wider">
                <CreditCard className="h-4 w-4" /> Simulated / Demo Payment Step
              </p>
              <p className="mt-1 leading-relaxed text-on-surface-variant">
                No real payment gateway is connected and <strong>no real money is collected</strong>.
                Clicking Confirm stages a demo booking marked{' '}
                <strong>Pending Backend Verification</strong>.
              </p>
            </div>

            <div className="flex flex-wrap justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep('form')}
                className="rounded-lg border border-outline-variant px-4 py-2.5 text-xs font-semibold text-on-surface hover:border-outline"
              >
                ← Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDemoPayment}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-label text-sm font-bold uppercase tracking-wider text-on-primary transition hover:bg-primary-hover disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Booking (Demo ₹199)
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Confirmation */}
        {step === 'confirmed' && createdBooking && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-success/40 bg-success/10 p-5 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
              <p className="mt-2 font-display text-2xl font-extrabold uppercase text-on-surface">
                Demo Booking Saved
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-primary">
                {createdBooking.bookingCode}
              </p>
              <p className="mt-2 text-xs text-on-surface-variant">
                {createdBooking.date} • {createdBooking.slotLabel}
              </p>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 p-4 text-xs text-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                <strong>Status: {createdBooking.status}</strong> — Saved locally in your browser
                for this frontend demo. It now appears in the Front-desk Staff and Gym Owner
                dashboards. Real payment verification happens in the backend phase.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <Link
                href="/booking"
                onClick={resetAndClose}
                className="rounded-lg border border-outline-variant px-4 py-2.5 text-xs font-semibold text-on-surface hover:border-primary"
              >
                Lookup / Reschedule / Cancel →
              </Link>
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-lg bg-primary px-6 py-2.5 text-xs font-bold uppercase text-on-primary hover:bg-primary-hover"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
