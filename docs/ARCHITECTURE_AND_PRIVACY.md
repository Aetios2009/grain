# Technical Architecture, Sync & Privacy Specification

This file is the single source of truth for **Grain's $0 backend stack, monorepo & client tech stack, Google Sign-In cloud sync, Supabase Postgres schema & RLS matrix, minimal OS permissions audit, objective uninstall detection, and mobile/browser enforcement platforms**.

---

## 1. $0 Hosted Stack, Monorepo & Account Sync

- **Backend Platform:** **Supabase Free Tier** (`$0/month` — 50,000 MAU, 500 MB Postgres, Realtime subscriptions, Auth, Edge Functions; zero self-hosting and trivial for open-source contributors to clone).
- **Monorepo & Build Tooling:** **`pnpm` workspaces + Turborepo**
  - `packages/shared`: Pure TypeScript budget math, Monday `0%–25%` shrink ratchet, unlock pass state machine, `⌊N/2⌋ + 1` voting logic, and Zod schemas.
  - `apps/mobile`: **React Native (Expo Dev Client / Bare)** with thin native Swift (`FamilyControls`) and Kotlin (`UsageStats` + `SYSTEM_ALERT_WINDOW`) modules, sharing `packages/shared` directly.
  - `apps/extension`: **WXT + React** targeting **Chromium MV3** and **Safari Web Extension**, sharing `packages/shared` directly.
- **Authentication:** **Google Sign-In** (Supabase OAuth) shared across iOS, Android, Chromium, and Safari.
  - Chromium MV3 uses `chrome.identity.launchWebAuthFlow` + Supabase PKCE.
  - Safari Web Extension authenticates via web/native bridge PKCE.
- **Simplicity-First Cloud Sync (No Offline Sync):**
  - **Everything personal—settings, blocked apps/domains list, tone mode, Focus Hours, and the up-to-9 saved custom notes—saves directly to the user's Google-authenticated Supabase account** (protected by strict Postgres Row-Level Security: `auth.uid() = user_id`).
  - **Result:** Signing into Google on the mobile app and the desktop browser extension immediately syncs your blocked domains, notes, and live dual-clock balances without local-only dead ends.
  - **Latency & Offline Stance:** Grain prioritizes **stability and zero edge-case bugs** over sub-second local sync (a ~10–20s cloud sync delay is acceptable). Offline queuing/reconciliation is **explicitly out of scope for MVP**: unlocking requires an active internet connection, and offline devices remain default-locked.
