'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, AlertCircle, Send, Info } from 'lucide-react';
import { enquirySchema, EnquiryFormValues } from '@/lib/validation';

export function EnquiryForm({ defaultMessage = '' }: { defaultMessage?: string }) {
  const [submitState, setSubmitState] = React.useState<'idle' | 'success' | 'error'>('idle');
  const [submittedData, setSubmittedData] = React.useState<EnquiryFormValues | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      fullName: '',
      mobile: '',
      preferredContactTime: 'Evening (5 PM - 9 PM)',
      message: defaultMessage,
    },
  });

  const onSubmit = async (data: EnquiryFormValues) => {
    try {
      setSubmitState('idle');
      // Phase 1: simulated frontend delay only. No backend/database writes.
      await new Promise((res) => setTimeout(res, 400));
      setSubmittedData(data);
      setSubmitState('success');
      reset({
        fullName: '',
        mobile: '',
        preferredContactTime: 'Evening (5 PM - 9 PM)',
        message: '',
      });
    } catch {
      setSubmitState('error');
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-6 sm:p-8">
      <div className="mb-6">
        <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
          Send an Enquiry
        </h3>
        <p className="mt-1 text-sm text-zinc-400">
          Have a question about plans, timings, or personal training? Leave your details below.
        </p>
      </div>

      {submitState === 'success' && submittedData && (
        <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <p className="font-semibold text-emerald-300">Demo Enquiry Captured (Not Persisted)</p>
              <p className="mt-1 text-emerald-200/90">
                Thank you, <span className="font-medium">{submittedData.fullName}</span>. In Phase 2,
                FastAPI will record this enquiry for <span className="font-mono">{submittedData.mobile}</span>,
                enforce the 3-enquiries/day limit, and append repeat enquiries to your existing lead history.
              </p>
            </div>
          </div>
        </div>
      )}

      {submitState === 'error' && (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-400" />
            <span>Something went wrong while validating your enquiry. Please try again.</span>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium text-zinc-200">
            Full Name *
          </label>
          <input
            id="fullName"
            type="text"
            placeholder="e.g., Arjun Kumar"
            {...register('fullName')}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-red-400">{errors.fullName.message}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="mobile" className="mb-1.5 block text-sm font-medium text-zinc-200">
              Indian Mobile Number (10 digits) *
            </label>
            <input
              id="mobile"
              type="tel"
              maxLength={10}
              placeholder="e.g., 9840123456"
              {...register('mobile')}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
            />
            {errors.mobile && (
              <p className="mt-1 text-xs text-red-400">{errors.mobile.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="preferredContactTime" className="mb-1.5 block text-sm font-medium text-zinc-200">
              Preferred Contact Time *
            </label>
            <select
              id="preferredContactTime"
              {...register('preferredContactTime')}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            >
              <option value="Morning (6 AM - 10 AM)">Morning (6 AM - 10 AM)</option>
              <option value="Midday (10 AM - 2 PM)">Midday (10 AM - 2 PM)</option>
              <option value="Afternoon (2 PM - 5 PM)">Afternoon (2 PM - 5 PM)</option>
              <option value="Evening (5 PM - 9 PM)">Evening (5 PM - 9 PM)</option>
            </select>
            {errors.preferredContactTime && (
              <p className="mt-1 text-xs text-red-400">{errors.preferredContactTime.message}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="message" className="mb-1.5 block text-sm font-medium text-zinc-200">
            Enquiry Message *
          </label>
          <textarea
            id="message"
            rows={4}
            placeholder="Tell us your goal, preferred batch, or question (English, Tamil, or Tanglish)..."
            {...register('message')}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
          />
          {errors.message && (
            <p className="mt-1 text-xs text-red-400">{errors.message.message}</p>
          )}
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-xs text-zinc-400">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-orange-400" />
          <span>
            Future backend rules: Max <strong>3 enquiries per mobile number per day</strong>. Repeat enquiries
            from an existing mobile number are appended to that lead&apos;s history instead of creating duplicates.
          </span>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-orange-400 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {isSubmitting ? 'Validating...' : 'Submit Enquiry (Demo)'}
        </button>
      </form>
    </div>
  );
}
