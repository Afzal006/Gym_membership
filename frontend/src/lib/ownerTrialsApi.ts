'use client';

import { API_CONFIG } from '@/services/api/config';
import { getStoredAccessToken } from '@/lib/authSession';
import { PublicTrialBooking, PublicTrialSlot } from '@/lib/trialsApi';

export interface OwnerTrialBookingRow {
  id: string;
  booking_reference: string;
  customer_name: string;
  customer_mobile: string;
  slot_id: string;
  slot_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  booking_status: string;
  payment_status: string;
  amount: string;
  fitness_goal?: string | null;
  created_at: string;
}

async function ownerFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredAccessToken();
  if (!token) {
    throw new Error('Authentication required. Please sign in as Gym Owner.');
  }
  const res = await fetch(`${API_CONFIG.baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      (body && typeof body.message === 'string' && body.message) ||
      (body && typeof body.detail === 'string' && body.detail) ||
      `Request failed (${res.status}).`;
    throw new Error(msg);
  }
  return body as T;
}

export const ownerTrialsApi = {
  listSlots: () => ownerFetch<PublicTrialSlot[]>('/owner/trial-slots'),
  createSlot: (payload: {
    slot_date: string;
    start_time: string;
    end_time: string;
    capacity: number;
    is_active: boolean;
  }) =>
    ownerFetch<PublicTrialSlot>('/owner/trial-slots', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSlot: (
    slotId: string,
    payload: Partial<{
      slot_date: string;
      start_time: string;
      end_time: string;
      capacity: number;
      is_active: boolean;
    }>
  ) =>
    ownerFetch<PublicTrialSlot>(`/owner/trial-slots/${slotId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deactivateSlot: (slotId: string) =>
    ownerFetch<PublicTrialSlot>(`/owner/trial-slots/${slotId}/deactivate`, {
      method: 'POST',
    }),
  listBookings: () => ownerFetch<OwnerTrialBookingRow[]>('/owner/trials/bookings'),
  adjustMembership: (bookingReference: string) =>
    ownerFetch<PublicTrialBooking>(
      `/owner/trials/bookings/${encodeURIComponent(bookingReference)}/adjust-membership`,
      { method: 'POST' }
    ),
};
