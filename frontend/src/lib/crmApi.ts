'use client';

import { API_CONFIG } from '@/services/api/config';
import { getStoredAccessToken } from '@/lib/authSession';

export type ApiLeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'TRIAL_BOOKED'
  | 'TRIAL_DONE'
  | 'JOINED'
  | 'LOST';

export interface CustomerSummary {
  id: string;
  full_name: string;
  phone: string;
  email?: string | null;
  fitness_goal?: string | null;
}

export interface LeadNoteOut {
  id: string;
  note: string;
  staff_profile_id?: string | null;
  created_at: string;
}

export interface FollowUpOut {
  id: string;
  follow_up_date: string;
  message_draft?: string | null;
  status: 'PENDING' | 'COMPLETED' | 'OVERDUE' | 'CANCELLED';
  staff_profile_id?: string | null;
  is_overdue?: boolean;
}

export interface TrialBookingSummaryOut {
  id: string;
  booking_reference: string;
  booking_status: string;
  payment_status: string;
  slot_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
}

export interface LeadSummary {
  id: string;
  customer: CustomerSummary;
  message: string;
  preferred_contact_time?: string | null;
  membership_interest?: string | null;
  enquiry_source: string;
  assigned_staff_id?: string | null;
  status: ApiLeadStatus;
  overdue_follow_ups_count?: number;
  created_at: string;
  updated_at: string;
}

export interface LeadDetail extends LeadSummary {
  notes: LeadNoteOut[];
  follow_ups: FollowUpOut[];
  trial_bookings?: TrialBookingSummaryOut[];
}

export interface StaffMember {
  staff_profile_id: string;
  profile_id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  employee_id: string;
  designation: string;
  joining_date: string;
  is_active: boolean;
  assigned_enquiries_count: number;
  created_at?: string | null;
}

export interface LeadAiAnalysis {
  id: string;
  enquiry_id: string;
  priority: 'HOT' | 'WARM' | 'COLD' | 'NEEDS_REVIEW';
  db_priority: string;
  needs_review: boolean;
  reason?: string | null;
  main_requirement?: string | null;
  suggested_next_action?: string | null;
  extracted_details?: Record<string, unknown>;
  analysis_status: string;
  provider?: string | null;
  model?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadFollowUpDraft {
  id: string;
  enquiry_id: string;
  draft_content: string;
  language: string;
  approval_status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'BLOCKED_DNC';
  approved_by?: string | null;
  approved_at?: string | null;
  created_at: string;
  subject?: string | null;
  purpose?: string | null;
  recommended_follow_up_date?: string | null;
  provider?: string | null;
  model?: string | null;
  is_marked_sent: boolean;
  sent_at?: string | null;
  sent_by?: string | null;
}

export interface OwnerReportSummary {
  total_enquiries: number;
  total_customers: number;
  unassigned_enquiries: number;
  active_staff_count: number;
  by_status: Record<string, number>;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function authFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredAccessToken();
  if (!token) {
    throw new ApiError('Your session has expired. Please sign in again.', 401);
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
    const message =
      (body && typeof body.message === 'string' && body.message) ||
      (body && typeof body.detail === 'string' && body.detail) ||
      `Request failed (${res.status}).`;
    throw new ApiError(message, res.status);
  }

  return body as T;
}

export const crmApi = {
  listLeads: () => authFetch<LeadSummary[]>('/leads'),
  getLeadDetail: (id: string) => authFetch<LeadDetail>(`/leads/${id}`),
  updateLeadStatus: (id: string, status: ApiLeadStatus, reason?: string) =>
    authFetch<LeadSummary>(`/leads/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason: reason || null }),
    }),
  addLeadNote: (id: string, note: string) =>
    authFetch<LeadNoteOut>(`/leads/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  createFollowUp: (id: string, followUpDateIso: string, messageDraft?: string) =>
    authFetch<FollowUpOut>(`/leads/${id}/follow-ups`, {
      method: 'POST',
      body: JSON.stringify({
        follow_up_date: followUpDateIso,
        message_draft: messageDraft || null,
      }),
    }),
  updateFollowUp: (
    id: string,
    followUpId: string,
    payload: {
      follow_up_date?: string;
      message_draft?: string;
      status?: FollowUpOut['status'];
    }
  ) =>
    authFetch<FollowUpOut>(`/leads/${id}/follow-ups/${followUpId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  assignLead: (id: string, staffProfileId: string) =>
    authFetch<LeadSummary>(`/leads/${id}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ staff_profile_id: staffProfileId }),
    }),
  listStaff: () => authFetch<StaffMember[]>('/auth/staff'),
  inviteStaff: (payload: {
    full_name: string;
    email: string;
    phone?: string;
    employee_id: string;
    designation: string;
    joining_date: string;
  }) =>
    authFetch<StaffMember>('/auth/invite-staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  activateStaff: (staffProfileId: string) =>
    authFetch<{ success: boolean; message: string }>(
      `/auth/staff/${staffProfileId}/activate`,
      { method: 'POST' }
    ),
  deactivateStaff: (staffProfileId: string) =>
    authFetch<{ success: boolean; message: string }>(
      `/auth/staff/${staffProfileId}/deactivate`,
      { method: 'POST' }
    ),
  getOwnerReportSummary: () =>
    authFetch<OwnerReportSummary>('/owner/reports/summary'),
  getLeadAiAnalysis: (enquiryId: string) =>
    authFetch<{ enquiry_id: string; analysis: LeadAiAnalysis | null }>(
      `/leads/${enquiryId}/ai-analysis`
    ),
  analyzeLead: (enquiryId: string) =>
    authFetch<{ enquiry_id: string; analysis: LeadAiAnalysis }>(
      `/leads/${enquiryId}/ai-analysis/analyze`,
      { method: 'POST' }
    ),
  listLeadDrafts: (enquiryId: string) =>
    authFetch<LeadFollowUpDraft[]>(`/leads/${enquiryId}/drafts`),
  generateLeadDraft: (enquiryId: string, language: 'English' | 'Tamil' | 'Tanglish') =>
    authFetch<LeadFollowUpDraft>(`/leads/${enquiryId}/drafts/generate`, {
      method: 'POST',
      body: JSON.stringify({ language }),
    }),
  editLeadDraft: (enquiryId: string, draftId: string, draftContent: string) =>
    authFetch<LeadFollowUpDraft>(`/leads/${enquiryId}/drafts/${draftId}`, {
      method: 'PATCH',
      body: JSON.stringify({ draft_content: draftContent }),
    }),
  approveLeadDraft: (enquiryId: string, draftId: string) =>
    authFetch<LeadFollowUpDraft>(`/leads/${enquiryId}/drafts/${draftId}/approve`, {
      method: 'POST',
    }),
  markLeadDraftSent: (enquiryId: string, draftId: string) =>
    authFetch<LeadFollowUpDraft>(`/leads/${enquiryId}/drafts/${draftId}/mark-sent`, {
      method: 'POST',
    }),
};
