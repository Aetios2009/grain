# Grain — Supabase Backend

Postgres schema, Row-Level Security (RLS) policies, atomic `SECURITY DEFINER` RPCs, `pg_cron` maintenance jobs, and Deno Edge Functions (`send-push`, `check-device-health`) for Grain's `$0` Supabase Free Tier backend.

## Layout

- `config.toml` — Local Supabase CLI settings (Auth, Realtime, Edge Functions).
- `migrations/0001_initial_schema.sql` — 11 tables, constraints, `user_notes` 9/120 trigger, `auth.users` init trigger, `supabase_realtime` publication.
- `migrations/0002_rls_policies.sql` — RLS on all 11 tables, `current_user_group_id()` helper, column-level `REVOKE UPDATE/INSERT` guards.
- `migrations/0003_rpcs_and_cron.sql` — Atomic RPCs (`ensure_rollovers`, `complete_onboarding`, `create_group`, `join_group`, `rotate_invite_code`, `start_pass`, `stop_pass_early`, `finalize_expired_passes`, `use_safety_floor`, `add_blocked_items`, `update_solo_blocked_items`, `consume_app_swap`, `apply_tier1_tightening`, `solo_schedule_daily_cap_raise`, `create_vote_request`, `cast_vote`, `handle_uninstall`, `add_user_note`, `delete_user_note`) and `pg_cron` jobs.
- `functions/send-push/index.ts` — FCM HTTP v1 (RS256 OAuth2 via Web Crypto) + post-MVP APNs stub.
- `functions/check-device-health/index.ts` — Daily silent push probe detecting `UNREGISTERED` devices and triggering `handle_uninstall`.

## Local Development

```bash
# Start local Supabase stack (requires Docker)
npx supabase start

# Reset and apply all migrations cleanly
npx supabase db reset

# Serve Edge Functions locally
npx supabase functions serve --env-file .env.local
```

## Cloud Deploy (`$0` Free Tier)

1. Link your Supabase project and push migrations:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
2. Set the Firebase Admin service account secret and deploy Edge Functions:
   ```bash
   npx supabase secrets set FCM_SERVICE_ACCOUNT_JSON='{"type":"service_account",...}'
   npx supabase functions deploy send-push
   npx supabase functions deploy check-device-health
   ```
3. Enable `pg_cron` and `pg_net` in the Supabase Dashboard (*Database → Extensions*), then configure the Postgres settings used by `invoke_check_device_health()` in the SQL Editor:
   ```sql
   ALTER DATABASE postgres SET app.settings.supabase_url = 'https://<your-project-ref>.supabase.co';
   ALTER DATABASE postgres SET app.settings.service_role_key = '<your-service-role-key>';
   ```
