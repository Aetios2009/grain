-- ============================================================================
-- 0002_rls_policies.sql
-- Grain: Row-Level Security Policies & Column-Level Mutation Guards
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Enable RLS on all 11 tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_private_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_orbs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vote_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vote_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Non-recursive group lookup helper
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_group_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT group_id
  FROM public.group_members
  WHERE user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.current_user_group_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_group_id() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 1. users: read by self or same-group members; update non-sensitive fields by self
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS users_select_self_or_group ON public.users;
CREATE POLICY users_select_self_or_group
  ON public.users
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR (
      public.current_user_group_id() IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.group_members gm
        WHERE gm.user_id = users.id
          AND gm.group_id = public.current_user_group_id()
      )
    )
  );

DROP POLICY IF EXISTS users_update_self ON public.users;
CREATE POLICY users_update_self
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Block direct client mutations on budget, streak, cap, and onboarding columns
REVOKE UPDATE (
  daily_limit_seconds,
  starting_daily_limit_seconds,
  personal_remaining_seconds,
  personal_reset_date,
  floor_used_date,
  floor_remaining_seconds,
  floor_active_until,
  personal_streak,
  pending_daily_limit_seconds,
  pending_daily_limit_effective_week,
  onboarding_completed
) ON public.users FROM authenticated, anon;

-- ----------------------------------------------------------------------------
-- 2. user_private_settings: strict self-only privacy boundary
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS user_private_settings_select_self ON public.user_private_settings;
CREATE POLICY user_private_settings_select_self
  ON public.user_private_settings
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS user_private_settings_insert_self ON public.user_private_settings;
CREATE POLICY user_private_settings_insert_self
  ON public.user_private_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS user_private_settings_update_self ON public.user_private_settings;
CREATE POLICY user_private_settings_update_self
  ON public.user_private_settings
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS user_private_settings_delete_self ON public.user_private_settings;
CREATE POLICY user_private_settings_delete_self
  ON public.user_private_settings
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Force all blocked-list & swap-credit changes through atomic RPCs
REVOKE INSERT (
  blocked_domains,
  blocked_ios_tokens,
  blocked_android_packages,
  unlocked_swap_credits
) ON public.user_private_settings FROM authenticated, anon;

REVOKE UPDATE (
  blocked_domains,
  blocked_ios_tokens,
  blocked_android_packages,
  unlocked_swap_credits
) ON public.user_private_settings FROM authenticated, anon;

-- ----------------------------------------------------------------------------
-- 3. user_notes: recipient-only read/delete; self or same-group insert
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS user_notes_select_recipient ON public.user_notes;
CREATE POLICY user_notes_select_recipient
  ON public.user_notes
  FOR SELECT
  TO authenticated
  USING (recipient_id = auth.uid());

DROP POLICY IF EXISTS user_notes_delete_recipient ON public.user_notes;
CREATE POLICY user_notes_delete_recipient
  ON public.user_notes
  FOR DELETE
  TO authenticated
  USING (recipient_id = auth.uid());

DROP POLICY IF EXISTS user_notes_insert_self_or_group ON public.user_notes;
CREATE POLICY user_notes_insert_self_or_group
  ON public.user_notes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND (
      (recipient_id = auth.uid() AND is_anonymous = false)
      OR (
        public.current_user_group_id() IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.group_members gm
          WHERE gm.user_id = user_notes.recipient_id
            AND gm.group_id = public.current_user_group_id()
        )
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 4. groups: same-group read; all mutations via atomic RPCs
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS groups_select_member ON public.groups;
CREATE POLICY groups_select_member
  ON public.groups
  FOR SELECT
  TO authenticated
  USING (id = public.current_user_group_id());

-- ----------------------------------------------------------------------------
-- 5. group_members: same-group read; mutations via atomic RPCs / Edge Functions
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS group_members_select_same_group ON public.group_members;
CREATE POLICY group_members_select_same_group
  ON public.group_members
  FOR SELECT
  TO authenticated
  USING (group_id = public.current_user_group_id());

-- ----------------------------------------------------------------------------
-- 6. passes: self or same-group read; mutations via atomic RPCs
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS passes_select_self_or_group ON public.passes;
CREATE POLICY passes_select_self_or_group
  ON public.passes
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR (group_id IS NOT NULL AND group_id = public.current_user_group_id())
  );

-- ----------------------------------------------------------------------------
-- 7. session_orbs: self or same-group read; mutations via atomic RPCs
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS session_orbs_select_self_or_group ON public.session_orbs;
CREATE POLICY session_orbs_select_self_or_group
  ON public.session_orbs
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR (group_id IS NOT NULL AND group_id = public.current_user_group_id())
  );

-- ----------------------------------------------------------------------------
-- 8. chat_events: same-group read; same-group message insert only
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS chat_events_select_group ON public.chat_events;
CREATE POLICY chat_events_select_group
  ON public.chat_events
  FOR SELECT
  TO authenticated
  USING (group_id = public.current_user_group_id());

DROP POLICY IF EXISTS chat_events_insert_message ON public.chat_events;
CREATE POLICY chat_events_insert_message
  ON public.chat_events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    event_type = 'message'
    AND user_id = auth.uid()
    AND group_id = public.current_user_group_id()
    AND jsonb_typeof(payload) = 'object'
    AND char_length(btrim(COALESCE(payload->>'text', ''))) BETWEEN 1 AND 500
  );

-- ----------------------------------------------------------------------------
-- 9. vote_requests: same-group read; mutations via atomic RPCs
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS vote_requests_select_group ON public.vote_requests;
CREATE POLICY vote_requests_select_group
  ON public.vote_requests
  FOR SELECT
  TO authenticated
  USING (group_id = public.current_user_group_id());

-- ----------------------------------------------------------------------------
-- 10. vote_responses: same-group read; voting via atomic RPCs
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS vote_responses_select_group ON public.vote_responses;
CREATE POLICY vote_responses_select_group
  ON public.vote_responses
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.vote_requests vr
      WHERE vr.id = vote_responses.request_id
        AND vr.group_id = public.current_user_group_id()
    )
  );

-- ----------------------------------------------------------------------------
-- 11. device_tokens: strict self-only (service role reads for push delivery)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS device_tokens_select_self ON public.device_tokens;
CREATE POLICY device_tokens_select_self
  ON public.device_tokens
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS device_tokens_insert_self ON public.device_tokens;
CREATE POLICY device_tokens_insert_self
  ON public.device_tokens
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS device_tokens_update_self ON public.device_tokens;
CREATE POLICY device_tokens_update_self
  ON public.device_tokens
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS device_tokens_delete_self ON public.device_tokens;
CREATE POLICY device_tokens_delete_self
  ON public.device_tokens
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
