'use client';

import React from 'react';
import {
  FACILITIES,
  GALLERY_ITEMS,
  GYM_CONTENT,
  MEMBERSHIP_PLANS,
  OFFERS,
  TIMINGS,
  TRAINERS,
} from '@/data/gym';
import { FAQS } from '@/data/faqs';
import { Facility, FAQ, GalleryItem, MembershipPlan, Offer, Trainer, WebsiteContent } from '@/types';

export interface SiteHours {
  weekdays: string;
  saturday: string;
  sunday: string;
}

export interface SiteContentData {
  content: WebsiteContent;
  heroCtaText: string;
  heroImageUrl: string;
  aboutImageUrl: string;
  hours: SiteHours;
  plans: MembershipPlan[];
  offers: Offer[];
  trainers: Trainer[];
  facilities: Facility[];
  gallery: GalleryItem[];
  faqs: FAQ[];
}

export const DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=1800&h=1100&fit=crop';
export const DEFAULT_ABOUT_IMAGE =
  'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=1000&h=800&fit=crop';

export const SITE_CONTENT_STORAGE_KEY = 'fitzone_site_content_v1';
export const DEMO_AUTH_STORAGE_KEY = 'fitzone_demo_role';
const CONTENT_UPDATED_EVENT = 'fitzone-content-updated';

export function getDefaultSiteContent(): SiteContentData {
  return {
    content: { ...GYM_CONTENT, stats: GYM_CONTENT.stats.map((s) => ({ ...s })) },
    heroCtaText: 'Join Now',
    heroImageUrl: DEFAULT_HERO_IMAGE,
    aboutImageUrl: DEFAULT_ABOUT_IMAGE,
    hours: {
      weekdays: TIMINGS.find((t) => t.id === 'tim-weekday')?.hours || '5:30 AM – 10:30 PM',
      saturday: TIMINGS.find((t) => t.id === 'tim-saturday')?.hours || '6:00 AM – 9:00 PM',
      sunday: TIMINGS.find((t) => t.id === 'tim-sunday')?.hours || '7:00 AM – 1:00 PM',
    },
    plans: MEMBERSHIP_PLANS.map((p) => ({ ...p, features: [...p.features] })),
    offers: OFFERS.map((o) => ({ ...o, terms: [...o.terms] })),
    trainers: TRAINERS.map((t) => ({
      ...t,
      certifications: [...t.certifications],
      languages: [...t.languages],
    })),
    facilities: FACILITIES.map((f) => ({ ...f, highlights: [...f.highlights] })),
    gallery: GALLERY_ITEMS.map((g) => ({ ...g })),
    faqs: FAQS.map((f) => ({ ...f })),
  };
}

export function loadSiteContent(): SiteContentData {
  const defaults = getDefaultSiteContent();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(SITE_CONTENT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SiteContentData>;
    return {
      content: parsed.content ? { ...defaults.content, ...parsed.content } : defaults.content,
      heroCtaText: parsed.heroCtaText || defaults.heroCtaText,
      heroImageUrl: parsed.heroImageUrl || defaults.heroImageUrl,
      aboutImageUrl: parsed.aboutImageUrl || defaults.aboutImageUrl,
      hours: parsed.hours ? { ...defaults.hours, ...parsed.hours } : defaults.hours,
      plans: Array.isArray(parsed.plans) && parsed.plans.length > 0 ? parsed.plans : defaults.plans,
      offers: Array.isArray(parsed.offers) ? parsed.offers : defaults.offers,
      trainers:
        Array.isArray(parsed.trainers) && parsed.trainers.length > 0
          ? parsed.trainers
          : defaults.trainers,
      facilities:
        Array.isArray(parsed.facilities) && parsed.facilities.length > 0
          ? parsed.facilities
          : defaults.facilities,
      gallery:
        Array.isArray(parsed.gallery)
          ? parsed.gallery
          : defaults.gallery,
      faqs: Array.isArray(parsed.faqs) && parsed.faqs.length > 0 ? parsed.faqs : defaults.faqs,
    };
  } catch {
    return defaults;
  }
}

export function saveSiteContent(data: SiteContentData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SITE_CONTENT_STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent(CONTENT_UPDATED_EVENT));
  } catch {
    // ignore storage quota errors in demo mode
  }
}

export function restoreDefaultSiteContent(): SiteContentData {
  const defaults = getDefaultSiteContent();
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(SITE_CONTENT_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(CONTENT_UPDATED_EVENT));
  }
  return defaults;
}

let cachedRaw: string | null | undefined;
let cachedSnapshot: SiteContentData | null = null;
const DEFAULT_SITE_CONTENT: SiteContentData = getDefaultSiteContent();

function getSiteContentSnapshot(): SiteContentData {
  if (typeof window === 'undefined') return DEFAULT_SITE_CONTENT;
  try {
    const raw = window.localStorage.getItem(SITE_CONTENT_STORAGE_KEY);
    if (raw === cachedRaw && cachedSnapshot) return cachedSnapshot;
    cachedRaw = raw;
    cachedSnapshot = loadSiteContent();
    return cachedSnapshot;
  } catch {
    return DEFAULT_SITE_CONTENT;
  }
}

function subscribeSiteContent(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleUpdate = () => {
    cachedRaw = undefined;
    callback();
  };
  const handleStorage = (e: StorageEvent) => {
    if (e.key === SITE_CONTENT_STORAGE_KEY || e.key === null) {
      cachedRaw = undefined;
      callback();
    }
  };
  window.addEventListener(CONTENT_UPDATED_EVENT, handleUpdate);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(CONTENT_UPDATED_EVENT, handleUpdate);
    window.removeEventListener('storage', handleStorage);
  };
}

export function useSiteContent(): SiteContentData {
  return React.useSyncExternalStore(
    subscribeSiteContent,
    getSiteContentSnapshot,
    () => DEFAULT_SITE_CONTENT
  );
}
