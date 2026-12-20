export const API_CONFIG = {
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000/api/v1',
  mode: process.env.NEXT_PUBLIC_APP_MODE || 'mock',
  timeoutMs: 10000,
};

export const API_ENDPOINTS = {
  // Public
  publicContent: '/public/content',
  plans: '/public/plans',
  trainers: '/public/trainers',
  facilities: '/public/facilities',
  timings: '/public/timings',
  offers: '/public/offers',
  faqs: '/public/faqs',
  enquiries: '/public/enquiries',
  trialSlots: '/public/trials/slots',
  trialBookings: '/public/trials/bookings',
  chatbot: '/public/ai/assistant',

  // Auth (Staff & Owner only)
  login: '/auth/login',
  logout: '/auth/logout',
  me: '/auth/me',

  // Staff & Owner Leads
  leads: '/leads',
  leadById: (id: string) => `/leads/${id}`,
  leadHistory: (id: string) => `/leads/${id}/history`,
  leadAssign: (id: string) => `/leads/${id}/assign`,
  followUps: '/follow-ups',
  followUpApprove: (id: string) => `/follow-ups/${id}/approve`,

  // Owner Admin
  staff: '/owner/staff',
  analytics: '/owner/analytics',
  revenue: '/owner/revenue',
  cms: '/owner/cms',
  cmsVersions: '/owner/cms/versions',
  ownerAssistant: '/owner/ai/assistant',
};
