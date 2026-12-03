-- ============================================================================
-- 0001_initial_schema.sql
-- Grain: Core Postgres Schema, Constraints, Triggers, Auth Init & Realtime
-- ============================================================================

-- Required cryptographic utilities (gen_random_uuid, gen_random_bytes)
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Best-effort extension enablement for scheduling & outbound webhooks
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron extension unavailable in this environment: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_net') THEN
    CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_net extension unavailable in this environment: %', SQLERRM;
END $$;

-- ----------------------------------------------------------------------------
-- 1. users (Note: Focus Hours are group-only in groups.group_focus_hours)
-- ----------------------------------------------------------------------------
CREATE TABLE public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Grain User'
    CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 32),
  orb_color text NOT NULL DEFAULT '#FF5C00'
    CHECK (orb_color ~ '^#[0-9A-Fa-f]{6}$'),
  avatar_url text,
  timezone text NOT NULL DEFAULT 'UTC',
  daily_limit_seconds integer NOT NULL DEFAULT 3600
    CHECK (daily_limit_seconds BETWEEN 900 AND 14400),
  starting_daily_limit_seconds integer NOT NULL DEFAULT 3600
    CHECK (starting_daily_limit_seconds BETWEEN 1800 AND 14400),
  personal_remaining_seconds integer NOT NULL DEFAULT 3600
    CHECK (personal_remaining_seconds >= 0),
  personal_reset_date date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  floor_used_date date,
  floor_remaining_seconds integer NOT NULL DEFAULT 300
    CHECK (floor_remaining_seconds BETWEEN 0 AND 300),
  floor_active_until timestamptz,
  tone_mode text NOT NULL DEFAULT 'roast'
    CHECK (tone_mode IN ('roast', 'supportive')),
  personal_streak integer NOT NULL DEFAULT 0
    CHECK (personal_streak >= 0),
  pending_daily_limit_seconds integer
    CHECK (pending_daily_limit_seconds IS NULL OR pending_daily_limit_seconds BETWEEN 1800 AND 14400),
  pending_daily_limit_effective_week date,
  onboarding_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. user_private_settings (Strict self-only privacy boundary)
