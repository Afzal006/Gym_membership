-- =============================================================================
-- FITZONE Supabase Row Level Security (RLS) Policies — Stage 3 (Auth & RBAC)
-- =============================================================================
-- Run AFTER Stage 2 (`rls_policies.sql`). Safe to re-run (idempotent via
-- CREATE OR REPLACE FUNCTION and DROP POLICY IF EXISTS).
--
-- SECURITY GUARANTEES:
--   1. NO recursive RLS policies (helper functions are SECURITY DEFINER with
--      locked `search_path = public`).
--   2. Execute on all 4 helper functions is revoked from PUBLIC and anon, and
--      granted explicitly to `authenticated` only.
--   3. ONLY two internal roles exist: STAFF and OWNER (no Sales Manager role).
--   4. Inactive accounts (is_active = FALSE) immediately lose all RLS access.
--   5. Staff can access ONLY enquiries assigned to their own staff_profile_id
--      and related customer/note/follow-up rows. Staff CANNOT delete follow-ups.
--   6. Owner has full management access to authorized CRM & CMS records.
--   7. NO permissive `USING (true)` policies anywhere.
--   8. Users CANNOT change their own role or active status.
-- =============================================================================

-- Helper 1: active role for current Supabase Auth user ('STAFF' | 'OWNER' | NULL)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.auth_user_id = auth.uid()
    AND p.is_active = TRUE
  LIMIT 1;
$$;

-- Helper 2: active staff_profile_id for current Supabase Auth user
CREATE OR REPLACE FUNCTION public.current_staff_profile_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sp.id
  FROM public.staff_profiles sp
  INNER JOIN public.profiles p ON p.id = sp.profile_id
  WHERE p.auth_user_id = auth.uid()
    AND p.is_active = TRUE
    AND sp.is_active = TRUE
    AND p.role = 'STAFF'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'OWNER';
$$;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'STAFF'
     AND public.current_staff_profile_id() IS NOT NULL;
$$;

-- Explicitly revoke default PUBLIC and anon execute grants; grant to authenticated only
REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_staff_profile_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_active_owner() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_active_staff() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_staff_profile_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_active_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_active_staff() TO authenticated;

-- =============================================================================
-- PROFILES & STAFF_PROFILES
-- =============================================================================

DROP POLICY IF EXISTS "profiles_select_self_or_owner" ON public.profiles;
CREATE POLICY "profiles_select_self_or_owner"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_active_owner());

-- Prevent self-promotion or self-reactivation: only OWNER may update profiles
DROP POLICY IF EXISTS "profiles_owner_update" ON public.profiles;
CREATE POLICY "profiles_owner_update"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_active_owner())
  WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "staff_profiles_select_self_or_owner" ON public.staff_profiles;
CREATE POLICY "staff_profiles_select_self_or_owner"
  ON public.staff_profiles
  FOR SELECT
  TO authenticated
  USING (id = public.current_staff_profile_id() OR public.is_active_owner());

DROP POLICY IF EXISTS "staff_profiles_owner_manage" ON public.staff_profiles;
CREATE POLICY "staff_profiles_owner_manage"
  ON public.staff_profiles
  FOR ALL
  TO authenticated
  USING (public.is_active_owner())
  WITH CHECK (public.is_active_owner());

-- =============================================================================
-- ENQUIRIES & CUSTOMERS (Strict assigned-lead scoping for STAFF)
-- =============================================================================

DROP POLICY IF EXISTS "enquiries_owner_all" ON public.enquiries;
CREATE POLICY "enquiries_owner_all"
  ON public.enquiries
  FOR ALL
  TO authenticated
  USING (public.is_active_owner())
  WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "enquiries_staff_select_assigned" ON public.enquiries;
CREATE POLICY "enquiries_staff_select_assigned"
  ON public.enquiries
  FOR SELECT
  TO authenticated
  USING (
    public.is_active_staff()
    AND assigned_staff_id = public.current_staff_profile_id()
  );

