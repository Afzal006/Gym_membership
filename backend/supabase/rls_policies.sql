-- =============================================================================
-- FITZONE Supabase Row Level Security (RLS) Policies — Stage 2 Baseline
-- =============================================================================
-- SECURITY MODEL:
--   1. Enable RLS on ALL 27 application tables (default-deny).
--   2. Public visitors (`anon` role) may ONLY read published/active public CMS
--      data (website_content, membership_plans, offers, trainers, facilities,
--      gallery_images, faqs).
--   3. Public visitors CANNOT read or write customers, enquiries, lead notes,
--      follow-ups, trial bookings, payments, refunds, webhooks, profiles,
--      staff_profiles, AI results/drafts, gym_settings, or audit_logs.
--   4. Authenticated Staff (`STAFF`) and Gym Owner (`OWNER`) policies depend on
--      verified Supabase Auth (`auth.uid()`) mapped to `profiles.auth_user_id`.
--      Those policies will be enabled in STAGE 3 once Auth is configured.
--      NO permissive temporary policies are granted here.
-- =============================================================================

-- Enable RLS on all 27 tables (default-deny)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trial_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trial_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_content_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trainers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gym_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_analysis_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_message_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- PUBLIC READ-ONLY POLICIES (Active / Published Website Content Only)
-- =============================================================================

DROP POLICY IF EXISTS "public_read_published_website_content" ON public.website_content;
CREATE POLICY "public_read_published_website_content"
  ON public.website_content
  FOR SELECT
  TO anon, authenticated
  USING (is_published = TRUE);

DROP POLICY IF EXISTS "public_read_active_membership_plans" ON public.membership_plans;
CREATE POLICY "public_read_active_membership_plans"
  ON public.membership_plans
  FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "public_read_active_offers" ON public.offers;
CREATE POLICY "public_read_active_offers"
  ON public.offers
  FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "public_read_active_trainers" ON public.trainers;
CREATE POLICY "public_read_active_trainers"
  ON public.trainers
  FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "public_read_active_facilities" ON public.facilities;
CREATE POLICY "public_read_active_facilities"
  ON public.facilities
  FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "public_read_active_gallery_images" ON public.gallery_images;
CREATE POLICY "public_read_active_gallery_images"
  ON public.gallery_images
  FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "public_read_published_faqs" ON public.faqs;
CREATE POLICY "public_read_published_faqs"
  ON public.faqs
  FOR SELECT
  TO anon, authenticated
  USING (is_published = TRUE);

-- =============================================================================
-- STAGE 3 PLACEHOLDERS (DO NOT ENABLE UNTIL SUPABASE AUTH IS CONFIGURED)
-- =============================================================================
-- After Stage 3 links `auth.users.id` -> `public.profiles.auth_user_id`:
--
-- 1. Helper SQL functions (SECURITY DEFINER):
--    - current_user_role() -> returns 'STAFF' or 'OWNER' for auth.uid()
--    - current_staff_profile_id() -> returns staff_profiles.id for auth.uid()
--
-- 2. OWNER full-management policies on CRM, bookings, CMS, staff, and reports.
-- 3. STAFF read/update policies scoped strictly to:
--      enquiries.assigned_staff_id = current_staff_profile_id()
--    (No Sales Manager role exists.)
-- 4. Public enquiry submission & trial booking go through the FastAPI backend
--    using transactional validation (3 enquiries/phone/day, slot locking,
--    and verified payment webhooks), NEVER direct anon INSERTs.
-- =============================================================================
