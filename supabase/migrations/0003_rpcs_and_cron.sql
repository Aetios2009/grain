-- ============================================================================
-- 0003_rpcs_and_cron.sql
-- Grain: Atomic SECURITY DEFINER RPCs, Rollovers, Voting & pg_cron Maintenance
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Internal Helpers (Not directly callable by clients)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public._safe_timezone(p_tz text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean text := NULLIF(btrim(COALESCE(p_tz, '')), '');
BEGIN
  IF v_clean IS NULL THEN
    RETURN 'UTC';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_clean) THEN
    RETURN v_clean;
  END IF;

  RETURN 'UTC';
END;
$$;

CREATE OR REPLACE FUNCTION public._normalize_text_array(
  p_items text[],
  p_lowercase boolean DEFAULT false
)
RETURNS text[]
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(array_agg(val ORDER BY first_ord), '{}'::text[])
  FROM (
    SELECT
      CASE WHEN p_lowercase THEN lower(btrim(x)) ELSE btrim(x) END AS val,
      min(ord) AS first_ord
    FROM unnest(COALESCE(p_items, '{}'::text[])) WITH ORDINALITY AS t(x, ord)
    WHERE x IS NOT NULL AND btrim(x) <> ''
    GROUP BY CASE WHEN p_lowercase THEN lower(btrim(x)) ELSE btrim(x) END
  ) deduped;
$$;

CREATE OR REPLACE FUNCTION public._generate_invite_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_suffix text;
  v_candidate text;
  v_i integer;
  v_idx integer;
BEGIN
  FOR v_attempt IN 1..25 LOOP
    v_bytes := extensions.gen_random_bytes(5);
    v_suffix := '';
    FOR v_i IN 0..4 LOOP
      v_idx := (get_byte(v_bytes, v_i) % length(v_alphabet)) + 1;
      v_suffix := v_suffix || substr(v_alphabet, v_idx, 1);
    END LOOP;
    v_candidate := 'GRAIN-' || v_suffix;

    IF NOT EXISTS (SELECT 1 FROM public.groups WHERE invite_code = v_candidate) THEN
      RETURN v_candidate;
    END IF;
  END LOOP;

  RAISE EXCEPTION 'Failed to generate unique invite code.'
    USING ERRCODE = 'P0001';
END;
$$;

