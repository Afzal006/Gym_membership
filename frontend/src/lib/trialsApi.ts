'use client';

import { API_CONFIG } from '@/services/api/config';

export interface PublicTrialSlot {
  id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  capacity: number;
  booked_count: number;
  remaining_capacity: number;
  is_active: boolean;
}

export interface PublicTrialBooking {
  booking_reference: string;
  booking_status: string;
  payment_status: string;
  amount: string | number;
  currency: string;
  slot_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  fitness_goal?: string | null;
  payment_configured: boolean;
  refund_eligible?: boolean | null;
  refund_status?: string | null;
  message: string;
}

async function apiJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_CONFIG.baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (body && typeof body.message === 'string' && body.message) ||
      (body && typeof body.detail === 'string' && body.detail) ||
      `Request failed (${res.status}).`;
    throw new Error(message);
  }
  return body as T;
}

export interface RazorpayOrderResponse {
  key_id: string;
  order_id: string;
  amount_paise: number;
  currency: string;
  booking_reference: string;
  customer_name: string;
  customer_email?: string | null;
  customer_phone: string;
}

export const trialsApi = {
  listSlots: (slotDate?: string) =>
    apiJson<PublicTrialSlot[]>(
      slotDate ? `/trials/slots?slot_date=${encodeURIComponent(slotDate)}` : '/trials/slots'
    ),
  createBooking: (payload: {
    trial_slot_id: string;
    full_name: string;
    mobile: string;
    email?: string;
    fitness_goal?: string;
  }) =>
    apiJson<PublicTrialBooking>('/trials/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createPaymentOrder: (bookingReference: string, mobile: string) =>
    apiJson<RazorpayOrderResponse>('/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ booking_reference: bookingReference, mobile }),
    }),
  verifyPayment: (payload: {
    booking_reference: string;
    provider_order_id: string;
    provider_payment_id: string;
    signature: string;
  }) =>
    apiJson<PublicTrialBooking>('/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  lookupBooking: (bookingReference: string, mobile: string) =>
    apiJson<PublicTrialBooking>('/trials/bookings/lookup', {
      method: 'POST',
      body: JSON.stringify({ booking_reference: bookingReference, mobile }),
    }),
  rescheduleBooking: (
    bookingReference: string,
    mobile: string,
    newTrialSlotId: string
  ) =>
    apiJson<PublicTrialBooking>(
      `/trials/bookings/${encodeURIComponent(bookingReference)}/reschedule`,
      {
        method: 'POST',
        body: JSON.stringify({ mobile, new_trial_slot_id: newTrialSlotId }),
      }
    ),
  cancelBooking: (bookingReference: string, mobile: string) =>
    apiJson<PublicTrialBooking>(
      `/trials/bookings/${encodeURIComponent(bookingReference)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ mobile }),
      }
    ),
};
