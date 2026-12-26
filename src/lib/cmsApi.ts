'use client';

import { API_CONFIG } from '@/services/api/config';
import { getStoredAccessToken } from '@/lib/authSession';

export type MediaFolder = 'gallery' | 'trainers' | 'facilities' | 'website';

export interface CmsWebsiteContent {
  id: string;
  section_key: string;
  content_json: Record<string, unknown>;
  is_published: boolean;
  updated_by?: string | null;
  updated_at: string;
}

export interface CmsContentVersion {
  id: string;
  website_content_id: string;
  content_json: Record<string, unknown>;
  changed_by?: string | null;
  created_at: string;
}

export interface CmsPlan {
  id: string;
  name: string;
  description?: string | null;
  price: string | number;
  duration_months: number;
  includes_json: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CmsOffer {
  id: string;
  title: string;
  description?: string | null;
  discount: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  created_at: string;
}

export interface CmsTrainer {
  id: string;
  full_name: string;
  designation: string;
  experience?: string | null;
  bio?: string | null;
  image_url?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CmsFacility {
  id: string;
  name: string;
  description?: string | null;
  image_url?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CmsGalleryImage {
  id: string;
  image_url: string;
  caption?: string | null;
  category?: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

export interface CmsFaq {
  id: string;
  question: string;
  answer: string;
  language: string;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface CmsGymSetting {
  id: string;
  setting_key: string;
  setting_value: Record<string, unknown>;
  updated_at: string;
}

export interface MediaUploadResult {
  bucket: string;
  path: string;
  public_url: string;
  content_type: string;
  size_bytes: number;
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  requireAuth = false
): Promise<T> {
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  };

  if (!(init.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (requireAuth) {
    const token = getStoredAccessToken();
    if (!token) {
      throw new Error('Authentication required. Please sign in as Gym Owner.');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_CONFIG.baseUrl}${path}`, {
    ...init,
    headers,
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

export const publicCmsApi = {
  getContent: () => requestJson<CmsWebsiteContent[]>('/public/content'),
  getPlans: () => requestJson<CmsPlan[]>('/public/plans'),
  getOffers: () => requestJson<CmsOffer[]>('/public/offers'),
  getTrainers: () => requestJson<CmsTrainer[]>('/public/trainers'),
  getFacilities: () => requestJson<CmsFacility[]>('/public/facilities'),
  getGallery: () => requestJson<CmsGalleryImage[]>('/public/gallery'),
  getFaqs: () => requestJson<CmsFaq[]>('/public/faqs'),
  getSettings: () => requestJson<CmsGymSetting[]>('/public/settings'),
};

export const ownerCmsApi = {
  listContent: () => requestJson<CmsWebsiteContent[]>('/owner/cms/content', {}, true),
  upsertContent: (sectionKey: string, contentJson: Record<string, unknown>, isPublished: boolean) =>
    requestJson<CmsWebsiteContent>(
      `/owner/cms/content/${encodeURIComponent(sectionKey)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ content_json: contentJson, is_published: isPublished }),
      },
      true
    ),
  listContentVersions: (sectionKey: string) =>
    requestJson<CmsContentVersion[]>(
      `/owner/cms/content/${encodeURIComponent(sectionKey)}/versions`,
      {},
      true
    ),

  listPlans: () => requestJson<CmsPlan[]>('/owner/cms/plans', {}, true),
  createPlan: (payload: {
    name: string;
    description?: string;
    price: number;
    duration_months: number;
    includes_json: string[];
    is_active: boolean;
  }) =>
    requestJson<CmsPlan>('/owner/cms/plans', { method: 'POST', body: JSON.stringify(payload) }, true),
  updatePlan: (id: string, payload: Partial<{ name: string; description: string; price: number; duration_months: number; includes_json: string[]; is_active: boolean }>) =>
    requestJson<CmsPlan>(`/owner/cms/plans/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, true),
  deactivatePlan: (id: string) =>
    requestJson<CmsPlan>(`/owner/cms/plans/${id}/deactivate`, { method: 'POST' }, true),

  listOffers: () => requestJson<CmsOffer[]>('/owner/cms/offers', {}, true),
  createOffer: (payload: {
    title: string;
    description?: string;
    discount: string;
    start_date: string;
    end_date: string;
    is_active: boolean;
  }) =>
    requestJson<CmsOffer>('/owner/cms/offers', { method: 'POST', body: JSON.stringify(payload) }, true),
  deactivateOffer: (id: string) =>
    requestJson<CmsOffer>(`/owner/cms/offers/${id}/deactivate`, { method: 'POST' }, true),

  listTrainers: () => requestJson<CmsTrainer[]>('/owner/cms/trainers', {}, true),
  createTrainer: (payload: {
    full_name: string;
    designation: string;
    experience?: string;
    bio?: string;
    image_url?: string;
    is_active: boolean;
  }) =>
    requestJson<CmsTrainer>('/owner/cms/trainers', { method: 'POST', body: JSON.stringify(payload) }, true),
  deactivateTrainer: (id: string) =>
    requestJson<CmsTrainer>(`/owner/cms/trainers/${id}/deactivate`, { method: 'POST' }, true),

  listFacilities: () => requestJson<CmsFacility[]>('/owner/cms/facilities', {}, true),
  createFacility: (payload: {
    name: string;
    description?: string;
    image_url?: string;
    is_active: boolean;
  }) =>
    requestJson<CmsFacility>('/owner/cms/facilities', { method: 'POST', body: JSON.stringify(payload) }, true),
  deactivateFacility: (id: string) =>
    requestJson<CmsFacility>(`/owner/cms/facilities/${id}/deactivate`, { method: 'POST' }, true),

  listGallery: () => requestJson<CmsGalleryImage[]>('/owner/cms/gallery', {}, true),
  createGalleryImage: (payload: {
    image_url: string;
    caption?: string;
    category?: string;
    display_order: number;
    is_active: boolean;
  }) =>
    requestJson<CmsGalleryImage>('/owner/cms/gallery', { method: 'POST', body: JSON.stringify(payload) }, true),
  deactivateGalleryImage: (id: string) =>
    requestJson<CmsGalleryImage>(`/owner/cms/gallery/${id}/deactivate`, { method: 'POST' }, true),

  listFaqs: () => requestJson<CmsFaq[]>('/owner/cms/faqs', {}, true),
  createFaq: (payload: {
    question: string;
    answer: string;
    language: string;
    is_published: boolean;
    display_order: number;
  }) =>
    requestJson<CmsFaq>('/owner/cms/faqs', { method: 'POST', body: JSON.stringify(payload) }, true),
  unpublishFaq: (id: string) =>
    requestJson<CmsFaq>(`/owner/cms/faqs/${id}/unpublish`, { method: 'POST' }, true),

  listSettings: () => requestJson<CmsGymSetting[]>('/owner/cms/settings', {}, true),
  upsertSetting: (settingKey: string, settingValue: Record<string, unknown>) =>
    requestJson<CmsGymSetting>(
      `/owner/cms/settings/${encodeURIComponent(settingKey)}`,
      { method: 'PUT', body: JSON.stringify({ setting_value: settingValue }) },
      true
    ),

  uploadMedia: (folder: MediaFolder, file: File) => {
    const fd = new FormData();
    fd.append('folder', folder);
    fd.append('file', file);
    return requestJson<MediaUploadResult>(
      '/owner/cms/media/upload',
      { method: 'POST', body: fd },
      true
    );
  },
  deleteMedia: (path: string) =>
    requestJson<{ success: boolean; deleted: string }>(
      '/owner/cms/media',
      { method: 'DELETE', body: JSON.stringify({ path }) },
      true
    ),
};