CREATE OR REPLACE FUNCTION public._format_excuse_label(
  p_excuse_type text,
  p_excuse_text text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_custom text := NULLIF(btrim(COALESCE(p_excuse_text, '')), '');
  v_preset text;
BEGIN
  IF v_custom IS NOT NULL THEN
    RETURN v_custom;
  END IF;

  v_preset := CASE p_excuse_type
    WHEN 'quick_dm' THEN 'Quick DM / Reply'
    WHEN 'work_school' THEN 'Work or School'
    WHEN 'looking_up' THEN 'Looking Something Up'
    WHEN 'catch_up' THEN 'Catch-up (Stories, Posts, etc.)'
    WHEN 'just_bored' THEN 'Just Bored (No Excuse)'
    WHEN 'focus_custom' THEN 'Focus-Hour Request'
    ELSE p_excuse_type
  END;

  RETURN v_preset;
END;
$$;

-- Returns the end timestamp of the active focus window, or NULL if outside Focus Hours.
-- Expects JSONB array of { "days": [0..6], "start": "HH:MM", "end": "HH:MM", "enabled": true }.
CREATE OR REPLACE FUNCTION public._get_active_focus_window_end(
  p_focus_hours jsonb,
  p_timezone text,
  p_now timestamptz DEFAULT now()
)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz text := public._safe_timezone(p_timezone);
  v_local_ts timestamp := p_now AT TIME ZONE v_tz;
  v_local_date date := v_local_ts::date;
  v_local_time time := v_local_ts::time;
  v_dow integer := EXTRACT(DOW FROM v_local_ts)::integer;
  v_prev_dow integer := (v_dow + 6) % 7;
  v_elem jsonb;
  v_start_time time;
  v_end_time time;
  v_days integer[];
  v_candidate_end timestamptz;
  v_max_end timestamptz := NULL;
BEGIN
  IF p_focus_hours IS NULL OR jsonb_typeof(p_focus_hours) <> 'array' THEN
    RETURN NULL;
  END IF;

  FOR v_elem IN SELECT value FROM jsonb_array_elements(p_focus_hours) LOOP
    IF COALESCE((v_elem->>'enabled')::boolean, true) = false THEN
      CONTINUE;
    END IF;

    IF NULLIF(v_elem->>'start', '') IS NULL OR NULLIF(v_elem->>'end', '') IS NULL THEN
      CONTINUE;
    END IF;

    v_start_time := (v_elem->>'start')::time;
    v_end_time := (v_elem->>'end')::time;

    IF jsonb_typeof(v_elem->'days') = 'array' THEN
      SELECT COALESCE(array_agg((d)::integer), '{}'::integer[])
      INTO v_days
      FROM jsonb_array_elements_text(v_elem->'days') AS d;
    ELSE
      v_days := ARRAY[0, 1, 2, 3, 4, 5, 6];
    END IF;

    IF v_end_time > v_start_time THEN
      IF v_dow = ANY(v_days) AND v_local_time >= v_start_time AND v_local_time < v_end_time THEN
        v_candidate_end := (v_local_date + v_end_time) AT TIME ZONE v_tz;
        IF v_max_end IS NULL OR v_candidate_end > v_max_end THEN
          v_max_end := v_candidate_end;
        END IF;
      END IF;
    ELSIF v_end_time < v_start_time THEN
      -- Overnight window (e.g. 22:00 -> 06:00)
      IF v_dow = ANY(v_days) AND v_local_time >= v_start_time THEN
        v_candidate_end := ((v_local_date + 1) + v_end_time) AT TIME ZONE v_tz;
        IF v_max_end IS NULL OR v_candidate_end > v_max_end THEN
          v_max_end := v_candidate_end;
        END IF;
      ELSIF v_prev_dow = ANY(v_days) AND v_local_time < v_end_time THEN
        v_candidate_end := (v_local_date + v_end_time) AT TIME ZONE v_tz;
        IF v_max_end IS NULL OR v_candidate_end > v_max_end THEN
          v_max_end := v_candidate_end;
        END IF;
      END IF;
    END IF;
  END LOOP;

  RETURN v_max_end;
END;
$$;

CREATE OR REPLACE FUNCTION public._recompute_group_weekly_cap(p_group_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cap_percent integer;
  v_total_daily_weekly bigint;
  v_new_cap integer;
BEGIN
  SELECT group_cap_percent
  INTO v_cap_percent
  FROM public.groups
  WHERE id = p_group_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  SELECT COALESCE(SUM(u.daily_limit_seconds::bigint * 7), 0)
  INTO v_total_daily_weekly
  FROM public.group_members gm
  JOIN public.users u ON u.id = gm.user_id
  WHERE gm.group_id = p_group_id;

  v_new_cap := GREATEST(0, ROUND((v_cap_percent::numeric / 100.0) * v_total_daily_weekly::numeric)::integer);
  RETURN v_new_cap;
END;
$$;

-- Internal group rollover (caller must be authorized; acquires locks in order: groups -> users -> group_members)
CREATE OR REPLACE FUNCTION public._rollover_group(p_group_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group public.groups%ROWTYPE;
  v_current_monday date;
  v_weeks_elapsed integer;
  v_w integer;
  v_new_streak integer;
  v_member record;
  v_allowance integer;
  v_used integer;
  v_unused integer;
  v_floor integer;
  v_unused_ratio numeric;
  v_shrink_fraction numeric;
  v_next_daily integer;
  v_new_cap integer;
BEGIN
  SELECT *
  INTO v_group
  FROM public.groups
  WHERE id = p_group_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_current_monday := date_trunc('week', now() AT TIME ZONE public._safe_timezone(v_group.timezone))::date;
  IF v_current_monday <= v_group.week_start_date THEN
    RETURN;
  END IF;

  v_weeks_elapsed := GREATEST(1, (v_current_monday - v_group.week_start_date) / 7);

  IF v_group.group_remaining_seconds > 0 THEN
    v_new_streak := v_group.group_streak + v_weeks_elapsed;
  ELSE
    v_new_streak := GREATEST(0, v_weeks_elapsed - 1);
  END IF;

  -- Apply Monday 0-25% shrink ratchet & any pending raises for each member in deterministic order
  FOR v_member IN
    SELECT
      u.id AS user_id,
      u.daily_limit_seconds,
      u.starting_daily_limit_seconds,
      u.personal_remaining_seconds,
      u.pending_daily_limit_seconds,
      u.pending_daily_limit_effective_week,
      gm.weekly_used_seconds
    FROM public.group_members gm
    JOIN public.users u ON u.id = gm.user_id
    WHERE gm.group_id = p_group_id
    ORDER BY u.id
    FOR UPDATE OF u, gm
  LOOP
    v_next_daily := v_member.daily_limit_seconds;
    v_used := v_member.weekly_used_seconds;

    IF v_member.pending_daily_limit_seconds IS NOT NULL
      AND v_current_monday >= COALESCE(v_member.pending_daily_limit_effective_week, v_current_monday) THEN
      v_next_daily := v_member.pending_daily_limit_seconds;
    END IF;

    v_floor := GREATEST(900, ROUND(v_member.starting_daily_limit_seconds::numeric * 0.5)::integer);

    FOR v_w IN 1..LEAST(v_weeks_elapsed, 52) LOOP
      v_allowance := v_next_daily * 7;
      v_unused := GREATEST(0, v_allowance - v_used);

      IF v_unused > 0 AND v_group.weekly_ratchet_percent > 0 THEN
        v_unused_ratio := LEAST(1.0::numeric, v_unused::numeric / GREATEST(1, v_allowance)::numeric);
        v_shrink_fraction := (v_group.weekly_ratchet_percent::numeric / 100.0) * v_unused_ratio;
        v_next_daily := GREATEST(
          v_floor,
          ROUND(v_next_daily::numeric * (1.0 - v_shrink_fraction))::integer
        );
      END IF;

      -- Any subsequent missed weeks after the first had 0 usage
      v_used := 0;
    END LOOP;

    UPDATE public.users
    SET
      daily_limit_seconds = v_next_daily,
      personal_remaining_seconds = LEAST(personal_remaining_seconds, v_next_daily),
      pending_daily_limit_seconds = CASE
        WHEN pending_daily_limit_seconds IS NOT NULL
          AND v_current_monday >= COALESCE(pending_daily_limit_effective_week, v_current_monday)
        THEN NULL
        ELSE pending_daily_limit_seconds
      END,
      pending_daily_limit_effective_week = CASE
        WHEN pending_daily_limit_seconds IS NOT NULL
          AND v_current_monday >= COALESCE(pending_daily_limit_effective_week, v_current_monday)
        THEN NULL
        ELSE pending_daily_limit_effective_week
      END,
      updated_at = now()
    WHERE id = v_member.user_id;

    UPDATE public.group_members
    SET weekly_used_seconds = 0
    WHERE user_id = v_member.user_id;
  END LOOP;

  v_new_cap := public._recompute_group_weekly_cap(p_group_id);

  UPDATE public.groups
  SET
    group_weekly_cap_seconds = v_new_cap,
    group_remaining_seconds = v_new_cap,
    week_start_date = v_current_monday,
    group_streak = v_new_streak,
    updated_at = now()
  WHERE id = p_group_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. _ensure_rollovers_internal & public ensure_rollovers(p_user_id, p_group_id)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._ensure_rollovers_internal(
  p_user_id uuid,
  p_group_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group_id uuid;
  v_user public.users%ROWTYPE;
  v_group public.groups%ROWTYPE;
  v_user_tz text;
  v_local_today date;
  v_user_monday date;
  v_days_elapsed integer;
  v_new_streak integer;
  v_next_daily integer;
  v_new_remaining integer;
BEGIN
  SELECT group_id
  INTO v_group_id
  FROM public.group_members
  WHERE user_id = p_user_id;

  IF p_group_id IS NOT NULL THEN
    v_group_id := p_group_id;
  END IF;

  -- Lock group first (if any) to enforce canonical lock order: groups -> users
  IF v_group_id IS NOT NULL THEN
    PERFORM public._rollover_group(v_group_id);
  END IF;

  SELECT *
  INTO v_user
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found.'
      USING ERRCODE = 'P0002';
  END IF;

  v_user_tz := public._safe_timezone(v_user.timezone);
  v_local_today := (now() AT TIME ZONE v_user_tz)::date;
  v_user_monday := date_trunc('week', now() AT TIME ZONE v_user_tz)::date;
  v_next_daily := v_user.daily_limit_seconds;
  v_new_remaining := v_user.personal_remaining_seconds;
  v_new_streak := v_user.personal_streak;

  -- Solo user Monday pending raise activation
  IF v_group_id IS NULL
    AND v_user.pending_daily_limit_seconds IS NOT NULL
    AND v_user_monday >= COALESCE(v_user.pending_daily_limit_effective_week, v_user_monday) THEN
    v_next_daily := v_user.pending_daily_limit_seconds;
    UPDATE public.users
    SET
      daily_limit_seconds = v_next_daily,
      pending_daily_limit_seconds = NULL,
      pending_daily_limit_effective_week = NULL,
      updated_at = now()
    WHERE id = p_user_id;
  END IF;

  -- Personal daily 00:00 reset + streak evaluation
  IF v_local_today > v_user.personal_reset_date THEN
    v_days_elapsed := v_local_today - v_user.personal_reset_date;
    IF v_user.personal_remaining_seconds > 0 THEN
      v_new_streak := v_user.personal_streak + v_days_elapsed;
    ELSE
      v_new_streak := GREATEST(0, v_days_elapsed - 1);
    END IF;
    v_new_remaining := v_next_daily;

    UPDATE public.users
    SET
      personal_remaining_seconds = v_new_remaining,
      personal_reset_date = v_local_today,
      personal_streak = v_new_streak,
      updated_at = now()
    WHERE id = p_user_id;
  END IF;

  IF v_group_id IS NOT NULL THEN
    SELECT * INTO v_group FROM public.groups WHERE id = v_group_id;
  END IF;

  RETURN jsonb_build_object(
    'user_id', p_user_id,
    'group_id', v_group_id,
    'daily_limit_seconds', v_next_daily,
    'personal_remaining_seconds', v_new_remaining,
    'personal_streak', v_new_streak,
    'group_weekly_cap_seconds', v_group.group_weekly_cap_seconds,
    'group_remaining_seconds', v_group.group_remaining_seconds,
    'group_streak', v_group.group_streak
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_rollovers(
  p_user_id uuid,
  p_group_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_actual_group_id uuid;
BEGIN
  IF v_caller IS NOT NULL AND v_caller <> p_user_id THEN
    RAISE EXCEPTION 'Unauthorized rollover request.'
      USING ERRCODE = '42501';
  END IF;

  IF p_group_id IS NOT NULL AND v_caller IS NOT NULL THEN
    SELECT group_id INTO v_actual_group_id
    FROM public.group_members
    WHERE user_id = p_user_id;

    IF v_actual_group_id IS DISTINCT FROM p_group_id THEN
      RAISE EXCEPTION 'User does not belong to specified group.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN public._ensure_rollovers_internal(p_user_id, p_group_id);
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. complete_onboarding
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_onboarding(
  p_display_name text,
  p_orb_color text,
  p_avatar_url text,
  p_timezone text,
  p_daily_limit_seconds integer,
  p_tone_mode text,
  p_blocked_domains text[],
  p_blocked_android_packages text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_clean_name text;
  v_tz text;
  v_local_today date;
  v_user public.users%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  v_clean_name := btrim(COALESCE(p_display_name, ''));
  IF char_length(v_clean_name) < 1 OR char_length(v_clean_name) > 32 THEN
    RAISE EXCEPTION 'Display name must be between 1 and 32 characters.'
      USING ERRCODE = '22023';
  END IF;

  IF COALESCE(p_orb_color, '') !~ '^#[0-9A-Fa-f]{6}$' THEN
    RAISE EXCEPTION 'Invalid orb color hex format.' USING ERRCODE = '22023';
  END IF;

  IF p_daily_limit_seconds < 1800 OR p_daily_limit_seconds > 14400 THEN
    RAISE EXCEPTION 'Daily limit must be between 1800 and 14400 seconds.'
      USING ERRCODE = '22023';
  END IF;

  IF p_tone_mode NOT IN ('roast', 'supportive') THEN
    RAISE EXCEPTION 'Invalid tone mode.' USING ERRCODE = '22023';
  END IF;

  v_tz := public._safe_timezone(p_timezone);
  v_local_today := (now() AT TIME ZONE v_tz)::date;

  SELECT * INTO v_user FROM public.users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.users (id) VALUES (v_user_id)
    ON CONFLICT (id) DO NOTHING;
    SELECT * INTO v_user FROM public.users WHERE id = v_user_id FOR UPDATE;
  END IF;

  -- Replay guard: once onboarding has completed, re-running onboarding must never alter saved settings.
  IF COALESCE(v_user.onboarding_completed, false) THEN
    RETURN row_to_json(v_user)::jsonb;
  END IF;

  UPDATE public.users
  SET
    display_name = v_clean_name,
    orb_color = upper(p_orb_color),
    avatar_url = COALESCE(NULLIF(btrim(COALESCE(p_avatar_url, '')), ''), avatar_url, 'preset:alex'),
    timezone = v_tz,
    daily_limit_seconds = p_daily_limit_seconds,
    starting_daily_limit_seconds = p_daily_limit_seconds,
    personal_remaining_seconds = p_daily_limit_seconds,
    personal_reset_date = v_local_today,
    tone_mode = p_tone_mode,
    onboarding_completed = true,
    updated_at = now()
  WHERE id = v_user_id
  RETURNING * INTO v_user;

  INSERT INTO public.user_private_settings (
    user_id,
    blocked_domains,
    blocked_android_packages,
    updated_at
  )
  VALUES (
    v_user_id,
    public._normalize_text_array(p_blocked_domains, true),
    public._normalize_text_array(p_blocked_android_packages, false),
    now()
  )
  ON CONFLICT (user_id) DO UPDATE
  SET
    blocked_domains = EXCLUDED.blocked_domains,
    blocked_android_packages = EXCLUDED.blocked_android_packages,
    updated_at = now();

  RETURN to_jsonb(v_user);
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. create_group, join_group, rotate_invite_code
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_group(
  p_group_cap_percent integer,
  p_weekly_ratchet_percent integer,
  p_focus_hours jsonb,
  p_timezone text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_user public.users%ROWTYPE;
  v_tz text;
  v_week_start date;
  v_cap_seconds integer;
  v_invite_code text;
  v_group public.groups%ROWTYPE;
  v_focus jsonb := COALESCE(p_focus_hours, '[]'::jsonb);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF p_group_cap_percent < 50 OR p_group_cap_percent > 80 THEN
    RAISE EXCEPTION 'Group cap percent must be between 50 and 80.'
      USING ERRCODE = '22023';
  END IF;

  IF p_weekly_ratchet_percent < 0 OR p_weekly_ratchet_percent > 25 THEN
    RAISE EXCEPTION 'Weekly ratchet percent must be between 0 and 25.'
      USING ERRCODE = '22023';
  END IF;

  IF jsonb_typeof(v_focus) <> 'array' THEN
    RAISE EXCEPTION 'Focus hours must be a JSON array.' USING ERRCODE = '22023';
  END IF;

  PERFORM public.ensure_rollovers(v_user_id, NULL);

  SELECT * INTO v_user FROM public.users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (SELECT 1 FROM public.group_members WHERE user_id = v_user_id) THEN
    RAISE EXCEPTION 'You are already in a group.' USING ERRCODE = 'P0001';
  END IF;

  v_tz := public._safe_timezone(COALESCE(NULLIF(btrim(COALESCE(p_timezone, '')), ''), v_user.timezone));
  v_week_start := date_trunc('week', now() AT TIME ZONE v_tz)::date;
  v_cap_seconds := ROUND((p_group_cap_percent::numeric / 100.0) * (v_user.daily_limit_seconds::numeric * 7))::integer;
  v_invite_code := public._generate_invite_code();

  INSERT INTO public.groups (
    invite_code,
    timezone,
    group_cap_percent,
    weekly_ratchet_percent,
    group_focus_hours,
    group_weekly_cap_seconds,
    group_remaining_seconds,
    week_start_date,
    group_streak,
    solo_since
  )
  VALUES (
    v_invite_code,
    v_tz,
    p_group_cap_percent,
    p_weekly_ratchet_percent,
    v_focus,
    v_cap_seconds,
    v_cap_seconds,
    v_week_start,
    0,
    now()
  )
  RETURNING * INTO v_group;

  INSERT INTO public.group_members (user_id, group_id, orb_color, weekly_used_seconds)
  VALUES (v_user_id, v_group.id, v_user.orb_color, 0);

  RETURN to_jsonb(v_group);
END;
$$;

-- Forward declaration helper: evaluates a vote request (defined fully below)
-- Called after join/leave/uninstall to keep dynamic N thresholds accurate.

CREATE OR REPLACE FUNCTION public._internal_start_pass(
  p_user_id uuid,
  p_planned_seconds integer,
  p_excuse_type text,
  p_excuse_text text DEFAULT NULL,
  p_bypass_focus_hours boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group_id uuid;
  v_user public.users%ROWTYPE;
  v_group public.groups%ROWTYPE;
  v_available integer;
  v_pass public.passes%ROWTYPE;
  v_excuse_label text;
  v_minutes integer;
  v_expired_rec record;
BEGIN
  IF p_planned_seconds < 60 OR p_planned_seconds > 1200 THEN
    RAISE EXCEPTION 'Pass duration must be between 60 and 1200 seconds.'
      USING ERRCODE = '22023';
  END IF;

  IF p_excuse_type NOT IN (
    'quick_dm', 'work_school', 'looking_up', 'catch_up', 'just_bored', 'focus_custom'
  ) THEN
    RAISE EXCEPTION 'Invalid excuse type.' USING ERRCODE = '22023';
  END IF;

  IF p_excuse_text IS NOT NULL AND char_length(p_excuse_text) > 120 THEN
    RAISE EXCEPTION 'Excuse text must be 120 characters or fewer.'
      USING ERRCODE = '22023';
  END IF;

  -- Finalize any stale expired active pass for this user before checking concurrency
  FOR v_expired_rec IN
    SELECT p.id, p.user_id, p.group_id, p.planned_seconds, p.expires_at, u.orb_color
    FROM public.passes p
    JOIN public.users u ON u.id = p.user_id
    WHERE p.user_id = p_user_id
      AND p.status = 'active'
      AND p.expires_at <= now()
    FOR UPDATE OF p
  LOOP
    UPDATE public.passes
    SET
      status = 'completed',
      actual_seconds = v_expired_rec.planned_seconds,
      ended_at = v_expired_rec.expires_at
    WHERE id = v_expired_rec.id;

    INSERT INTO public.session_orbs (
      pass_id, user_id, group_id, orb_color, duration_seconds
    )
    VALUES (
      v_expired_rec.id,
      v_expired_rec.user_id,
      v_expired_rec.group_id,
      v_expired_rec.orb_color,
      v_expired_rec.planned_seconds
    )
    ON CONFLICT (pass_id) DO NOTHING;
  END LOOP;

  -- Rollover before locking balances
  SELECT group_id INTO v_group_id FROM public.group_members WHERE user_id = p_user_id;
  PERFORM public._ensure_rollovers_internal(p_user_id, v_group_id);

  -- Lock in canonical order: groups -> users -> group_members
  IF v_group_id IS NOT NULL THEN
    SELECT * INTO v_group FROM public.groups WHERE id = v_group_id FOR UPDATE;
  END IF;

  SELECT * INTO v_user FROM public.users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found.' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.passes WHERE user_id = p_user_id AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'An active pass is already running on one of your devices.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_group_id IS NOT NULL AND NOT p_bypass_focus_hours THEN
    IF public._get_active_focus_window_end(v_group.group_focus_hours, v_group.timezone, now()) IS NOT NULL THEN
      RAISE EXCEPTION 'Group Focus Hours are active. Request time from your group instead.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  v_available := v_user.personal_remaining_seconds;
  IF v_group_id IS NOT NULL THEN
    v_available := LEAST(v_available, v_group.group_remaining_seconds);
  END IF;

  IF v_available < p_planned_seconds THEN
    RAISE EXCEPTION 'Insufficient sand remaining (%s available, %s requested).',
      v_available, p_planned_seconds
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.users
  SET
    personal_remaining_seconds = personal_remaining_seconds - p_planned_seconds,
    updated_at = now()
  WHERE id = p_user_id;

  IF v_group_id IS NOT NULL THEN
    UPDATE public.groups
    SET
      group_remaining_seconds = group_remaining_seconds - p_planned_seconds,
      updated_at = now()
    WHERE id = v_group_id;

    UPDATE public.group_members
    SET weekly_used_seconds = weekly_used_seconds + p_planned_seconds
    WHERE user_id = p_user_id;
  END IF;

  INSERT INTO public.passes (
    user_id,
    group_id,
    excuse_type,
    excuse_text,
    planned_seconds,
    status,
    started_at,
    expires_at
  )
  VALUES (
    p_user_id,
    v_group_id,
    p_excuse_type,
    NULLIF(btrim(COALESCE(p_excuse_text, '')), ''),
    p_planned_seconds,
    'active',
    now(),
    now() + make_interval(secs => p_planned_seconds)
  )
  RETURNING * INTO v_pass;

  IF v_group_id IS NOT NULL THEN
    v_excuse_label := public._format_excuse_label(p_excuse_type, p_excuse_text);
    v_minutes := GREATEST(1, ROUND(p_planned_seconds::numeric / 60.0)::integer);

    INSERT INTO public.chat_events (group_id, user_id, event_type, payload)
    VALUES (
      v_group_id,
      p_user_id,
      'unlock_log',
      jsonb_build_object(
        'text', format('%s unlocked for %sm — "%s"', v_user.display_name, v_minutes, v_excuse_label),
        'pass_id', v_pass.id,
        'display_name', v_user.display_name,
        'planned_seconds', p_planned_seconds,
        'minutes', v_minutes,
        'excuse_type', p_excuse_type,
        'excuse_label', v_excuse_label
      )
    );
  END IF;

  RETURN to_jsonb(v_pass);
END;
$$;

CREATE OR REPLACE FUNCTION public._evaluate_vote_request(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.vote_requests%ROWTYPE;
  v_group public.groups%ROWTYPE;
  v_member_count integer;
  v_yes_count integer;
  v_no_count integer;
  v_non_req_yes integer;
  v_non_req_no integer;
  v_other_members integer;
  v_threshold integer;
  v_next_status text := 'pending';
  v_req_user public.users%ROWTYPE;
  v_new_limit integer;
  v_delta integer;
  v_old_cap integer;
  v_new_cap integer;
  v_new_group_cap_pct integer;
  v_new_ratchet_pct integer;
  v_new_focus jsonb;
  v_pass_result jsonb;
BEGIN
  SELECT *
  INTO v_req
  FROM public.vote_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND OR v_req.status <> 'pending' THEN
    RETURN to_jsonb(v_req);
  END IF;

  SELECT *
  INTO v_group
  FROM public.groups
  WHERE id = v_req.group_id
  FOR UPDATE;

  SELECT COUNT(*)::integer
  INTO v_member_count
  FROM public.group_members
  WHERE group_id = v_req.group_id;

  IF v_req.tier = 2 THEN
    v_threshold := 1;

    SELECT
      COUNT(*) FILTER (WHERE voter_id <> v_req.requester_id AND decision = 'approve')::integer,
      COUNT(*) FILTER (WHERE voter_id <> v_req.requester_id AND decision = 'reject')::integer
    INTO v_non_req_yes, v_non_req_no
    FROM public.vote_responses
    WHERE request_id = v_req.id;

    v_other_members := GREATEST(0, v_member_count - 1);

    IF v_member_count <= 1 OR v_non_req_yes >= 1 THEN
      v_next_status := 'approved';
    ELSIF v_other_members > 0 AND v_non_req_no >= v_other_members THEN
      v_next_status := 'rejected';
    END IF;
  ELSE
    -- Tier 3: floor(N / 2) + 1 (requester auto-vote included in vote_responses)
    v_threshold := (GREATEST(1, v_member_count) / 2) + 1;

    SELECT
      COUNT(*) FILTER (WHERE decision = 'approve')::integer,
      COUNT(*) FILTER (WHERE decision = 'reject')::integer
    INTO v_yes_count, v_no_count
    FROM public.vote_responses
    WHERE request_id = v_req.id;

    IF v_yes_count >= v_threshold THEN
      v_next_status := 'approved';
    ELSIF v_no_count > (GREATEST(1, v_member_count) - v_threshold) THEN
      v_next_status := 'rejected';
    END IF;
  END IF;

  IF v_next_status = 'pending' THEN
    IF v_req.required_approvals IS DISTINCT FROM v_threshold THEN
      UPDATE public.vote_requests
      SET required_approvals = v_threshold
      WHERE id = v_req.id
      RETURNING * INTO v_req;

      UPDATE public.chat_events
      SET payload = payload || jsonb_build_object('required_approvals', v_threshold)
      WHERE group_id = v_req.group_id
        AND event_type = 'vote_card'
        AND payload->>'request_id' = v_req.id::text;
    END IF;

    RETURN to_jsonb(v_req);
  END IF;

  UPDATE public.vote_requests
  SET
    status = v_next_status,
    required_approvals = v_threshold,
    resolved_at = now()
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  UPDATE public.chat_events
  SET payload = payload || jsonb_build_object(
    'status', v_next_status,
    'required_approvals', v_threshold
  )
  WHERE group_id = v_req.group_id
    AND event_type = 'vote_card'
    AND payload->>'request_id' = v_req.id::text;

  IF v_next_status = 'approved' THEN
    IF v_req.action_type = 'focus_unlock' THEN
      v_pass_result := public._internal_start_pass(
        v_req.requester_id,
        (v_req.payload->>'planned_seconds')::integer,
        COALESCE(v_req.payload->>'excuse_type', 'focus_custom'),
        v_req.payload->>'excuse_text',
        true
      );

    ELSIF v_req.action_type = 'app_swap' THEN
      UPDATE public.user_private_settings
      SET
        unlocked_swap_credits = unlocked_swap_credits + 1,
        updated_at = now()
      WHERE user_id = v_req.requester_id;

    ELSIF v_req.action_type = 'raise_personal_cap' THEN
      SELECT * INTO v_req_user FROM public.users WHERE id = v_req.requester_id FOR UPDATE;
      v_new_limit := (v_req.payload->>'new_daily_limit_seconds')::integer;
      v_delta := GREATEST(0, v_new_limit - v_req_user.daily_limit_seconds);

      UPDATE public.users
      SET
        daily_limit_seconds = v_new_limit,
        personal_remaining_seconds = LEAST(v_new_limit, personal_remaining_seconds + v_delta),
        pending_daily_limit_seconds = NULL,
        pending_daily_limit_effective_week = NULL,
        updated_at = now()
      WHERE id = v_req.requester_id;

      v_old_cap := v_group.group_weekly_cap_seconds;
      v_new_cap := public._recompute_group_weekly_cap(v_req.group_id);

      UPDATE public.groups
      SET
        group_weekly_cap_seconds = v_new_cap,
        group_remaining_seconds = LEAST(v_new_cap, group_remaining_seconds + GREATEST(0, v_new_cap - v_old_cap)),
        updated_at = now()
      WHERE id = v_req.group_id;

    ELSIF v_req.action_type = 'group_loosen' THEN
      v_old_cap := v_group.group_weekly_cap_seconds;
      v_new_group_cap_pct := COALESCE((v_req.payload->>'group_cap_percent')::integer, v_group.group_cap_percent);
      v_new_ratchet_pct := COALESCE((v_req.payload->>'weekly_ratchet_percent')::integer, v_group.weekly_ratchet_percent);
      v_new_focus := COALESCE(v_req.payload->'group_focus_hours', v_group.group_focus_hours);

      UPDATE public.groups
      SET
        group_cap_percent = v_new_group_cap_pct,
        weekly_ratchet_percent = v_new_ratchet_pct,
        group_focus_hours = v_new_focus,
        updated_at = now()
      WHERE id = v_req.group_id;

      v_new_cap := public._recompute_group_weekly_cap(v_req.group_id);

      UPDATE public.groups
      SET
        group_weekly_cap_seconds = v_new_cap,
        group_remaining_seconds = LEAST(v_new_cap, group_remaining_seconds + GREATEST(0, v_new_cap - v_old_cap)),
        updated_at = now()
      WHERE id = v_req.group_id;

    ELSIF v_req.action_type = 'leave_group' THEN
      PERFORM public._remove_member_from_group(v_req.requester_id, v_req.group_id, 'left');
    END IF;
  END IF;

  RETURN to_jsonb(v_req);
END;
$$;

CREATE OR REPLACE FUNCTION public._remove_member_from_group(
  p_user_id uuid,
  p_group_id uuid,
  p_reason text -- 'left' | 'auto_left' | 'uninstalled'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group public.groups%ROWTYPE;
  v_user_name text;
  v_remaining_count integer;
  v_new_code text;
  v_new_cap integer;
  v_notice_text text;
  v_open_req record;
BEGIN
  SELECT *
  INTO v_group
  FROM public.groups
  WHERE id = p_group_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT display_name
  INTO v_user_name
  FROM public.users
  WHERE id = p_user_id;

  v_user_name := COALESCE(v_user_name, 'A member');

  DELETE FROM public.group_members
  WHERE user_id = p_user_id
    AND group_id = p_group_id;

  SELECT COUNT(*)::integer
  INTO v_remaining_count
  FROM public.group_members
  WHERE group_id = p_group_id;

  IF v_remaining_count = 0 THEN
    DELETE FROM public.groups WHERE id = p_group_id;
    RETURN;
  END IF;

  -- Close any other pending vote requests authored by the departed member
  FOR v_open_req IN
    SELECT id
    FROM public.vote_requests
    WHERE group_id = p_group_id
      AND requester_id = p_user_id
      AND status = 'pending'
    FOR UPDATE
  LOOP
    UPDATE public.vote_requests
    SET status = 'rejected', resolved_at = now()
    WHERE id = v_open_req.id;

    UPDATE public.chat_events
    SET payload = payload || jsonb_build_object('status', 'rejected')
    WHERE group_id = p_group_id
      AND event_type = 'vote_card'
      AND payload->>'request_id' = v_open_req.id::text;
  END LOOP;

  -- Remove departed member's votes from remaining open requests so dynamic N recalculates cleanly
  DELETE FROM public.vote_responses vr
  USING public.vote_requests req
  WHERE vr.request_id = req.id
    AND req.group_id = p_group_id
    AND req.status = 'pending'
    AND vr.voter_id = p_user_id;

  v_new_code := public._generate_invite_code();
  v_new_cap := public._recompute_group_weekly_cap(p_group_id);

  UPDATE public.groups
  SET
    invite_code = v_new_code,
    group_weekly_cap_seconds = v_new_cap,
    group_remaining_seconds = LEAST(group_remaining_seconds, v_new_cap),
    solo_since = CASE WHEN v_remaining_count = 1 THEN COALESCE(solo_since, now()) ELSE NULL END,
    updated_at = now()
  WHERE id = p_group_id;

  IF p_reason = 'uninstalled' THEN
    v_notice_text := format('%s was removed (app uninstalled). Invite code rotated.', v_user_name);
  ELSE
    v_notice_text := format('%s left the group. Invite code rotated.', v_user_name);
  END IF;

  INSERT INTO public.chat_events (group_id, user_id, event_type, payload)
  VALUES (
    p_group_id,
    NULL,
    'system_notice',
    jsonb_build_object(
      'text', v_notice_text,
      'kind', p_reason,
      'user_id', p_user_id
    )
  );

  -- Dynamically recalculate remaining open votes for updated N
  FOR v_open_req IN
    SELECT id
    FROM public.vote_requests
    WHERE group_id = p_group_id
      AND status = 'pending'
    ORDER BY created_at ASC
  LOOP
    PERFORM public._evaluate_vote_request(v_open_req.id);
  END LOOP;
END;
$$;

-- Now define join_group and rotate_invite_code
CREATE OR REPLACE FUNCTION public.join_group(p_invite_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_clean_code text := upper(btrim(COALESCE(p_invite_code, '')));
  v_group_id uuid;
  v_group public.groups%ROWTYPE;
  v_user public.users%ROWTYPE;
  v_old_cap integer;
  v_new_cap integer;
  v_delta integer;
  v_open_req record;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF v_clean_code = '' THEN
    RAISE EXCEPTION 'Invite code is required.' USING ERRCODE = '22023';
  END IF;

  SELECT id INTO v_group_id
  FROM public.groups
  WHERE invite_code = v_clean_code;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid invite code.' USING ERRCODE = 'P0002';
  END IF;

  -- Rollover target group & joining user before computing new cap
  PERFORM public._rollover_group(v_group_id);
  PERFORM public.ensure_rollovers(v_user_id, NULL);

  SELECT * INTO v_group FROM public.groups WHERE id = v_group_id FOR UPDATE;
  SELECT * INTO v_user FROM public.users WHERE id = v_user_id FOR UPDATE;

  IF EXISTS (SELECT 1 FROM public.group_members WHERE user_id = v_user_id) THEN
    RAISE EXCEPTION 'You are already in a group.' USING ERRCODE = 'P0001';
  END IF;

  v_old_cap := v_group.group_weekly_cap_seconds;

  INSERT INTO public.group_members (user_id, group_id, orb_color, weekly_used_seconds)
  VALUES (v_user_id, v_group_id, v_user.orb_color, 0);

  v_new_cap := public._recompute_group_weekly_cap(v_group_id);
  v_delta := GREATEST(0, v_new_cap - v_old_cap);

  UPDATE public.groups
  SET
    group_weekly_cap_seconds = v_new_cap,
    group_remaining_seconds = LEAST(v_new_cap, group_remaining_seconds + v_delta),
    solo_since = NULL,
    updated_at = now()
  WHERE id = v_group_id
  RETURNING * INTO v_group;

  INSERT INTO public.chat_events (group_id, user_id, event_type, payload)
  VALUES (
    v_group_id,
    NULL,
    'system_notice',
    jsonb_build_object(
      'text', format('%s joined the group.', v_user.display_name),
      'kind', 'member_joined',
      'user_id', v_user_id
    )
  );

  -- Update majority thresholds on any open votes for new N
  FOR v_open_req IN
    SELECT id
    FROM public.vote_requests
    WHERE group_id = v_group_id
      AND status = 'pending'
    ORDER BY created_at ASC
  LOOP
    PERFORM public._evaluate_vote_request(v_open_req.id);
  END LOOP;

  RETURN to_jsonb(v_group);
END;
$$;

CREATE OR REPLACE FUNCTION public.rotate_invite_code(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_new_code text;
BEGIN
  IF v_caller IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.group_members WHERE group_id = p_group_id AND user_id = v_caller
  ) THEN
    RAISE EXCEPTION 'Not a member of this group.' USING ERRCODE = '42501';
  END IF;

  PERFORM 1 FROM public.groups WHERE id = p_group_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Group not found.' USING ERRCODE = 'P0002';
  END IF;

  v_new_code := public._generate_invite_code();

  UPDATE public.groups
  SET invite_code = v_new_code, updated_at = now()
  WHERE id = p_group_id;

  RETURN jsonb_build_object('group_id', p_group_id, 'invite_code', v_new_code);
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Pass Lifecycle RPCs: start_pass, stop_pass_early, finalize_expired_passes
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.start_pass(
  p_planned_seconds integer,
  p_excuse_type text,
  p_excuse_text text DEFAULT NULL,
  p_bypass_focus_hours boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_effective_bypass boolean := false;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  -- Clients cannot bypass Focus Hours directly; Focus-Hour bypass only occurs inside cast_vote
  IF p_bypass_focus_hours AND current_setting('grain.internal_focus_bypass', true) = 'true' THEN
    v_effective_bypass := true;
  END IF;

  RETURN public._internal_start_pass(
    v_user_id,
    p_planned_seconds,
    p_excuse_type,
    p_excuse_text,
    v_effective_bypass
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.stop_pass_early(p_pass_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_pass public.passes%ROWTYPE;
  v_user public.users%ROWTYPE;
  v_group public.groups%ROWTYPE;
  v_actual integer;
  v_refund integer;
  v_new_status text;
  v_ended_at timestamptz;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_pass FROM public.passes WHERE id = p_pass_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pass not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_pass.user_id <> v_user_id THEN
    RAISE EXCEPTION 'Unauthorized pass access.' USING ERRCODE = '42501';
  END IF;

  IF v_pass.status <> 'active' THEN
    RAISE EXCEPTION 'Pass is already finished.' USING ERRCODE = 'P0001';
  END IF;

  IF now() >= v_pass.expires_at THEN
    v_actual := v_pass.planned_seconds;
    v_refund := 0;
    v_new_status := 'completed';
    v_ended_at := v_pass.expires_at;
  ELSE
    v_actual := GREATEST(
      1,
      LEAST(v_pass.planned_seconds, FLOOR(EXTRACT(EPOCH FROM (now() - v_pass.started_at)))::integer)
    );
    v_refund := GREATEST(0, v_pass.planned_seconds - v_actual);
    v_new_status := 'stopped_early';
    v_ended_at := now();
  END IF;

  -- Canonical lock order: groups -> users -> group_members
  IF v_pass.group_id IS NOT NULL THEN
    SELECT * INTO v_group FROM public.groups WHERE id = v_pass.group_id FOR UPDATE;
  END IF;

  SELECT * INTO v_user FROM public.users WHERE id = v_user_id FOR UPDATE;

  IF v_refund > 0 THEN
    UPDATE public.users
    SET
      personal_remaining_seconds = LEAST(daily_limit_seconds, personal_remaining_seconds + v_refund),
      updated_at = now()
    WHERE id = v_user_id;

    IF v_pass.group_id IS NOT NULL AND v_group.id IS NOT NULL THEN
      UPDATE public.groups
      SET
        group_remaining_seconds = LEAST(group_weekly_cap_seconds, group_remaining_seconds + v_refund),
        updated_at = now()
      WHERE id = v_pass.group_id;

      UPDATE public.group_members
      SET weekly_used_seconds = GREATEST(0, weekly_used_seconds - v_refund)
      WHERE user_id = v_user_id AND group_id = v_pass.group_id;
    END IF;
  END IF;

  UPDATE public.passes
  SET
    status = v_new_status,
    actual_seconds = v_actual,
    ended_at = v_ended_at
  WHERE id = v_pass.id;

  INSERT INTO public.session_orbs (
    pass_id, user_id, group_id, orb_color, duration_seconds
  )
  VALUES (
    v_pass.id, v_user_id, v_pass.group_id, v_user.orb_color, v_actual
  )
  ON CONFLICT (pass_id) DO NOTHING;

  RETURN jsonb_build_object(
    'pass_id', v_pass.id,
    'status', v_new_status,
    'actual_seconds', v_actual,
    'refunded_seconds', v_refund
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_expired_passes()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rec record;
  v_count integer := 0;
BEGIN
  FOR v_rec IN
    SELECT p.id, p.user_id, p.group_id, p.planned_seconds, p.expires_at, u.orb_color
    FROM public.passes p
    JOIN public.users u ON u.id = p.user_id
    WHERE p.status = 'active'
      AND p.expires_at <= now()
    FOR UPDATE OF p SKIP LOCKED
  LOOP
    UPDATE public.passes
    SET
      status = 'completed',
      actual_seconds = v_rec.planned_seconds,
      ended_at = v_rec.expires_at
    WHERE id = v_rec.id;

    INSERT INTO public.session_orbs (
      pass_id, user_id, group_id, orb_color, duration_seconds
    )
    VALUES (
      v_rec.id, v_rec.user_id, v_rec.group_id, v_rec.orb_color, v_rec.planned_seconds
    )
    ON CONFLICT (pass_id) DO NOTHING;

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. use_safety_floor & stop_safety_floor_early (1x/day untracked 5-min bank)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.use_safety_floor()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_user public.users%ROWTYPE;
  v_local_today date;
  v_bank_seconds integer;
  v_expires_at timestamptz;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found.' USING ERRCODE = 'P0002';
  END IF;

  v_local_today := (now() AT TIME ZONE public._safe_timezone(v_user.timezone))::date;

  -- If already active, return the running expiry window
  IF v_user.floor_active_until IS NOT NULL AND v_user.floor_active_until > now() THEN
    RETURN jsonb_build_object(
      'expires_at', v_user.floor_active_until,
      'used_date', v_local_today,
      'granted_seconds', GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_user.floor_active_until - now())))::integer)
    );
  END IF;

  IF v_user.floor_used_date IS DISTINCT FROM v_local_today THEN
    v_bank_seconds := 300;
  ELSE
    v_bank_seconds := GREATEST(0, COALESCE(v_user.floor_remaining_seconds, 0));
  END IF;

  IF v_bank_seconds <= 0 THEN
    RAISE EXCEPTION '5-Minute Safety Floor already used today.'
      USING ERRCODE = 'P0001';
  END IF;

  v_expires_at := now() + make_interval(secs => v_bank_seconds);

  UPDATE public.users
  SET
    floor_used_date = v_local_today,
    floor_remaining_seconds = 0,
    floor_active_until = v_expires_at,
    updated_at = now()
  WHERE id = v_user_id;

  -- Untracked & unlogged: zero clock deduction, zero orb, zero chat_events.
  RETURN jsonb_build_object(
    'expires_at', v_expires_at,
    'used_date', v_local_today,
    'granted_seconds', v_bank_seconds
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.stop_safety_floor_early()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_user public.users%ROWTYPE;
  v_local_today date;
  v_remaining integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found.' USING ERRCODE = 'P0002';
  END IF;

  v_local_today := (now() AT TIME ZONE public._safe_timezone(v_user.timezone))::date;

  IF v_user.floor_active_until IS NOT NULL AND v_user.floor_active_until > now() THEN
    v_remaining := GREATEST(0, LEAST(300, FLOOR(EXTRACT(EPOCH FROM (v_user.floor_active_until - now())))::integer));
  END IF;

  UPDATE public.users
  SET
    floor_used_date = v_local_today,
    floor_remaining_seconds = v_remaining,
    floor_active_until = NULL,
    updated_at = now()
  WHERE id = v_user_id;

  RETURN jsonb_build_object(
    'remaining_seconds', v_remaining,
    'used_date', v_local_today
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Private Blocked Items RPCs: add_blocked_items, update_solo_blocked_items, consume_app_swap
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_blocked_items(
  p_domains text[] DEFAULT '{}',
  p_android_packages text[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_settings public.user_private_settings%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.user_private_settings (user_id)
  VALUES (v_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_settings
  FROM public.user_private_settings
  WHERE user_id = v_user_id
  FOR UPDATE;

  UPDATE public.user_private_settings
  SET
    blocked_domains = public._normalize_text_array(
      v_settings.blocked_domains || COALESCE(p_domains, '{}'::text[]),
      true
    ),
    blocked_android_packages = public._normalize_text_array(
      v_settings.blocked_android_packages || COALESCE(p_android_packages, '{}'::text[]),
      false
    ),
    updated_at = now()
  WHERE user_id = v_user_id
  RETURNING * INTO v_settings;

  RETURN to_jsonb(v_settings);
END;
$$;

CREATE OR REPLACE FUNCTION public.update_solo_blocked_items(
  p_domains text[],
  p_android_packages text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_settings public.user_private_settings%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (SELECT 1 FROM public.group_members WHERE user_id = v_user_id) THEN
    RAISE EXCEPTION 'Group members must request an app swap vote to remove or replace blocked items.'
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.user_private_settings (user_id)
  VALUES (v_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.user_private_settings
  SET
    blocked_domains = public._normalize_text_array(p_domains, true),
    blocked_android_packages = public._normalize_text_array(p_android_packages, false),
    updated_at = now()
  WHERE user_id = v_user_id
  RETURNING * INTO v_settings;

  RETURN to_jsonb(v_settings);
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_app_swap(
  p_domains text[],
  p_android_packages text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_in_group boolean;
  v_settings public.user_private_settings%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  v_in_group := EXISTS (SELECT 1 FROM public.group_members WHERE user_id = v_user_id);

  SELECT * INTO v_settings
  FROM public.user_private_settings
  WHERE user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Private settings row not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_in_group AND v_settings.unlocked_swap_credits <= 0 THEN
    RAISE EXCEPTION 'No approved app swap credits available. Request an app swap vote first.'
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.user_private_settings
  SET
    blocked_domains = public._normalize_text_array(p_domains, true),
    blocked_android_packages = public._normalize_text_array(p_android_packages, false),
    unlocked_swap_credits = CASE
      WHEN v_in_group THEN unlocked_swap_credits - 1
      ELSE unlocked_swap_credits
    END,
    updated_at = now()
  WHERE user_id = v_user_id
  RETURNING * INTO v_settings;

  RETURN to_jsonb(v_settings);
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. Tier 1 Tightening & Solo Daily Cap Raise
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_tier1_tightening(
  p_daily_limit_seconds integer DEFAULT NULL,
  p_group_cap_percent integer DEFAULT NULL,
  p_weekly_ratchet_percent integer DEFAULT NULL,
  p_add_focus_hours jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_group_id uuid;
  v_user public.users%ROWTYPE;
  v_group public.groups%ROWTYPE;
  v_new_cap integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  PERFORM public.ensure_rollovers(v_user_id, NULL);

  SELECT group_id INTO v_group_id FROM public.group_members WHERE user_id = v_user_id;

  IF v_group_id IS NOT NULL THEN
    SELECT * INTO v_group FROM public.groups WHERE id = v_group_id FOR UPDATE;
  END IF;

  SELECT * INTO v_user FROM public.users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found.' USING ERRCODE = 'P0002';
  END IF;

  IF p_daily_limit_seconds IS NOT NULL THEN
    IF p_daily_limit_seconds < 900 OR p_daily_limit_seconds > 14400 THEN
      RAISE EXCEPTION 'Daily limit must be between 900 and 14400 seconds.'
        USING ERRCODE = '22023';
    END IF;

    IF p_daily_limit_seconds > v_user.daily_limit_seconds THEN
      RAISE EXCEPTION 'Raising your daily limit is not a Tier 1 tightening action.'
        USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.users
    SET
      daily_limit_seconds = p_daily_limit_seconds,
      personal_remaining_seconds = LEAST(personal_remaining_seconds, p_daily_limit_seconds),
      pending_daily_limit_seconds = CASE
        WHEN pending_daily_limit_seconds IS NOT NULL AND pending_daily_limit_seconds <= p_daily_limit_seconds
        THEN NULL
        ELSE pending_daily_limit_seconds
      END,
      updated_at = now()
    WHERE id = v_user_id
    RETURNING * INTO v_user;
  END IF;

  IF p_group_cap_percent IS NOT NULL
    OR p_weekly_ratchet_percent IS NOT NULL
    OR p_add_focus_hours IS NOT NULL THEN
    IF v_group_id IS NULL THEN
      RAISE EXCEPTION 'Group settings require an active group.' USING ERRCODE = 'P0001';
    END IF;

    IF p_group_cap_percent IS NOT NULL THEN
      IF p_group_cap_percent < 50 OR p_group_cap_percent > 80 THEN
        RAISE EXCEPTION 'Group cap percent must be between 50 and 80.'
          USING ERRCODE = '22023';
      END IF;
      IF p_group_cap_percent > v_group.group_cap_percent THEN
        RAISE EXCEPTION 'Increasing group cap percent requires a Tier 3 vote.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;

    IF p_weekly_ratchet_percent IS NOT NULL THEN
      IF p_weekly_ratchet_percent < 0 OR p_weekly_ratchet_percent > 25 THEN
        RAISE EXCEPTION 'Weekly ratchet percent must be between 0 and 25.'
          USING ERRCODE = '22023';
      END IF;
      IF p_weekly_ratchet_percent < v_group.weekly_ratchet_percent THEN
        RAISE EXCEPTION 'Lowering weekly shrink ratchet requires a Tier 3 vote.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;

    IF p_add_focus_hours IS NOT NULL AND jsonb_typeof(p_add_focus_hours) <> 'array' THEN
      RAISE EXCEPTION 'Focus hours to add must be a JSON array.'
        USING ERRCODE = '22023';
    END IF;

    UPDATE public.groups
    SET
      group_cap_percent = COALESCE(p_group_cap_percent, group_cap_percent),
      weekly_ratchet_percent = COALESCE(p_weekly_ratchet_percent, weekly_ratchet_percent),
      group_focus_hours = CASE
        WHEN p_add_focus_hours IS NOT NULL THEN group_focus_hours || p_add_focus_hours
        ELSE group_focus_hours
      END,
      updated_at = now()
    WHERE id = v_group_id;
  END IF;

  IF v_group_id IS NOT NULL THEN
    v_new_cap := public._recompute_group_weekly_cap(v_group_id);
    UPDATE public.groups
    SET
      group_weekly_cap_seconds = v_new_cap,
      group_remaining_seconds = LEAST(group_remaining_seconds, v_new_cap),
      updated_at = now()
    WHERE id = v_group_id
    RETURNING * INTO v_group;
  END IF;

  RETURN jsonb_build_object(
    'user', to_jsonb(v_user),
    'group', CASE WHEN v_group_id IS NOT NULL THEN to_jsonb(v_group) ELSE NULL END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.solo_schedule_daily_cap_raise(
  p_new_daily_limit_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_user public.users%ROWTYPE;
  v_next_monday date;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  PERFORM public.ensure_rollovers(v_user_id, NULL);

  IF EXISTS (SELECT 1 FROM public.group_members WHERE user_id = v_user_id) THEN
    RAISE EXCEPTION 'Group members must request a raise_personal_cap vote.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found.' USING ERRCODE = 'P0002';
  END IF;

  IF p_new_daily_limit_seconds < 1800 OR p_new_daily_limit_seconds > 14400 THEN
    RAISE EXCEPTION 'Daily limit must be between 1800 and 14400 seconds.'
      USING ERRCODE = '22023';
  END IF;

  IF p_new_daily_limit_seconds <= v_user.daily_limit_seconds THEN
    RAISE EXCEPTION 'Use apply_tier1_tightening to lower your daily limit immediately.'
      USING ERRCODE = 'P0001';
  END IF;

  v_next_monday := date_trunc('week', now() AT TIME ZONE public._safe_timezone(v_user.timezone))::date + 7;

  UPDATE public.users
  SET
    pending_daily_limit_seconds = p_new_daily_limit_seconds,
    pending_daily_limit_effective_week = v_next_monday,
    updated_at = now()
  WHERE id = v_user_id;

  RETURN jsonb_build_object(
    'pending_daily_limit_seconds', p_new_daily_limit_seconds,
    'effective_date', v_next_monday
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. 3-Tier Voting RPCs: create_vote_request, cast_vote
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_vote_request(
  p_action_type text,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_group_id uuid;
  v_user public.users%ROWTYPE;
  v_group public.groups%ROWTYPE;
  v_member_count integer;
  v_tier integer;
  v_required integer;
  v_expires_at timestamptz := NULL;
  v_focus_end timestamptz;
  v_clean_payload jsonb := COALESCE(p_payload, '{}'::jsonb);
  v_planned integer;
  v_excuse_type text;
  v_excuse_text text;
  v_new_limit integer;
  v_req public.vote_requests%ROWTYPE;
  v_evaluated jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF p_action_type NOT IN (
    'focus_unlock', 'app_swap', 'raise_personal_cap', 'group_loosen', 'leave_group'
  ) THEN
    RAISE EXCEPTION 'Invalid vote action_type.' USING ERRCODE = '22023';
  END IF;

  SELECT group_id INTO v_group_id FROM public.group_members WHERE user_id = v_user_id;
  IF v_group_id IS NULL THEN
    RAISE EXCEPTION 'You must be in a group to create a vote request.'
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM public.ensure_rollovers(v_user_id, v_group_id);

  SELECT * INTO v_group FROM public.groups WHERE id = v_group_id FOR UPDATE;
  SELECT * INTO v_user FROM public.users WHERE id = v_user_id FOR UPDATE;

  SELECT COUNT(*)::integer INTO v_member_count
  FROM public.group_members
  WHERE group_id = v_group_id;

  IF p_action_type = 'focus_unlock' THEN
    v_tier := 2;
    v_required := 1;
    v_planned := (v_clean_payload->>'planned_seconds')::integer;
    v_excuse_type := COALESCE(v_clean_payload->>'excuse_type', 'focus_custom');
    v_excuse_text := NULLIF(btrim(COALESCE(v_clean_payload->>'excuse_text', '')), '');

    IF v_planned IS NULL OR v_planned < 60 OR v_planned > 1200 THEN
      RAISE EXCEPTION 'planned_seconds must be between 60 and 1200.' USING ERRCODE = '22023';
    END IF;

    IF v_excuse_type NOT IN (
      'quick_dm', 'work_school', 'looking_up', 'catch_up', 'just_bored', 'focus_custom'
    ) THEN
      RAISE EXCEPTION 'Invalid excuse_type.' USING ERRCODE = '22023';
    END IF;

    IF v_excuse_text IS NOT NULL AND char_length(v_excuse_text) > 120 THEN
      RAISE EXCEPTION 'Excuse text must be 120 characters or fewer.' USING ERRCODE = '22023';
    END IF;

    IF EXISTS (SELECT 1 FROM public.passes WHERE user_id = v_user_id AND status = 'active') THEN
      RAISE EXCEPTION 'An active pass is already running.' USING ERRCODE = 'P0001';
    END IF;

    IF LEAST(v_user.personal_remaining_seconds, v_group.group_remaining_seconds) < v_planned THEN
      RAISE EXCEPTION 'Insufficient sand remaining for requested Focus-Hour unlock.'
        USING ERRCODE = 'P0001';
    END IF;

    v_focus_end := public._get_active_focus_window_end(v_group.group_focus_hours, v_group.timezone, now());
    v_expires_at := LEAST(
      now() + interval '30 minutes',
      COALESCE(v_focus_end, now() + interval '30 minutes')
    );

    v_clean_payload := jsonb_build_object(
      'planned_seconds', v_planned,
      'excuse_type', v_excuse_type,
      'excuse_text', v_excuse_text,
      'excuse_label', public._format_excuse_label(v_excuse_type, v_excuse_text)
    );

  ELSIF p_action_type = 'app_swap' THEN
    v_tier := 2;
    v_required := 1;
    -- Privacy guarantee: never persist or expose blocked app/domain names in vote cards or chat
    v_clean_payload := jsonb_build_object(
      'summary', format('%s wants to change their blocked apps', v_user.display_name)
    );

  ELSIF p_action_type = 'raise_personal_cap' THEN
    v_tier := 2;
    v_required := 1;
    v_new_limit := (v_clean_payload->>'new_daily_limit_seconds')::integer;
    IF v_new_limit IS NULL OR v_new_limit < 1800 OR v_new_limit > 14400 THEN
      RAISE EXCEPTION 'new_daily_limit_seconds must be between 1800 and 14400.'
        USING ERRCODE = '22023';
    END IF;
    v_clean_payload := jsonb_build_object(
      'current_daily_limit_seconds', v_user.daily_limit_seconds,
      'new_daily_limit_seconds', v_new_limit
    );

  ELSIF p_action_type = 'group_loosen' THEN
    v_tier := 3;
    v_required := (GREATEST(1, v_member_count) / 2) + 1;

    IF v_clean_payload ? 'group_cap_percent' THEN
      IF (v_clean_payload->>'group_cap_percent')::integer NOT BETWEEN 50 AND 80 THEN
        RAISE EXCEPTION 'group_cap_percent must be between 50 and 80.' USING ERRCODE = '22023';
      END IF;
    END IF;

    IF v_clean_payload ? 'weekly_ratchet_percent' THEN
      IF (v_clean_payload->>'weekly_ratchet_percent')::integer NOT BETWEEN 0 AND 25 THEN
        RAISE EXCEPTION 'weekly_ratchet_percent must be between 0 and 25.' USING ERRCODE = '22023';
      END IF;
    END IF;

    IF v_clean_payload ? 'group_focus_hours' THEN
      IF jsonb_typeof(v_clean_payload->'group_focus_hours') <> 'array' THEN
        RAISE EXCEPTION 'group_focus_hours must be a JSON array.' USING ERRCODE = '22023';
      END IF;
    END IF;

  ELSIF p_action_type = 'leave_group' THEN
    v_tier := 3;
    v_required := (GREATEST(1, v_member_count) / 2) + 1;
    v_expires_at := now() + interval '7 days';

    IF EXISTS (
      SELECT 1 FROM public.vote_requests
      WHERE group_id = v_group_id
        AND action_type = 'leave_group'
        AND status = 'pending'
    ) THEN
      RAISE EXCEPTION 'A leave group vote is already pending in this group.'
        USING ERRCODE = 'P0001';
    END IF;

    v_clean_payload := jsonb_build_object(
      'requester_name', v_user.display_name
    );
  END IF;

  INSERT INTO public.vote_requests (
    group_id,
    requester_id,
    tier,
    action_type,
    payload,
    status,
    required_approvals,
    expires_at
  )
  VALUES (
    v_group_id,
    v_user_id,
    v_tier,
    p_action_type,
    v_clean_payload,
    'pending',
    v_required,
    v_expires_at
  )
  RETURNING * INTO v_req;

  -- Requester auto-votes 'approve'
  INSERT INTO public.vote_responses (request_id, voter_id, decision)
  VALUES (v_req.id, v_user_id, 'approve');

  INSERT INTO public.chat_events (group_id, user_id, event_type, payload)
  VALUES (
    v_group_id,
    v_user_id,
    'vote_card',
    jsonb_build_object(
      'request_id', v_req.id,
      'action_type', p_action_type,
      'tier', v_tier,
      'requester_id', v_user_id,
      'requester_name', v_user.display_name,
      'required_approvals', v_required,
      'status', 'pending',
      'expires_at', v_expires_at,
      'request_payload', v_clean_payload
    )
  );

  -- Immediate resolution check (e.g. single-member group N = 1)
  IF v_member_count <= 1 THEN
    v_evaluated := public._evaluate_vote_request(v_req.id);
    RETURN v_evaluated;
  END IF;

  RETURN to_jsonb(v_req);
END;
$$;

CREATE OR REPLACE FUNCTION public.cast_vote(
  p_request_id uuid,
  p_decision text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_req public.vote_requests%ROWTYPE;
  v_group public.groups%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'Decision must be approve or reject.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_req FROM public.vote_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vote request not found.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.group_members
    WHERE group_id = v_req.group_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'You are not a member of this group.' USING ERRCODE = '42501';
  END IF;

  IF v_req.status <> 'pending' THEN
    RETURN to_jsonb(v_req);
  END IF;

  IF v_user_id = v_req.requester_id THEN
    RAISE EXCEPTION 'Requester vote is already recorded automatically.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_group FROM public.groups WHERE id = v_req.group_id FOR UPDATE;

  -- Check Focus-Hour request expiry window (30m or focus window end)
  IF v_req.action_type = 'focus_unlock' AND (
    (v_req.expires_at IS NOT NULL AND now() >= v_req.expires_at)
    OR public._get_active_focus_window_end(v_group.group_focus_hours, v_group.timezone, now()) IS NULL
  ) THEN
    UPDATE public.vote_requests
    SET status = 'rejected', resolved_at = now()
    WHERE id = v_req.id
    RETURNING * INTO v_req;

    UPDATE public.chat_events
    SET payload = payload || jsonb_build_object('status', 'rejected')
    WHERE group_id = v_req.group_id
      AND event_type = 'vote_card'
      AND payload->>'request_id' = v_req.id::text;

    RETURN to_jsonb(v_req);
  END IF;

  INSERT INTO public.vote_responses (request_id, voter_id, decision)
  VALUES (p_request_id, v_user_id, p_decision)
  ON CONFLICT (request_id, voter_id) DO NOTHING;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'You have already voted on this request.' USING ERRCODE = 'P0001';
  END IF;

  RETURN public._evaluate_vote_request(p_request_id);
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. Objective Uninstall Handler (Service-Role Only)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_uninstall(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group_id uuid;
BEGIN
  SELECT group_id
  INTO v_group_id
  FROM public.group_members
  WHERE user_id = p_user_id;

  IF v_group_id IS NULL THEN
    RETURN jsonb_build_object('removed', false, 'group_id', NULL);
  END IF;

  -- Removes group_members row, rotates invite_code, posts system_notice, recalculates open votes.
  -- Preserves users, user_private_settings, user_notes, passes, and session_orbs.
  PERFORM public._remove_member_from_group(p_user_id, v_group_id, 'uninstalled');

  RETURN jsonb_build_object('removed', true, 'group_id', v_group_id);
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. Custom Block-Screen Notes RPCs: add_user_note, delete_user_note
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_user_note(
  p_recipient_id uuid,
  p_body text,
  p_is_anonymous boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sender_id uuid := auth.uid();
  v_clean_body text := btrim(COALESCE(p_body, ''));
  v_sender_group uuid;
  v_recipient_group uuid;
  v_is_anon boolean := COALESCE(p_is_anonymous, false);
  v_note public.user_notes%ROWTYPE;
BEGIN
  IF v_sender_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_clean_body) < 1 OR char_length(v_clean_body) > 120 THEN
    RAISE EXCEPTION 'Note must be between 1 and 120 characters.'
      USING ERRCODE = '22023';
  END IF;

  IF p_recipient_id = v_sender_id THEN
    v_is_anon := false;
  ELSE
    SELECT group_id INTO v_sender_group FROM public.group_members WHERE user_id = v_sender_id;
    SELECT group_id INTO v_recipient_group FROM public.group_members WHERE user_id = p_recipient_id;

    IF v_sender_group IS NULL OR v_sender_group IS DISTINCT FROM v_recipient_group THEN
      RAISE EXCEPTION 'You can only send notes to yourself or members of your group.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Trigger trg_enforce_user_note_limit atomically locks recipient and rejects > 9 notes
  -- with: "[Name]'s note pool is full (9/9). They'll need to delete a note first."
  INSERT INTO public.user_notes (recipient_id, sender_id, is_anonymous, body)
  VALUES (p_recipient_id, v_sender_id, v_is_anon, v_clean_body)
  RETURNING * INTO v_note;

  RETURN to_jsonb(v_note);
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_user_note(p_note_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_deleted_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.user_notes
  WHERE id = p_note_id
    AND recipient_id = v_user_id
  RETURNING id INTO v_deleted_id;

  IF v_deleted_id IS NULL THEN
    RAISE EXCEPTION 'Note not found or not authorized.' USING ERRCODE = 'P0002';
  END IF;

  RETURN true;
END;
$$;

-- ----------------------------------------------------------------------------
-- 11. Cron Maintenance Procedures (1-min & Daily)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.run_minute_maintenance()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_finalized_passes integer;
  v_expired_focus integer := 0;
  v_req record;
BEGIN
  v_finalized_passes := public.finalize_expired_passes();

  -- Expire Focus-Hour unlock requests (> 30m or Focus Hours ended)
  FOR v_req IN
    SELECT r.id, r.group_id
    FROM public.vote_requests r
    JOIN public.groups g ON g.id = r.group_id
    WHERE r.action_type = 'focus_unlock'
      AND r.status = 'pending'
      AND (
        (r.expires_at IS NOT NULL AND r.expires_at <= now())
        OR r.created_at <= now() - interval '30 minutes'
        OR public._get_active_focus_window_end(g.group_focus_hours, g.timezone, now()) IS NULL
      )
    FOR UPDATE OF r SKIP LOCKED
  LOOP
    UPDATE public.vote_requests
    SET status = 'rejected', resolved_at = now()
    WHERE id = v_req.id;

    UPDATE public.chat_events
    SET payload = payload || jsonb_build_object('status', 'rejected')
    WHERE group_id = v_req.group_id
      AND event_type = 'vote_card'
      AND payload->>'request_id' = v_req.id::text;

    v_expired_focus := v_expired_focus + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'finalized_passes', v_finalized_passes,
    'expired_focus_requests', v_expired_focus
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.run_daily_maintenance()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auto_left integer := 0;
  v_disbanded integer := 0;
  v_leave_rec record;
  v_solo_group record;
BEGIN
  -- 1. Dead-group fallback: leave_group requests with zero non-requester responses for 7 days
  FOR v_leave_rec IN
    SELECT r.id, r.group_id, r.requester_id
    FROM public.vote_requests r
    WHERE r.action_type = 'leave_group'
      AND r.status = 'pending'
      AND r.created_at <= now() - interval '7 days'
      AND NOT EXISTS (
        SELECT 1
        FROM public.vote_responses vr
        WHERE vr.request_id = r.id
          AND vr.voter_id <> r.requester_id
      )
    FOR UPDATE OF r SKIP LOCKED
  LOOP
    UPDATE public.vote_requests
    SET status = 'auto_completed', resolved_at = now()
    WHERE id = v_leave_rec.id;

    UPDATE public.chat_events
    SET payload = payload || jsonb_build_object('status', 'auto_completed')
    WHERE group_id = v_leave_rec.group_id
      AND event_type = 'vote_card'
      AND payload->>'request_id' = v_leave_rec.id::text;

    PERFORM public._remove_member_from_group(v_leave_rec.requester_id, v_leave_rec.group_id, 'auto_left');
    v_auto_left := v_auto_left + 1;
  END LOOP;

  -- 2. 1-member auto-disband after 7 consecutive days
  FOR v_solo_group IN
    SELECT g.id
    FROM public.groups g
    WHERE g.solo_since IS NOT NULL
      AND g.solo_since <= now() - interval '7 days'
      AND (SELECT COUNT(*) FROM public.group_members gm WHERE gm.group_id = g.id) <= 1
    FOR UPDATE OF g SKIP LOCKED
  LOOP
    INSERT INTO public.chat_events (group_id, user_id, event_type, payload)
    VALUES (
      v_solo_group.id,
      NULL,
      'system_notice',
      jsonb_build_object(
        'text', 'Group disbanded after 7 days with 1 member.',
        'kind', 'group_disbanded'
      )
    );

    DELETE FROM public.groups WHERE id = v_solo_group.id;
    v_disbanded := v_disbanded + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'auto_completed_leaves', v_auto_left,
    'disbanded_groups', v_disbanded
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.invoke_check_device_health()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_url text;
  v_service_key text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    RETURN;
  END IF;

  -- Configure via Postgres settings or Supabase Vault:
  --   ALTER DATABASE postgres SET app.settings.supabase_url = 'https://<ref>.supabase.co';
  --   ALTER DATABASE postgres SET app.settings.service_role_key = '<service-role-key>';
  v_url := NULLIF(current_setting('app.settings.supabase_url', true), '');
  v_service_key := NULLIF(current_setting('app.settings.service_role_key', true), '');

  IF v_url IS NULL OR v_service_key IS NULL THEN
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/check-device-health',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_service_key
    ),
    body := jsonb_build_object('source', 'pg_cron', 'triggered_at', now())
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- Privilege Hardening for Functions
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public._safe_timezone(text) FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public._normalize_text_array(text[], boolean) FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public._generate_invite_code() FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public._format_excuse_label(text, text) FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public._get_active_focus_window_end(jsonb, text, timestamptz) FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public._recompute_group_weekly_cap(uuid) FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public._rollover_group(uuid) FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public._ensure_rollovers_internal(uuid, uuid) FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public._internal_start_pass(uuid, integer, text, text, boolean) FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public._evaluate_vote_request(uuid) FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public._remove_member_from_group(uuid, uuid, text) FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public.run_minute_maintenance() FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public.run_daily_maintenance() FROM PUBLIC, authenticated, anon;
REVOKE ALL ON FUNCTION public.invoke_check_device_health() FROM PUBLIC, authenticated, anon;

REVOKE ALL ON FUNCTION public.handle_uninstall(uuid) FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.handle_uninstall(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.ensure_rollovers(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_rollovers(uuid, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.complete_onboarding(text, text, text, text, integer, text, text[], text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, integer, text, text[], text[]) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.create_group(integer, integer, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_group(integer, integer, jsonb, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.join_group(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_group(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.rotate_invite_code(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rotate_invite_code(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.start_pass(integer, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_pass(integer, text, text, boolean) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.stop_pass_early(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.stop_pass_early(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.finalize_expired_passes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalize_expired_passes() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.use_safety_floor() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.use_safety_floor() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.stop_safety_floor_early() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.stop_safety_floor_early() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.add_blocked_items(text[], text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_blocked_items(text[], text[]) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.update_solo_blocked_items(text[], text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_solo_blocked_items(text[], text[]) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.consume_app_swap(text[], text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_app_swap(text[], text[]) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.apply_tier1_tightening(integer, integer, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_tier1_tightening(integer, integer, integer, jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.solo_schedule_daily_cap_raise(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.solo_schedule_daily_cap_raise(integer) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.create_vote_request(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_vote_request(text, jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.cast_vote(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cast_vote(uuid, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.add_user_note(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_user_note(uuid, text, boolean) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.delete_user_note(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_user_note(uuid) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- pg_cron Scheduled Jobs (Guarded Safely)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_job_id bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    FOR v_job_id IN
      SELECT jobid FROM cron.job
      WHERE jobname IN (
        'grain-minute-maintenance',
        'grain-daily-maintenance',
        'grain-daily-device-health'
      )
    LOOP
      PERFORM cron.unschedule(v_job_id);
    END LOOP;

    PERFORM cron.schedule(
      'grain-minute-maintenance',
      '* * * * *',
      'SELECT public.run_minute_maintenance();'
    );

    PERFORM cron.schedule(
      'grain-daily-maintenance',
      '5 3 * * *',
      'SELECT public.run_daily_maintenance();'
    );

    PERFORM cron.schedule(
      'grain-daily-device-health',
      '15 3 * * *',
      'SELECT public.invoke_check_device_health();'
    );
  END IF;
END $$;
