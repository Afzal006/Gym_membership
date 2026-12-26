export type Role = 'VISITOR' | 'STAFF' | 'OWNER';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string;
  title: string;
  avatarUrl?: string;
  active: boolean;
  joinedDate: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  slug: string;
  durationMonths: number;
  durationLabel: string;
  basePrice: number;
  gstPercent: number;
  gstAmount: number;
  totalPrice: number;
  tagline: string;
  popular?: boolean;
  features: string[];
  limitations?: string[];
  badge?: string;
}

export interface Trainer {
  id: string;
  name: string;
  role: string;
  specialization: string;
  experienceYears: number;
  experienceLabel: string;
  bio: string;
  certifications: string[];
  photoUrl: string;
  languages: string[];
  shift: string;
}

export interface Facility {
  id: string;
  name: string;
  category: string;
  description: string;
  highlights: string[];
  imageUrl: string;
  capacity?: string;
}

export interface TimingSchedule {
  id: string;
  label: string;
  days: string;
  hours: string;
  notes?: string;
}

export interface BatchTiming {
  id: string;
  name: string;
  timeRange: string;
  days: string;
  audience: string;
  trainerHint: string;
  status: 'Open' | 'Limited Seats' | 'Waitlist';
}

export interface Offer {
  id: string;
  title: string;
  code: string;
  discountLabel: string;
  description: string;
  terms: string[];
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  badge?: string;
}

export interface FAQ {
  id: string;
  category: 'Membership' | 'Timings' | 'Trial' | 'Facilities' | 'Trainers' | 'Policies';
  question: string;
  answer: string;
  sourcePage: string;
  tamilQuestion?: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: 'Strength Zone' | 'Cardio' | 'Functional' | 'Classes' | 'Interior';
  imageUrl: string;
  caption: string;
}

export interface Testimonial {
  id: string;
  name: string;
  memberSince: string;
  goal: string;
  quote: string;
  rating: number;
}

export type FitnessGoal = 'Weight loss' | 'Muscle gain' | 'General fitness' | 'Sport';
export type InterestType = 'Membership' | 'Personal training' | 'Trial' | 'Pricing' | 'General enquiry';
export type EnquirySource = 'Website' | 'Walk-in' | 'Instagram' | 'Google' | 'Referral' | 'WhatsApp' | 'Chatbot';
export type LeadPriority = 'Hot' | 'Warm' | 'Cold';
export type LeadStatus = 'New' | 'Contacted' | 'Trial Booked' | 'Trial Done' | 'Joined' | 'Lost';
export type PreferredContactTime = 'Morning (6 AM - 10 AM)' | 'Midday (10 AM - 2 PM)' | 'Afternoon (2 PM - 5 PM)' | 'Evening (5 PM - 9 PM)';

export interface Enquiry {
  id: string;
  fullName: string;
  mobile: string;
  preferredContactTime: PreferredContactTime;
  message: string;
  language: 'English' | 'Tamil' | 'Mixed Tamil-English';
  source: EnquirySource;
  createdAt: string;
  dailyCountForMobile?: number;
  appendedToLeadId?: string;
}

export interface LeadHistory {
  id: string;
  leadId: string;
  type: 'enquiry' | 'call' | 'visit' | 'note' | 'status_change' | 'trial' | 'follow_up';
  title: string;
  description: string;
  createdBy: string;
  createdAt: string;
}

export interface ExtractedEnquiryInfo {
  name: string;
  phone: string;
  fitnessGoal: FitnessGoal | '';
  interest: InterestType | '';
  preferredTime: string;
  budget: string;
  additionalNotes: string;
}

export interface Lead {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  fitnessGoal: FitnessGoal;
  interest: InterestType;
  source: EnquirySource;
  priority: LeadPriority;
  priorityReasons: string[];
  status: LeadStatus;
  lostReason?: string;
  assignedStaffId: string;
  assignedStaffName: string;
  nextFollowUpDate: string;
  isOverdue: boolean;
  doNotContact: boolean;
  createdAt: string;
  updatedAt: string;
  preferredTime: string;
  budget?: string;
  latestMessage: string;
  extractedInfo?: ExtractedEnquiryInfo;
  history: LeadHistory[];
}

export interface TrialSlot {
  id: string;
  date: string;
  timeRange: string;
  label: string;
  capacity: number;
  remaining: number;
  isPeak?: boolean;
}

export type TrialPaymentStatus = 'Pending Verification' | 'Awaiting Payment (Demo)' | 'Adjusted to Membership' | 'Refund Eligible' | 'No Payment';
export type TrialBookingStatus = 'Pending Backend Verification' | 'Scheduled (Demo)' | 'Completed' | 'No-Show' | 'Rescheduled' | 'Cancelled';

export interface TrialBooking {
  id: string;
  bookingCode: string;
  visitorName: string;
  mobile: string;
  email?: string;
  fitnessGoal?: string;
  date: string;
  slotId: string;
  slotLabel: string;
  feeAmount: number;
  paymentStatus: TrialPaymentStatus;
  status: TrialBookingStatus;
  assignedStaffId: string;
  assignedStaffName: string;
  createdAt: string;
  notes?: string;
}

export interface Payment {
  id: string;
  referenceCode: string;
  payerName: string;
  mobile: string;
  type: 'Trial Pass' | 'Membership';
  amount: number;
  gstAmount: number;
  totalAmount: number;
  period: string;
  status: 'Demo Recorded' | 'Pending Verification' | 'Adjusted';
  date: string;
}

export type MessageLanguage = 'English' | 'Tamil';
export type MessageApprovalStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Blocked (DNC)';

export interface FollowUpMessage {
  id: string;
  leadId: string;
  leadName: string;
  leadMobile: string;
  assignedStaffId: string;
  assignedStaffName: string;
  language: MessageLanguage;
  purpose: string;
  content: string;
  status: MessageApprovalStatus;
  doNotContact: boolean;
  activeOfferUsed?: string;
  createdAt: string;
  updatedAt: string;
  approvalHistory: {
    action: string;
    by: string;
    at: string;
    note?: string;
  }[];
}

export interface StaffPerformance {
  staffId: string;
  staffName: string;
  email: string;
  phone: string;
  title: string;
  active: boolean;
  assignedLeads: number;
  leadsHandled: number;
  trialsBooked: number;
  membersJoined: number;
  conversionRate: number;
  overdueFollowUps: number;
}

export interface WebsiteContent {
  brandName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  introText: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  whatsapp: string;
  googleMapsUrl: string;
  stats: { label: string; value: string }[];
}

export interface ContentVersion {
  id: string;
  version: string;
  section: string;
  summary: string;
  updatedBy: string;
  updatedAt: string;
  status: 'Published' | 'Draft' | 'Archived';
  snapshot: Partial<WebsiteContent>;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  language?: 'English' | 'Tamil' | 'Mixed Tamil-English';
  sourcePage?: string;
  isUnknown?: boolean;
}