- **Timezones:**
  - `users.timezone` (IANA string, e.g., `America/Los_Angeles`) governs each user's **Personal Daily `00:00` reset**.
  - `groups.timezone` (automatically captured from the group creator's IANA timezone at creation) governs the **Group Weekly Monday `00:00` reset & shrink ratchet**.
- **Push Routing (Mobile-Only):**
  - Direct **FCM HTTP v1** (Android) and **APNs HTTP/2** (iOS) from a Supabase Edge Function.
  - **No desktop/browser extension notifications:** Extensions never request notification permissions; desktop users check Tab 3 (Group Chat) directly.

---

## 2. Privacy, Minimal Permissions & Telemetry Boundary

Grain enforces strict **minimum-necessary data collection** and **zero unnecessary OS permissions or telemetry**:

### A. Data Visibility Matrix

| Data Category | Visibility / Access | Notes |
|---|---|---|
| **Blocked app bundle IDs & website domains** | **Private to User Only** (Postgres RLS: `auth.uid() = user_id`) | Never readable by group members; app-swap requests never expose app names |
| **Personal & group-received notes (up to 9)** | **Private to Recipient** (Postgres RLS: `auth.uid() = recipient_id`) | Sender chooses `Name` or `Anonymous` attribution; recipient can delete anytime |
| **Timers & active pass timestamps** | **User + Group Clock Sync** | Stores `started_at`, `planned_seconds`, `ended_at` (no app/URL attached) |
| **Session orbs (`user_id, color, duration_seconds`)** | **Group Visible** | Lets any group member tap an orb to see session length without knowing *which* app/site |
| **Group chat, excuses, requests, votes, streaks, stats** | **Group Visible** | Powers Tab 2, Tab 3, and Tab 4 |
| **Browsing history / app switch telemetry / analytics SDKs** | **Never Collected** | Zero background URL/app surveillance, zero third-party analytics/crash trackers |

### B. Required OS & Extension Permissions (Minimal Audit)

| Platform | Required Permissions | Why Needed | Explicitly Excluded |
|---|---|---|---|
| **iOS** | 1. `FamilyControls` (Screen Time)<br>2. Push Notifications (`APNs`, incl. silent push) | 1. Shield apps & run `DeviceActivity` unlock timers<br>2. Group request/vote alerts + objective uninstall check | Location, Contacts, Camera, Mic, Photos, Background Location, IDFA/Tracking |
| **Android** | 1. `PACKAGE_USAGE_STATS` (Usage Access)<br>2. `SYSTEM_ALERT_WINDOW` (Draw over other apps)<br>3. `POST_NOTIFICATIONS` (Android 13+) | 1–2. Detect when a blocked app opens (~500ms foreground poll while screen on) & render Block Screen overlay<br>3. Group request/vote alerts + silent FCM uninstall check | `AccessibilityService`, Location, Contacts, Camera, Mic, Storage, Call/SMS Logs |
| **Chromium MV3 / Safari** | 1. `declarativeNetRequest` / `declarativeNetRequestWithHostAccess`<br>2. `storage`<br>3. `alarms`<br>4. `identity` (Chromium OAuth) | 1. Hard-block domains at network layer & redirect to `block.html`<br>2. Cache Google auth session & local `declarativeNetRequest` blocklist/expiry (Supabase remains source of truth)<br>3. Re-lock timer expiry<br>4. Google Sign-In | `notifications`, `history`, `tabs` (full URL reading), `<all_urls>` content-script injection |

---

## 3. Supabase Postgres Schema & RLS Matrix

All tables live in `public` schema with **Row-Level Security (RLS) enabled on every table**.

### Tables

1. **`users`**
   - `id` (`uuid`, PK, references `auth.users.id`)
   - `display_name` (`text`, chosen during onboarding—not auto-imported from Google), `orb_color` (`text`, chosen during onboarding), `avatar_url` (`text`, nullable — imported from Google profile photo by default, changeable in Personal Settings; falls back to letter + `orb_color` monogram), `timezone` (`text`, IANA)
   - `daily_limit_seconds` (`int`, `1800..14400`), `starting_daily_limit_seconds` (`int`, for 50% ratchet floor)
   - `personal_remaining_seconds` (`int`), `personal_reset_date` (`date`, user-local)
   - `floor_used_date` (`date`, nullable — tracks 1x/day 5-min safety floor)
   - `tone_mode` (`text`: `'roast' | 'supportive'`)
   - `personal_streak` (`int`, default `0`)
   - `created_at` (`timestamptz`)
   - *RLS:* `SELECT` by self or members of the same `group_id`; `UPDATE` by self only (budget/cap mutations via atomic RPCs).

2. **`user_private_settings`**
   - `user_id` (`uuid`, PK, references `users.id`)
   - `blocked_domains` (`text[]`, default `'{}'`)
   - `blocked_ios_tokens` (`text`, serialized `FamilyActivitySelection` token)
   - `blocked_android_packages` (`text[]`, default `'{}'`)
   - `updated_at` (`timestamptz`)
   - *RLS:* **Strict self-only** (`auth.uid() = user_id` for `SELECT`, `INSERT`, `UPDATE`, `DELETE`). Group members can **never** read this table.

3. **`user_notes`** (Up to `9` saved custom notes per recipient)
   - `id` (`uuid`, PK)
   - `recipient_id` (`uuid`, references `users.id`)
   - `sender_id` (`uuid`, references `users.id`, nullable if deleted)
   - `is_anonymous` (`boolean`, default `false`)
   - `body` (`text`, text + emojis only)
   - `created_at` (`timestamptz`)
   - *RLS:* `SELECT` & `DELETE` by `recipient_id = auth.uid()` only; `INSERT` allowed by self or same-group member (enforced `<= 9` notes per recipient via trigger/RPC).

4. **`groups`**
   - `id` (`uuid`, PK)
   - `invite_code` (`text`, unique)
   - `timezone` (`text`, IANA — set from creator's timezone on creation)
   - `group_cap_percent` (`int`, `50..80`)
   - `weekly_ratchet_percent` (`int`, `0..25`)
   - `group_focus_hours` (`jsonb`)
   - `group_weekly_cap_seconds` (`int`)
   - `group_remaining_seconds` (`int`)
   - `week_start_date` (`date`, Monday in `groups.timezone`)
   - `group_streak` (`int`, default `0`)
   - `created_at` (`timestamptz`)
   - *RLS:* `SELECT` by current `group_members` only; mutations via atomic RPCs.

5. **`group_members`**
   - `user_id` (`uuid`, PK, references `users.id` — **enforces 1-group-max per user**)
   - `group_id` (`uuid`, references `groups.id` on delete cascade)
   - `orb_color` (`text`, hex color assigned on join)
   - `joined_at` (`timestamptz`)
   - *RLS:* `SELECT` by members of the same `group_id`; `INSERT`/`DELETE` via RPCs / Edge Functions.

6. **`passes`** (Active & completed unlock passes; **no app/URL stored**; **max 1 active pass per `user_id` across all devices** enforced via partial unique index `WHERE status = 'active'`)
   - `id` (`uuid`, PK)
   - `user_id` (`uuid`, references `users.id`)
   - `group_id` (`uuid`, references `groups.id`, nullable if solo)
   - `excuse_type` (`text`: preset enum or `'focus_custom'`)
   - `excuse_text` (`text`, nullable — only for Focus-Hour custom requests)
   - `planned_seconds` (`int`, `60..1200`)
   - `actual_seconds` (`int`, nullable until stopped/expired)
   - `status` (`text`: `'active' | 'completed' | 'stopped_early'`)
   - `started_at` (`timestamptz`), `expires_at` (`timestamptz`), `ended_at` (`timestamptz`, nullable)
   - *RLS:* `SELECT` by self or same `group_id`; mutations via atomic RPCs.

7. **`session_orbs`** (Group-visible bottom-bulb orbs; **no app/URL stored**)
   - `id` (`uuid`, PK)
   - `pass_id` (`uuid`, references `passes.id`)
   - `user_id` (`uuid`, references `users.id`)
   - `group_id` (`uuid`, references `groups.id`, nullable if solo)
   - `orb_color` (`text`), `duration_seconds` (`int`)
   - `created_at` (`timestamptz`)
   - *RLS:* `SELECT` by self or same `group_id`; `INSERT`/`UPDATE` via RPCs only.

8. **`chat_events`** (Tab 3 Group Chat messages, silent unlock logs, system notices & request cards)
   - `id` (`uuid`, PK)
   - `group_id` (`uuid`, references `groups.id`)
   - `user_id` (`uuid`, references `users.id`, nullable for system notices)
   - `event_type` (`text`: `'message' | 'unlock_log' | 'vote_card' | 'system_notice'`)
   - `payload` (`jsonb`)
   - `created_at` (`timestamptz`)
   - *RLS:* `SELECT` & `INSERT` (`event_type = 'message'`) by same `group_id` members; `unlock_log` / `vote_card` / `system_notice` inserted by RPCs/Edge Functions.

9. **`vote_requests` & `vote_responses`** (3-tier admin-free voting)
   - `vote_requests`: `id`, `group_id`, `requester_id`, `tier` (`1 | 2 | 3`), `action_type` (`'focus_unlock' | 'app_swap' | 'raise_personal_cap' | 'group_loosen' | 'leave_group'`), `payload` (`jsonb`), `status` (`'pending' | 'approved' | 'rejected' | 'auto_completed'`), `required_approvals` (`int`), `expires_at` (`timestamptz`, +7 days for `leave_group`), `created_at`.
   - `vote_responses`: `request_id`, `voter_id`, `decision` (`'approve' | 'reject'`), `created_at` (`PK (request_id, voter_id)`).
   - *RLS:* `SELECT` by same `group_id`; voting via atomic RPC so `⌊N/2⌋ + 1` resolution is race-free.

10. **`device_tokens`** (Mobile-only push tokens for `APNs` / `FCM`)
    - `id` (`uuid`, PK)
    - `user_id` (`uuid`, references `users.id`)
    - `platform` (`text`: `'ios' | 'android'`)
    - `token` (`text`, unique)
    - `updated_at` (`timestamptz`)
    - *RLS:* Strict self-only (`auth.uid() = user_id`); read by Service Role inside Edge Functions only.

### Realtime Subscriptions
- Subscribe per `group_id` to `chat_events`, `vote_requests`, `groups`, `session_orbs`, and `group_members`.
- Subscribe per `user_id` to `users` and `user_private_settings` for cross-device sync (mobile ↔ desktop extension).

---

## 4. Server-Side Atomic RPCs & Scheduled Edge Functions

1. **Pass Lifecycle RPCs (`start_pass`, `stop_pass_early`, `finalize_expired_passes`):**
   - Executed inside a single Postgres transaction with `SELECT ... FOR UPDATE` row locks on `users` and `groups`.
   - `start_pass` enforces **at most 1 active pass per user across all devices**, deducts `planned_seconds` from both clocks, inserts `passes` (`status = 'active'`), and logs a silent `unlock_log` in `chat_events`.
2. **Lazy Rollover Helper (`ensure_rollovers(user_id, group_id)`):**
   - Called automatically at the start of read/write RPCs to apply any overdue `users.timezone` daily reset (`00:00`) or `groups.timezone` Monday `00:00` weekly reset + `0%–25%` shrink ratchet atomically.
3. **3-Tier Voting RPC (`cast_vote(request_id, decision)`) & 7-Day Sweep:**
   - Immediately applies Tier 2 (`1` approval) or Tier 3 (`⌊N/2⌋ + 1` approvals) actions on threshold; a daily `pg_cron` job auto-completes `leave_group` requests with zero responses after 7 days.
4. **Daily Device Health Edge Function (`check-device-health` via `pg_cron`):**
   - Sends silent `APNs` (`content-available: 1`) and `FCM` (data-only) pushes to `device_tokens`. On objective `Unregistered`/`BadDeviceToken`/`UNREGISTERED` (with no other valid mobile token), calls `handle_uninstall(user_id)` to remove the user from `group_members`, rotate `groups.invite_code`, post `system_notice`, and notify the group.

---

## 5. Objective Uninstall & Tamper Detection

Because iOS and Android do not emit a direct webhook when a user deletes an app, Grain avoids arbitrary inactivity timers *(explicitly **no** 48-hour inactivity kick)* and instead relies on **objective platform signals** with minimal privacy footprint:

1. **Silent Push-Token Health Check (`APNs` / `FCM`):**
   - A scheduled daily silent/invisible push check verifies registered device tokens without querying user activity.
   - When `APNs` returns `Unregistered` / `BadDeviceToken` or `FCM` returns `UNREGISTERED`, the platform has objectively confirmed the app was uninstalled or notifications/app registration were revoked.
2. **OS Enforcement Permission Checks:**
   - The mobile app and extension verify native blocking authorization (`FamilyControls` on iOS, `UsageStats`/`Accessibility` on Android, extension permissions in browser) on foreground/heartbeat events.
3. **Automated Accountability Response (Data Preserved):**
   - Upon an objective uninstall signal, a Supabase Edge Function automatically:
     1. Removes the member from `group_members` (**all Google-synced personal data—settings, blocked lists, custom notes, and personal history—remains safely preserved in the user's Supabase account**).
     2. Rotates `groups.invite_code`.
     3. Posts a `system_notice` in Group Chat and sends a mobile push notification to all remaining members.

*(Engineering note for implementation: handle `APNs` token rotation cleanly so normal token refreshes update the stored token rather than triggering false positives.)*

---

## 6. Client Platform Specs

### A. Mobile App (`apps/mobile`)
- **Active MVP Target:** **Android** (`UsageStats` `PACKAGE_USAGE_STATS` + `SYSTEM_ALERT_WINDOW` system block overlay + `FCM` push notifications; no `AccessibilityService` required).
- **Deferred (Architecture-Ready) Target — iOS:** iOS (`FamilyControls`, `ManagedSettings`, `DeviceActivity`, App Groups, `APNs`) is **deferred for MVP** to keep initial distribution `$0` without an Apple Developer Program membership. The React Native codebase, `blocked_ios_tokens` column, and `APNs` hooks in `device_tokens` / `check-device-health` remain intact so iOS can be enabled later without backend rework.
- **Permission Discipline:** Request only the minimum permissions strictly required for shielding and request-approval push notifications.

### B. Browser Extension (`apps/extension`)
- **Targets:** **Chromium (MV3)** and **Safari Web Extension** (built with **WXT + React**; installable as unpacked/developer extensions first for fast group rollout; **no** macOS system menu-bar daemon).
- **Blocking Mechanism:** `declarativeNetRequest` dynamic rules block domains at the network layer before page load and redirect to `block.html` (rendering the standardized Block Screen class).
- **Incognito / Private Mode:** Enforces domain blocking in Incognito/Private windows once the user enables the browser's *"Allow in Incognito"* toggle.
- **UI:** Renders the exact 4-tab phone-sized UI (`~380×640px`) in the extension popup / corner overlay, synced via the user's Google login. **No browser notifications.**
