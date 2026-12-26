'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import {
  AuthProfile,
  clearAccessToken,
  fetchVerifiedProfile,
  getStoredAccessToken,
} from '@/lib/authSession';

interface AuthGuardProps {
  requiredRole: 'STAFF' | 'OWNER';
  children: (profile: AuthProfile) => React.ReactNode;
}

export function AuthGuard({ requiredRole, children }: AuthGuardProps) {
  const router = useRouter();
  const [profile, setProfile] = React.useState<AuthProfile | null>(null);
  const [checking, setChecking] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    const verify = async () => {
      const token = getStoredAccessToken();
      if (!token) {
        router.replace('/login');
        return;
      }
      try {
        const verified = await fetchVerifiedProfile(token);
        if (!active) return;
        if (requiredRole === 'OWNER' && verified.role !== 'OWNER') {
          router.replace('/dashboard/staff');
          return;
        }
        if (requiredRole === 'STAFF' && verified.role !== 'STAFF') {
          router.replace('/dashboard/owner');
          return;
        }
        setProfile(verified);
      } catch {
        clearAccessToken();
        if (active) router.replace('/login');
      } finally {
        if (active) setChecking(false);
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [requiredRole, router]);

  if (checking || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0D] text-zinc-300">
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-orange-500" />
          Verifying secure session...
        </div>
      </div>
    );
  }

  return <>{children(profile)}</>;
}
