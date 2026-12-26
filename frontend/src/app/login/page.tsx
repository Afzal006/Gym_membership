'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Zap, Shield, UserCheck, ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { useSiteContent } from '@/lib/siteContentStore';
import {
  clearAccessToken,
  fetchVerifiedProfile,
  isSupabaseClientAuthConfigured,
  signInWithSupabasePassword,
  storeAccessToken,
} from '@/lib/authSession';

export default function LoginPage() {
  const router = useRouter();
  const siteData = useSiteContent();
  const [selectedPortal, setSelectedPortal] = React.useState<'STAFF' | 'OWNER'>('STAFF');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const authConfigured = isSupabaseClientAuthConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const { accessToken } = await signInWithSupabasePassword(trimmedEmail, password);
      const profile = await fetchVerifiedProfile(accessToken);

      // Never trust the portal tab selected by the client; redirect by backend-verified role.
      if (selectedPortal === 'OWNER' && profile.role !== 'OWNER') {
        clearAccessToken();
        setError('This account does not have Gym Owner permissions.');
        return;
      }

      storeAccessToken(accessToken);
      router.push(profile.role === 'OWNER' ? '/dashboard/owner' : '/dashboard/staff');
    } catch (err) {
      clearAccessToken();
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please verify your credentials and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0B0D] px-4 py-12">
      <Link
        href="/"
        className="mb-8 inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-orange-400"
      >
        <ArrowLeft className="h-4 w-4" /> Back to {siteData.content.brandName}
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#121216] p-7 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-zinc-950">
            <Zap className="h-5 w-5 fill-zinc-950" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold uppercase text-white">
              Portal Login
            </h1>
            <p className="text-xs text-zinc-400">
              Secured by Supabase Auth (Staff &amp; Owner only)
            </p>
          </div>
        </div>

        {!authConfigured && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to{' '}
              <code className="font-mono">frontend/.env.local</code> to enable live sign-in.
            </span>
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
          <button
            type="button"
            onClick={() => {
              setSelectedPortal('STAFF');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition ${
              selectedPortal === 'STAFF'
                ? 'bg-orange-500 text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <UserCheck className="h-4 w-4" /> Front-desk Staff
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedPortal('OWNER');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition ${
              selectedPortal === 'OWNER'
                ? 'bg-orange-500 text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Shield className="h-4 w-4" /> Gym Owner / Admin
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your Supabase Auth email"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
            />
          </div>
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
            >
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSubmitting
              ? 'Signing in...'
              : `Sign In to ${selectedPortal === 'OWNER' ? 'Owner' : 'Staff'} Dashboard →`}
          </button>
        </form>

        <div className="mt-5 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-[11px] leading-relaxed text-zinc-400">
          <p>
            Public staff registration is disabled. Accounts are created only by the{' '}
            <strong>Gym Owner</strong> via Supabase Auth invitation.
          </p>
          <p className="pt-1 text-zinc-500">
            Only <strong>Visitor</strong>, <strong>Front-desk Staff</strong>, and{' '}
            <strong>Gym Owner</strong> roles exist. No Sales Manager role.
          </p>
        </div>
      </div>
    </div>
  );
}
