'use client';

import { API_CONFIG } from '@/services/api/config';

export interface AuthProfile {
  profile_id: string;
  auth_user_id?: string | null;
  full_name: string;
  email: string;
  phone?: string | null;
  role: 'STAFF' | 'OWNER';
  is_active: boolean;
  staff_profile_id?: string | null;
  employee_id?: string | null;
  designation?: string | null;
}

const TOKEN_STORAGE_KEY = 'fitzone_supabase_access_token';

export const SUPABASE_PUBLIC_CONFIG = {
  url: (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, ''),
  publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '',
};

export function isSupabaseClientAuthConfigured(): boolean {
  return Boolean(
    SUPABASE_PUBLIC_CONFIG.url &&
      SUPABASE_PUBLIC_CONFIG.publishableKey &&
      !SUPABASE_PUBLIC_CONFIG.url.includes('YOUR_PROJECT_REF')
  );
}

export function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeAccessToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore storage restrictions
  }
}

export function clearAccessToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function signInWithSupabasePassword(
  email: string,
  password: string
): Promise<{ accessToken: string }> {
  if (!isSupabaseClientAuthConfigured()) {
    throw new Error(
      'Supabase Auth is not configured on the frontend yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to frontend/.env.local.'
    );
  }

  const res = await fetch(
    `${SUPABASE_PUBLIC_CONFIG.url}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLIC_CONFIG.publishableKey,
      },
      body: JSON.stringify({ email, password }),
    }
  );

  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.access_token) {
    throw new Error(
      body?.error_description ||
        body?.msg ||
        'Invalid email or password.'
    );
  }

  return { accessToken: body.access_token as string };
}

export async function fetchVerifiedProfile(token: string): Promise<AuthProfile> {
  const res = await fetch(`${API_CONFIG.baseUrl}/auth/me`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      (body && typeof body.message === 'string' && body.message) ||
        'Your session is invalid or inactive. Please sign in again.'
    );
  }

  return body as AuthProfile;
}

export async function signOutFromFitzone(): Promise<void> {
  const token = getStoredAccessToken();
  if (token) {
    try {
      await fetch(`${API_CONFIG.baseUrl}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Clear local session regardless of network errors
    }
  }
  clearAccessToken();
}
