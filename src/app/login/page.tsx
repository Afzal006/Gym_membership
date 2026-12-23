'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Zap, Shield, UserCheck, ArrowLeft } from 'lucide-react';
import { DEMO_AUTH_STORAGE_KEY, useSiteContent } from '@/lib/siteContentStore';

const DEMO_ACCOUNTS = {
  STAFF: {
    email: 'staff@fitzone.demo',
    password: 'Staff@123',
    redirect: '/dashboard/staff',
    label: 'Front-desk Staff',
  },
  OWNER: {
    email: 'owner@fitzone.demo',
    password: 'Owner@123',
    redirect: '/dashboard/owner',
    label: 'Gym Owner / Admin',
  },
} as const;

export default function LoginPage() {
  const router = useRouter();
  const siteData = useSiteContent();
  const [role, setRole] = React.useState<'STAFF' | 'OWNER'>('STAFF');
  const [email, setEmail] = React.useState<string>(DEMO_ACCOUNTS.STAFF.email);
  const [password, setPassword] = React.useState<string>(DEMO_ACCOUNTS.STAFF.password);
  const [error, setError] = React.useState('');

  const switchRole = (nextRole: 'STAFF' | 'OWNER') => {
    setRole(nextRole);
    setEmail(DEMO_ACCOUNTS[nextRole].email);
    setPassword(DEMO_ACCOUNTS[nextRole].password);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    const expected = DEMO_ACCOUNTS[role];

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    if (trimmedEmail !== expected.email || password !== expected.password) {
      setError(
        `Invalid demo credentials for ${expected.label}. Use ${expected.email} / ${expected.password}.`
      );
      return;
    }

    try {
      window.localStorage.setItem(DEMO_AUTH_STORAGE_KEY, role);
    } catch {
      // ignore storage errors in restricted contexts
    }

    router.push(expected.redirect);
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
              Frontend Demo Only — Not real authentication
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
          <button
            type="button"
            onClick={() => switchRole('STAFF')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition ${
              role === 'STAFF'
                ? 'bg-orange-500 text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <UserCheck className="h-4 w-4" /> Front-desk Staff
          </button>
          <button
            type="button"
            onClick={() => switchRole('OWNER')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition ${
              role === 'OWNER'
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
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Password (Demo)
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
          </div>
          {error && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="w-full rounded-lg bg-orange-500 px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-orange-400"
          >
            Enter {DEMO_ACCOUNTS[role].label} Dashboard →
          </button>
        </form>

        <div className="mt-5 space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-[11px] leading-relaxed text-zinc-400">
          <p className="font-semibold text-zinc-200">Demo Credentials:</p>
          <p>
            <strong>Front-desk Staff:</strong>{' '}
            <code className="text-orange-300">staff@fitzone.demo</code> /{' '}
            <code className="text-orange-300">Staff@123</code>
          </p>
          <p>
            <strong>Gym Owner / Admin:</strong>{' '}
            <code className="text-orange-300">owner@fitzone.demo</code> /{' '}
            <code className="text-orange-300">Owner@123</code>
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
