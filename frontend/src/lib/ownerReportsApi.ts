'use client';

import { API_CONFIG } from '@/services/api/config';
import { getStoredAccessToken } from '@/lib/authSession';

export interface TimeSeriesPoint {
  period: string;
  count: number;
  amount?: string;
}

export interface ExtendedReportSummary {
  total_enquiries: number;
  total_customers: number;
  unassigned_enquiries: number;
  active_staff_count: number;
  by_status: Record<string, number>;
  new_enquiries?: number;
  contacted_leads?: number;
  trial_bookings?: number;
  joined_leads?: number;
  lost_leads?: number;
  total_paid_revenue?: string;
  pending_refund_amount?: string;
}

export interface EnquiryReport {
  timezone: string;
  total_enquiries: number;
  new_customer_enquiries: number;
  returning_customer_enquiries: number;
  by_source: { source: string; count: number }[];
  daily: TimeSeriesPoint[];
  weekly: TimeSeriesPoint[];
  monthly: TimeSeriesPoint[];
}

export interface ConversionReport {
  total_leads: number;
  new_leads: number;
  contacted_leads: number;
  trial_booked_leads: number;
  trial_completed_leads: number;
  joined_leads: number;
  lost_leads: number;
  overall_conversion_rate: number;
  by_source: {
    source: string;
    total_leads: number;
    joined_leads: number;
    conversion_rate: number;
  }[];
  by_staff: {
    staff_profile_id: string;
    staff_name: string;
    assigned_leads: number;
    joined_leads: number;
    conversion_rate: number;
  }[];
}

export interface TrialReport {
  total_bookings: number;
  pending_verification: number;
  confirmed: number;
  rescheduled: number;
  completed: number;
  cancelled: number;
  no_show: number;
  adjusted_to_membership: number;
  show_up_rate: number;
  trial_to_membership_conversion_rate: number;
}

export interface StaffPerformanceRow {
  staff_profile_id: string;
  full_name: string;
  employee_id: string;
  is_active: boolean;
  assigned_leads: number;
  leads_contacted: number;
  trials_booked: number;
  joined_leads: number;
  lost_leads: number;
  overdue_follow_ups: number;
  conversion_rate: number;
}

export interface LostLeadsReport {
  timezone: string;
  total_lost_events: number;
  by_reason: { reason: string; count: number }[];
  daily_trend: TimeSeriesPoint[];
}

export interface RevenueReport {
  currency: string;
  timezone: string;
  total_paid_revenue: string;
  successful_payment_count: number;
  failed_payment_count: number;
  refunded_amount: string;
  pending_refund_amount: string;
  daily: TimeSeriesPoint[];
  weekly: TimeSeriesPoint[];
  monthly: TimeSeriesPoint[];
}

function buildQuery(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v && v.trim()) sp.set(k, v.trim());
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

async function reportFetch<T>(path: string): Promise<T> {
  const token = getStoredAccessToken();
  if (!token) {
    throw new Error('Authentication required. Please sign in as Gym Owner.');
  }
  const res = await fetch(`${API_CONFIG.baseUrl}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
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

export const ownerReportsApi = {
  summary: () => reportFetch<ExtendedReportSummary>('/owner/reports/summary'),
  enquiries: (startDate?: string, endDate?: string, source?: string) =>
    reportFetch<EnquiryReport>(
      `/owner/reports/enquiries${buildQuery({ start_date: startDate, end_date: endDate, source })}`
    ),
  conversions: (startDate?: string, endDate?: string, source?: string) =>
    reportFetch<ConversionReport>(
      `/owner/reports/conversions${buildQuery({ start_date: startDate, end_date: endDate, source })}`
    ),
  trials: (startDate?: string, endDate?: string) =>
    reportFetch<TrialReport>(
      `/owner/reports/trials${buildQuery({ start_date: startDate, end_date: endDate })}`
    ),
  staffPerformance: () =>
    reportFetch<StaffPerformanceRow[]>('/owner/reports/staff-performance'),
  lostLeads: (startDate?: string, endDate?: string) =>
    reportFetch<LostLeadsReport>(
      `/owner/reports/lost-leads${buildQuery({ start_date: startDate, end_date: endDate })}`
    ),
  revenue: (startDate?: string, endDate?: string) =>
    reportFetch<RevenueReport>(
      `/owner/reports/revenue${buildQuery({ start_date: startDate, end_date: endDate })}`
    ),
};