-- Staff may update status/details of assigned leads ONLY and may NOT reassign leads
DROP POLICY IF EXISTS "enquiries_staff_update_assigned" ON public.enquiries;
CREATE POLICY "enquiries_staff_update_assigned"
  ON public.enquiries
  FOR UPDATE
  TO authenticated
  USING (
    public.is_active_staff()
    AND assigned_staff_id = public.current_staff_profile_id()
  )
  WITH CHECK (
    public.is_active_staff()
    AND assigned_staff_id = public.current_staff_profile_id()
  );

DROP POLICY IF EXISTS "customers_owner_all" ON public.customers;
CREATE POLICY "customers_owner_all"
  ON public.customers
  FOR ALL
  TO authenticated
  USING (public.is_active_owner())
  WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "customers_staff_select_assigned" ON public.customers;
CREATE POLICY "customers_staff_select_assigned"
  ON public.customers
  FOR SELECT
  TO authenticated
  USING (
    public.is_active_staff()
    AND EXISTS (
      SELECT 1
      FROM public.enquiries e
      WHERE e.customer_id = customers.id
        AND e.assigned_staff_id = public.current_staff_profile_id()
    )
  );

-- =============================================================================
-- LEAD NOTES, FOLLOW-UPS, AND STATUS HISTORY (Scoped to assigned leads)
-- =============================================================================

DROP POLICY IF EXISTS "lead_notes_owner_all" ON public.lead_notes;
CREATE POLICY "lead_notes_owner_all"
  ON public.lead_notes
  FOR ALL
  TO authenticated
  USING (public.is_active_owner())
  WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "lead_notes_staff_select_insert_assigned" ON public.lead_notes;
DROP POLICY IF EXISTS "lead_notes_staff_select_assigned" ON public.lead_notes;
CREATE POLICY "lead_notes_staff_select_assigned"
  ON public.lead_notes
  FOR SELECT
  TO authenticated
  USING (
    public.is_active_staff()
    AND EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = lead_notes.enquiry_id
        AND e.assigned_staff_id = public.current_staff_profile_id()
    )
  );

DROP POLICY IF EXISTS "lead_notes_staff_insert_assigned" ON public.lead_notes;
CREATE POLICY "lead_notes_staff_insert_assigned"
  ON public.lead_notes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_active_staff()
    AND EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = lead_notes.enquiry_id
        AND e.assigned_staff_id = public.current_staff_profile_id()
    )
  );

DROP POLICY IF EXISTS "follow_ups_owner_all" ON public.follow_ups;
CREATE POLICY "follow_ups_owner_all"
  ON public.follow_ups
  FOR ALL
  TO authenticated
  USING (public.is_active_owner())
  WITH CHECK (public.is_active_owner());

-- Staff may SELECT, INSERT, and UPDATE follow-ups on assigned leads ONLY (NO DELETE)
DROP POLICY IF EXISTS "follow_ups_staff_assigned" ON public.follow_ups;
DROP POLICY IF EXISTS "follow_ups_staff_select_assigned" ON public.follow_ups;
CREATE POLICY "follow_ups_staff_select_assigned"
  ON public.follow_ups
  FOR SELECT
  TO authenticated
  USING (
    public.is_active_staff()
    AND EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = follow_ups.enquiry_id
        AND e.assigned_staff_id = public.current_staff_profile_id()
    )
  );

DROP POLICY IF EXISTS "follow_ups_staff_insert_assigned" ON public.follow_ups;
CREATE POLICY "follow_ups_staff_insert_assigned"
  ON public.follow_ups
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_active_staff()
    AND EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = follow_ups.enquiry_id
        AND e.assigned_staff_id = public.current_staff_profile_id()
    )
  );

DROP POLICY IF EXISTS "follow_ups_staff_update_assigned" ON public.follow_ups;
CREATE POLICY "follow_ups_staff_update_assigned"
  ON public.follow_ups
  FOR UPDATE
  TO authenticated
  USING (
    public.is_active_staff()
    AND EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = follow_ups.enquiry_id
        AND e.assigned_staff_id = public.current_staff_profile_id()
    )
  )
  WITH CHECK (
    public.is_active_staff()
    AND EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = follow_ups.enquiry_id
        AND e.assigned_staff_id = public.current_staff_profile_id()
    )
  );

