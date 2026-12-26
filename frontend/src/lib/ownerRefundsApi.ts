'use client';

import { API_CONFIG } from '@/services/api/config';
import { getStoredAccessToken } from '@/lib/authSession';

export interface OwnerRefundRow {
  id: string;
  refund_reference: string;
  payment_id: string;
  provider_payment_id?: string | null;
  booking_reference?: string | null;
  amount: string;
  refund_status: 'REQUESTED' | 'APPROVED' | 'PROCESSED' | 'REJECTED';
  created_at: string;
}

export interface ProcessRefundResult {
  id: string;
  booking_reference: string;
  razorpay_refund_id: string;
  provider_status: string;
  refund_status: 'REQUESTED' | 'APPROVED' | 'PROCESSED' | 'REJECTED';
  payment_status: string;
  amount: string;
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

export const ownerRefundsApi = {
  listRefunds: () => ownerFetch<OwnerRefundRow[]>('/owner/refunds'),
  processRefund: (refundId: string) =>
    ownerFetch<ProcessRefundResult>(`/owner/refunds/${refundId}/process`, {
      method: 'POST',
    }),
  rejectRefund: (refundId: string) =>
    ownerFetch<{ id: string; refund_status: string }>(
      `/owner/refunds/${refundId}/reject`,
      { method: 'POST' }
    ),
};
