'use client';

import React from 'react';
import { INITIAL_TRIAL_BOOKINGS, TRIAL_SLOTS_TEMPLATE } from '@/data/crm';
import { TrialBooking, TrialSlot } from '@/types';

export const TRIAL_BOOKINGS_STORAGE_KEY = 'fitzone_trial_bookings_v1';
const TRIAL_BOOKINGS_UPDATED_EVENT = 'fitzone-trials-updated';

const DEFAULT_BOOKINGS: TrialBooking[] = INITIAL_TRIAL_BOOKINGS.map((b) => ({ ...b }));

let cachedRaw: string | null | undefined;
let cachedBookings: TrialBooking[] | null = null;

export function loadTrialBookings(): TrialBooking[] {
  if (typeof window === 'undefined') return DEFAULT_BOOKINGS;
  try {
    const raw = window.localStorage.getItem(TRIAL_BOOKINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_BOOKINGS;
    const parsed = JSON.parse(raw) as TrialBooking[];
    return Array.isArray(parsed) ? parsed : DEFAULT_BOOKINGS;
  } catch {
    return DEFAULT_BOOKINGS;
  }
}

export function saveTrialBookings(bookings: TrialBooking[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRIAL_BOOKINGS_STORAGE_KEY, JSON.stringify(bookings));
    cachedRaw = undefined;
    window.dispatchEvent(new CustomEvent(TRIAL_BOOKINGS_UPDATED_EVENT));
  } catch {
    // ignore quota errors in demo mode
  }
}

function getSnapshot(): TrialBooking[] {
  if (typeof window === 'undefined') return DEFAULT_BOOKINGS;
  try {
    const raw = window.localStorage.getItem(TRIAL_BOOKINGS_STORAGE_KEY);
    if (raw === cachedRaw && cachedBookings) return cachedBookings;
    cachedRaw = raw;
    cachedBookings = loadTrialBookings();
    return cachedBookings;
  } catch {
    return DEFAULT_BOOKINGS;
  }
}

function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onUpdate = () => {
    cachedRaw = undefined;
    callback();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === TRIAL_BOOKINGS_STORAGE_KEY || e.key === null) {
      cachedRaw = undefined;
      callback();
    }
  };
  window.addEventListener(TRIAL_BOOKINGS_UPDATED_EVENT, onUpdate);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(TRIAL_BOOKINGS_UPDATED_EVENT, onUpdate);
    window.removeEventListener('storage', onStorage);
  };
}

export function useTrialBookings(): TrialBooking[] {
  return React.useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_BOOKINGS);
}

/** Computes live remaining spots per slot for a given date */
export function getSlotsForDate(date: string, bookings: TrialBooking[]): TrialSlot[] {
  return TRIAL_SLOTS_TEMPLATE.map((slot) => {
    const activeCount = bookings.filter(
      (b) => b.date === date && b.slotId === slot.id && b.status !== 'Cancelled'
    ).length;
    const baseRemaining = slot.remaining;
    const initialBooked = INITIAL_TRIAL_BOOKINGS.filter(
      (b) => b.date === date && b.slotId === slot.id && b.status !== 'Cancelled'
    ).length;
    const delta = activeCount - initialBooked;
    const remaining = Math.max(0, Math.min(slot.capacity, baseRemaining - delta));
    return {
      ...slot,
      date,
      remaining,
    };
  });
}

/** Validates 10-digit Indian mobile number starting with 6-9 */
export function isValidIndianMobile(value: string): boolean {
  return /^[6-9]\d{9}$/.test(value.trim());
}