DROP POLICY IF EXISTS "lead_status_history_owner_all" ON public.lead_status_history;
CREATE POLICY "lead_status_history_owner_all"
  ON public.lead_status_history
  FOR ALL
  TO authenticated
  USING (public.is_active_owner())
  WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "lead_status_history_staff_select_assigned" ON public.lead_status_history;
CREATE POLICY "lead_status_history_staff_select_assigned"
  ON public.lead_status_history
  FOR SELECT
  TO authenticated
  USING (
    public.is_active_staff()
    AND EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = lead_status_history.enquiry_id
        AND e.assigned_staff_id = public.current_staff_profile_id()
    )
  );

DROP POLICY IF EXISTS "lead_status_history_staff_insert_assigned" ON public.lead_status_history;
CREATE POLICY "lead_status_history_staff_insert_assigned"
  ON public.lead_status_history
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_active_staff()
    AND EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = lead_status_history.enquiry_id
        AND e.assigned_staff_id = public.current_staff_profile_id()
    )
  );

-- =============================================================================
-- OWNER-ONLY INTERNAL TABLES (No anon, no STAFF access)
-- =============================================================================

DROP POLICY IF EXISTS "lead_assignments_owner_all" ON public.lead_assignments;
CREATE POLICY "lead_assignments_owner_all"
  ON public.lead_assignments FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "enquiry_history_owner_all" ON public.enquiry_history;
CREATE POLICY "enquiry_history_owner_all"
  ON public.enquiry_history FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "payments_owner_all" ON public.payments;
CREATE POLICY "payments_owner_all"
  ON public.payments FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "payment_webhook_events_owner_all" ON public.payment_webhook_events;
CREATE POLICY "payment_webhook_events_owner_all"
  ON public.payment_webhook_events FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "refunds_owner_all" ON public.refunds;
CREATE POLICY "refunds_owner_all"
  ON public.refunds FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "audit_logs_owner_select" ON public.audit_logs;
CREATE POLICY "audit_logs_owner_select"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_active_owner());

DROP POLICY IF EXISTS "gym_settings_owner_all" ON public.gym_settings;
CREATE POLICY "gym_settings_owner_all"
  ON public.gym_settings FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "ai_analysis_results_owner_all" ON public.ai_analysis_results;
CREATE POLICY "ai_analysis_results_owner_all"
  ON public.ai_analysis_results FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "ai_message_drafts_owner_all" ON public.ai_message_drafts;
CREATE POLICY "ai_message_drafts_owner_all"
  ON public.ai_message_drafts FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "website_content_owner_all" ON public.website_content;
CREATE POLICY "website_content_owner_all"
  ON public.website_content FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "website_content_versions_owner_all" ON public.website_content_versions;
CREATE POLICY "website_content_versions_owner_all"
  ON public.website_content_versions FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "membership_plans_owner_all" ON public.membership_plans;
CREATE POLICY "membership_plans_owner_all"
  ON public.membership_plans FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "offers_owner_all" ON public.offers;
CREATE POLICY "offers_owner_all"
  ON public.offers FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "trainers_owner_all" ON public.trainers;
CREATE POLICY "trainers_owner_all"
  ON public.trainers FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "facilities_owner_all" ON public.facilities;
CREATE POLICY "facilities_owner_all"
  ON public.facilities FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "gallery_images_owner_all" ON public.gallery_images;
CREATE POLICY "gallery_images_owner_all"
  ON public.gallery_images FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "faqs_owner_all" ON public.faqs;
CREATE POLICY "faqs_owner_all"
  ON public.faqs FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "trial_slots_owner_all" ON public.trial_slots;
CREATE POLICY "trial_slots_owner_all"
  ON public.trial_slots FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "trial_bookings_owner_all" ON public.trial_bookings;
CREATE POLICY "trial_bookings_owner_all"
  ON public.trial_bookings FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "booking_status_history_owner_all" ON public.booking_status_history;
CREATE POLICY "booking_status_history_owner_all"
  ON public.booking_status_history FOR ALL TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());