-- ----------------------------------------------------------------------------
CREATE TABLE public.user_private_settings (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_domains text[] NOT NULL DEFAULT '{}',
  blocked_ios_tokens text,
  blocked_android_packages text[] NOT NULL DEFAULT '{}',
  unlocked_swap_credits integer NOT NULL DEFAULT 0
    CHECK (unlocked_swap_credits >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. user_notes (Up to 9 saved custom notes per recipient, <= 120 chars)
-- ----------------------------------------------------------------------------
CREATE TABLE public.user_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  is_anonymous boolean NOT NULL DEFAULT false,
  body text NOT NULL
    CHECK (char_length(btrim(body)) >= 1 AND char_length(body) <= 120),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX user_notes_recipient_id_idx
  ON public.user_notes (recipient_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.enforce_user_note_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
  v_recipient_name text;
BEGIN
  IF char_length(NEW.body) > 120 OR char_length(btrim(NEW.body)) = 0 THEN
    RAISE EXCEPTION 'Note body must be between 1 and 120 characters.'
      USING ERRCODE = '22023';
  END IF;

  SELECT display_name
  INTO v_recipient_name
  FROM public.users
  WHERE id = NEW.recipient_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Recipient user not found.'
      USING ERRCODE = '23503';
  END IF;

  SELECT COUNT(*)
  INTO v_count
  FROM public.user_notes
  WHERE recipient_id = NEW.recipient_id;

  IF v_count >= 9 THEN
    RAISE EXCEPTION '%''s note pool is full (9/9). They''ll need to delete a note first.', v_recipient_name
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_user_note_limit
  BEFORE INSERT ON public.user_notes
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_user_note_limit();

-- ----------------------------------------------------------------------------
-- 4. groups
-- ----------------------------------------------------------------------------
CREATE TABLE public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_code text NOT NULL UNIQUE,
  timezone text NOT NULL DEFAULT 'UTC',
  group_cap_percent integer NOT NULL DEFAULT 70
    CHECK (group_cap_percent BETWEEN 50 AND 80),
  weekly_ratchet_percent integer NOT NULL DEFAULT 10
    CHECK (weekly_ratchet_percent BETWEEN 0 AND 25),
  group_focus_hours jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(group_focus_hours) = 'array'),
  group_weekly_cap_seconds integer NOT NULL
    CHECK (group_weekly_cap_seconds >= 0),
  group_remaining_seconds integer NOT NULL
    CHECK (group_remaining_seconds >= 0),
  week_start_date date NOT NULL,
  group_streak integer NOT NULL DEFAULT 0
    CHECK (group_streak >= 0),
  solo_since timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. group_members (user_id PK enforces 1-group-max per user)
-- ----------------------------------------------------------------------------
CREATE TABLE public.group_members (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  orb_color text NOT NULL
    CHECK (orb_color ~ '^#[0-9A-Fa-f]{6}$'),
  weekly_used_seconds integer NOT NULL DEFAULT 0
    CHECK (weekly_used_seconds >= 0),
  joined_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX group_members_group_id_idx
  ON public.group_members (group_id);

-- Keep group_members.orb_color aligned when users.orb_color changes
CREATE OR REPLACE FUNCTION public.sync_member_orb_color()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.orb_color IS DISTINCT FROM OLD.orb_color THEN
    UPDATE public.group_members
    SET orb_color = NEW.orb_color
    WHERE user_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_member_orb_color
  AFTER UPDATE OF orb_color ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_member_orb_color();

-- ----------------------------------------------------------------------------
-- 6. passes (Max 1 active pass per user across all devices)
-- ----------------------------------------------------------------------------
CREATE TABLE public.passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  group_id uuid REFERENCES public.groups(id) ON DELETE SET NULL,
  excuse_type text NOT NULL
    CHECK (excuse_type IN (
      'quick_dm',
      'work_school',
      'looking_up',
      'catch_up',
      'just_bored',
      'focus_custom'
    )),
  excuse_text text
    CHECK (excuse_text IS NULL OR char_length(excuse_text) <= 120),
  planned_seconds integer NOT NULL
    CHECK (planned_seconds BETWEEN 60 AND 1200),
  actual_seconds integer
    CHECK (actual_seconds IS NULL OR actual_seconds >= 0),
  status text NOT NULL
    CHECK (status IN ('active', 'completed', 'stopped_early')),
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  ended_at timestamptz
);

CREATE UNIQUE INDEX passes_one_active_per_user
  ON public.passes (user_id)
  WHERE status = 'active';

CREATE INDEX passes_active_expires_idx
  ON public.passes (expires_at)
  WHERE status = 'active';

CREATE INDEX passes_group_started_idx
  ON public.passes (group_id, started_at DESC);

-- ----------------------------------------------------------------------------
-- 7. session_orbs (Group-visible bottom-bulb orbs; zero app/URL data)
-- ----------------------------------------------------------------------------
CREATE TABLE public.session_orbs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_id uuid NOT NULL UNIQUE REFERENCES public.passes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  group_id uuid REFERENCES public.groups(id) ON DELETE SET NULL,
  orb_color text NOT NULL
    CHECK (orb_color ~ '^#[0-9A-Fa-f]{6}$'),
  duration_seconds integer NOT NULL
    CHECK (duration_seconds >= 1),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX session_orbs_group_created_idx
  ON public.session_orbs (group_id, created_at DESC);

CREATE INDEX session_orbs_user_created_idx
  ON public.session_orbs (user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. chat_events
-- ----------------------------------------------------------------------------
CREATE TABLE public.chat_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  event_type text NOT NULL
    CHECK (event_type IN ('message', 'unlock_log', 'vote_card', 'system_notice')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX chat_events_group_created_idx
  ON public.chat_events (group_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 9. vote_requests
-- ----------------------------------------------------------------------------
CREATE TABLE public.vote_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  requester_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tier integer NOT NULL CHECK (tier IN (1, 2, 3)),
  action_type text NOT NULL
    CHECK (action_type IN (
      'focus_unlock',
      'app_swap',
      'raise_personal_cap',
      'group_loosen',
      'leave_group'
    )),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'auto_completed')),
  required_approvals integer NOT NULL CHECK (required_approvals >= 1),
  expires_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX vote_requests_one_pending_leave_per_group
  ON public.vote_requests (group_id)
  WHERE action_type = 'leave_group' AND status = 'pending';

CREATE INDEX vote_requests_group_status_idx
  ON public.vote_requests (group_id, status, created_at DESC);

-- ----------------------------------------------------------------------------
-- 10. vote_responses
-- ----------------------------------------------------------------------------
CREATE TABLE public.vote_responses (
  request_id uuid NOT NULL REFERENCES public.vote_requests(id) ON DELETE CASCADE,
  voter_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('approve', 'reject')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (request_id, voter_id)
);

-- ----------------------------------------------------------------------------
-- 11. device_tokens (Mobile-only push tokens: iOS APNs & Android FCM)
-- ----------------------------------------------------------------------------
CREATE TABLE public.device_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('ios', 'android')),
  token text NOT NULL UNIQUE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX device_tokens_user_id_idx
  ON public.device_tokens (user_id);

-- ----------------------------------------------------------------------------
-- Auth Initialization Trigger (auth.users -> public.users & private settings)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_avatar text;
BEGIN
  -- Import Google profile photo only; display_name is always chosen in onboarding.
  v_avatar := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'avatar_url', ''),
    NULLIF(NEW.raw_user_meta_data->>'picture', '')
  );

  INSERT INTO public.users (id, avatar_url)
  VALUES (NEW.id, v_avatar)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_private_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- Realtime Publication Configuration
-- ----------------------------------------------------------------------------
ALTER TABLE public.group_members REPLICA IDENTITY FULL;
ALTER TABLE public.passes REPLICA IDENTITY FULL;

DO $$
DECLARE
  v_tbl text;
  v_tables text[] := ARRAY[
    'chat_events',
    'vote_requests',
    'groups',
    'session_orbs',
    'group_members',
    'users',
    'user_private_settings',
    'passes'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_tbl IN ARRAY v_tables LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = v_tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_tbl);
      END IF;
    END LOOP;
  END IF;
END $$;
