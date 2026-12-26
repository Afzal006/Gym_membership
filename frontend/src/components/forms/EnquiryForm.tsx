'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, AlertCircle, Send, Info, Loader2 } from 'lucide-react';
import { enquirySchema, EnquiryFormValues } from '@/lib/validation';
import { API_CONFIG } from '@/services/api/config';

interface EnquiryApiSuccess {
  success: boolean;
  message: string;
  enquiry_id: string;
  customer_id: string;
  status: string;
  is_returning_customer: boolean;
  enquiries_today_count: number;
}

export function EnquiryForm({ defaultMessage = '' }: { defaultMessage?: string }) {
  const [submitState, setSubmitState] = React.useState<'idle' | 'success' | 'error'>('idle');
  const [apiResponse, setApiResponse] = React.useState<EnquiryApiSuccess | null>(null);
  const [submittedName, setSubmittedName] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState('');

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
      email: '',
      fitnessGoal: '',
      membershipInterest: '',
      preferredContactTime: 'Evening (5 PM - 9 PM)',
      message: defaultMessage,
    },
  });

  const onSubmit = async (data: EnquiryFormValues) => {
    setSubmitState('idle');
    setErrorMessage('');
    setApiResponse(null);

    try {
      const response = await fetch(`${API_CONFIG.baseUrl}/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: data.fullName,
          mobile: data.mobile,
          preferred_contact_time: data.preferredContactTime,
          message: data.message,
          email: data.email || null,
          fitness_goal: data.fitnessGoal || null,
          membership_interest: data.membershipInterest || null,
        }),
      });

      const body = await response.json().catch(() => null);

      if (!response.ok) {
        const msg =
          (body && typeof body.message === 'string' && body.message) ||
          (body && typeof body.detail === 'string' && body.detail) ||
          'Unable to submit your enquiry. Please check your details and try again.';
        setErrorMessage(msg);
        setSubmitState('error');
        return;
      }

      setSubmittedName(data.fullName);
      setApiResponse(body as EnquiryApiSuccess);
      setSubmitState('success');
      reset({
        fullName: '',
        mobile: '',
        email: '',
        fitnessGoal: '',
        membershipInterest: '',
        preferredContactTime: 'Evening (5 PM - 9 PM)',
        message: '',
      });
    } catch {
      setErrorMessage(
        'Could not reach the FITZONE backend server. Please verify the API is running and try again.'
      );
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

      {submitState === 'success' && apiResponse && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div className="space-y-1">
              <p className="font-semibold text-emerald-300">Enquiry Saved Successfully</p>
              <p className="text-emerald-200/90">
                Thank you, <span className="font-medium">{submittedName}</span>. {apiResponse.message}
              </p>
              <p className="font-mono text-xs text-emerald-300">
                Enquiry ID: {apiResponse.enquiry_id}
              </p>
              <p className="text-xs text-emerald-200/80">
                Status: <strong>{apiResponse.status}</strong> • Today&apos;s enquiries for this
                number: <strong>{apiResponse.enquiries_today_count}/3</strong>
              </p>
            </div>
          </div>
        </div>
      )}

      {submitState === 'error' && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <span>{errorMessage || 'Something went wrong. Please try again.'}</span>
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
            <label
              htmlFor="preferredContactTime"
              className="mb-1.5 block text-sm font-medium text-zinc-200"
            >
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

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-zinc-200">
              Email (Optional)
            </label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              {...register('email')}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="fitnessGoal" className="mb-1.5 block text-sm font-medium text-zinc-200">
              Fitness Goal (Optional)
            </label>
            <select
              id="fitnessGoal"
              {...register('fitnessGoal')}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            >
              <option value="">Select goal</option>
              <option value="Weight loss">Weight loss</option>
              <option value="Muscle gain">Muscle gain</option>
              <option value="General fitness">General fitness</option>
              <option value="Sport">Sport conditioning</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="membershipInterest"
              className="mb-1.5 block text-sm font-medium text-zinc-200"
            >
              Interest (Optional)
            </label>
            <select
              id="membershipInterest"
              {...register('membershipInterest')}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            >
              <option value="">Select plan / interest</option>
              <option value="Monthly Flex">Monthly Flex</option>
              <option value="Quarterly Transform">Quarterly Transform</option>
              <option value="Annual Peak">Annual Peak</option>
              <option value="Personal Training">Personal Training</option>
              <option value="₹199 Trial Pass">₹199 Trial Pass</option>
            </select>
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
            Max <strong>3 enquiries per mobile number per day</strong>. Repeat enquiries from an
            existing mobile number are linked to your existing customer profile instead of creating
            duplicates.
          </span>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-orange-400 disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Submitting Enquiry...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Submit Enquiry
            </>
          )}
        </button>
      </form>
    </div>
  );
}
