import { z } from 'zod';

export const indianMobileRegex = /^[6-9]\d{9}$/;

export const enquirySchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Please enter your full name (at least 2 characters).')
    .max(80, 'Name must be under 80 characters.'),
  mobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Mobile number must contain exactly 10 digits.'),
  preferredContactTime: z.enum([
    'Morning (6 AM - 10 AM)',
    'Midday (10 AM - 2 PM)',
    'Afternoon (2 PM - 5 PM)',
    'Evening (5 PM - 9 PM)',
  ]),
  message: z
    .string()
    .trim()
    .min(10, 'Please share a brief message (at least 10 characters).')
    .max(600, 'Message must be under 600 characters.'),
});

export type EnquiryFormValues = z.infer<typeof enquirySchema>;

export const trialBookingSchema = z.object({
  visitorName: z
    .string()
    .trim()
    .min(2, 'Please enter your name (at least 2 characters).')
    .max(80, 'Name must be under 80 characters.'),
  mobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Mobile number must contain exactly 10 digits.'),
  date: z.string().min(1, 'Please select a trial date.'),
  slotId: z.string().min(1, 'Please choose an available time slot.'),
});

export type TrialBookingFormValues = z.infer<typeof trialBookingSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
