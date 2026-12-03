# Grain — End-to-End Implementation Plan

## Goal Description

Build **Grain**, an open-source, privacy-minimal, zero-paywall cross-device screen time & group accountability system connecting an **Android mobile app** (`apps/mobile`), a **Chromium MV3 browser extension** (`apps/extension`), a **shared pure-TypeScript core** (`packages/shared`), and a **$0 Supabase Free Tier backend** (`supabase/`).

> [!IMPORTANT]
> **Canonical Spec Cross-Check Rule:** Every implementation task in this plan **must** cross-check and adhere to the 5 canonical specification documents in `grain/docs/`:
> - [DESIGN_AND_UI.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/DESIGN_AND_UI.md)
> - [MECHANICS_AND_MATH.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/MECHANICS_AND_MATH.md)
> - [SOCIAL_AND_COPY.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/SOCIAL_AND_COPY.md)
> - [ARCHITECTURE_AND_PRIVACY.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/ARCHITECTURE_AND_PRIVACY.md)
> - [ROADMAP.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/ROADMAP.md)
>
> Any micro-detail present in those docs (e.g., typography, stroke widths, `120`-char limits, exact system microcopy, `160ms` tap ripples, `⌊N/2⌋ + 1` voting edge cases) is binding even if summarized concisely below.

### Target Scope & Dev Strategy
- **Backend:** **Supabase Cloud Free Tier (`$0/month`)** from Day 1 so your physical Android phone and Chromium extension authenticate via Google Sign-In and sync in real time out of the box.
- **UI Iteration (`localhost` HMR):** Both clients run against fast local dev servers (`localhost:8081` Expo Metro over `adb reverse` for Android; WXT Vite HMR for Chrome) so UI/design changes appear immediately without rebuilding native binaries or deploying.
- **Active Client Targets:** **Physical Android device** + **Chromium/Chrome MV3 extension**. **Safari Web Extension** and **iOS** remain architecturally supported (`blocked_ios_tokens`, `APNs` hooks, WXT target) and deferred until post-MVP testing.

---

## User Review Required

> [!IMPORTANT]
> ### 1. External `$0` Accounts & Credentials Setup (Answered: Build & Verify Locally First)
> **Confirmed Decision:** Because the `$0` Supabase Cloud project, Google OAuth Client IDs, and Firebase config are not yet provisioned, we **configure, build, and verify Components 0–6 locally first** (including a clean local Demo/Preview auth fallback when `.env` placeholders are unset so UI/UX can be tested immediately in Chrome & Metro), and provide exact step-by-step wiring instructions afterward to connect your live credentials.
>
> No secrets may ever be committed to git. To wire live cloud sync after implementation, you will create these 3 free accounts and provide the non-secret client IDs / `.env` values + Edge Function secrets:
>
> 1. **Supabase Free Tier (`$0`) — [supabase.com/dashboard](https://supabase.com/dashboard)**
>    - Click **New Project** (e.g., `grain-prod` or `grain-dev`), choose nearest region, save the Postgres DB password.
>    - Copy **Project URL** (`https://<ref>.supabase.co`) and **`anon` public key** (from *Project Settings → API*).
>    - Copy **Project Reference ID** and generate a **Supabase Access Token** (for `npx supabase db push` / `npx supabase functions deploy`).
>    - Under *Authentication → Providers → Google*: enable Google OAuth (using the Google Client ID/Secret from Step 2).
>
> 2. **Google Cloud Console (`$0`) — [console.cloud.google.com](https://console.cloud.google.com/)**
>    - Create a project (e.g., `Grain`) → *APIs & Services → OAuth consent screen* → **External** (add your + friends' Gmail addresses as Test Users while in Testing mode).
>    - Under *Credentials → Create Credentials → OAuth client ID*:
>      - **Web application** client: Add Authorized Redirect URI `https://<supabase-ref>.supabase.co/auth/v1/callback` (and `https://<chrome-extension-id>.chromiumapp.org/` once the unpacked extension ID is generated). Save **Web Client ID** + **Web Client Secret** (Client Secret goes into Supabase Auth dashboard; Web Client ID goes into `.env`).
>      - **Android** client: Package name `com.grain.app` + your debug keystore `SHA-1` (printed via `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android`).
>
> 3. **Firebase Spark Plan (`$0`) — [console.firebase.google.com](https://console.firebase.google.com/)** *(Required solely for Android FCM HTTP v1 push notifications)*
>    - Create project → **Add Android App** (`com.grain.app`) → download `google-services.json` (kept local/gitignored at `apps/mobile/android/app/google-services.json`).
>    - Go to *Project Settings → Service accounts → Generate new private key* → save JSON locally; we will push it to Supabase Edge Function secrets (`npx supabase secrets set FCM_SERVICE_ACCOUNT_JSON=...`).

> [!WARNING]
> ### 2. Thread Shell Working Directory (`snitch_copy` vs `grain`) & Local Android SDK Toolchain
> - **Working Directory Note:** Any thread whose shell `cwd` was initialized to `/Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/snitch_copy` (which no longer exists after the project folder was renamed to `/Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain`) should run on the **Grain** T3 project (`workspaceRoot` = `.../grain`), or use `ln -s grain snitch_copy` inside `/Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/`.
> - **Local Android SDK Note (Answered: Open in Android Studio Post-Implementation):** `node`, `pnpm`, and `npx supabase` work locally without global installs; `adb` and the Android SDK (`ANDROID_HOME`) are not currently on `PATH`. We will implement the complete React Native + Skia + Kotlin `grain-shield` codebase (`apps/mobile`) and provide exact step-by-step instructions to open `apps/mobile/android` in **Android Studio**, configure `ANDROID_HOME`/`adb`, and build/install the Dev Client APK onto your phone.

> [!NOTE]
> ### 3. Implementation Architecture Notes
> - **10 Meme Assets (`assets/memes/`):** Stylized 2D cel-shaded Pop-Zine `.webp` illustrations (`40–80 KB` each) are generated and bundled locally (`01_zuck_smile.webp` … `10_cat_stare.webp`) so Block Screens work with zero external image requests and zero third-party copyright issues.
> - **Private `app_swap` Enforcement (`user_private_settings`):** Direct client `UPDATE` on `blocked_domains` / `blocked_android_packages` / `blocked_ios_tokens` is revoked. Tier-1 additions use `add_blocked_items`; Tier-2 `app_swap` approvals increment `unlocked_swap_credits` on `user_private_settings` and are consumed via `consume_app_swap(...)` so app/domain names never appear in `vote_requests` or `chat_events`. Solo users use `update_solo_blocked_items`.

---

## Proposed Changes

Changes are ordered strictly by dependency layer (`docs` alignment → monorepo setup → `packages/shared` → `supabase` → `assets` → `apps/extension` → `apps/mobile`).

---

### Component 0: Canonical Spec Cleanups (`docs/`)

Resolve the two minor doc mismatches before scaffolding code:

#### [MODIFY] [ARCHITECTURE_AND_PRIVACY.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/ARCHITECTURE_AND_PRIVACY.md)
- Remove `users.focus_hours` from the `users` table definition (Line 68) because Focus Hours are strictly **group-only** (`groups.group_focus_hours`), matching [MECHANICS_AND_MATH.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/MECHANICS_AND_MATH.md#L70) and [SOCIAL_AND_COPY.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/SOCIAL_AND_COPY.md#L11).

#### [MODIFY] [SOCIAL_AND_COPY.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/SOCIAL_AND_COPY.md)
- Update Section 5 (*Preset Screen Copy*) so the 3 Roast screens and 3 Supportive screens reference the exact 10 bundled `mediaKey` assets from [DESIGN_AND_UI.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/DESIGN_AND_UI.md#L186-L197) (`01_zuck_smile` pinned to Roast #1; all other preset screens and custom notes draw randomly from the 10 bundled memes).

#### [MODIFY] [ROADMAP.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/ROADMAP.md)
- Add a link to the approved Implementation Plan (`docs/IMPLEMENTATION_PLAN.md`, copied into the repo upon approval) and mark Phase 1 planning complete.

#### [NEW] [IMPLEMENTATION_PLAN.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/IMPLEMENTATION_PLAN.md)
- Copy the approved implementation plan into `docs/IMPLEMENTATION_PLAN.md`.

---

### Component 1: Monorepo Root & Tooling (`/`)

#### [NEW] [package.json](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/package.json)
#### [NEW] [pnpm-workspace.yaml](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/pnpm-workspace.yaml)
#### [NEW] [turbo.json](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/turbo.json)
#### [NEW] [tsconfig.base.json](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/tsconfig.base.json)
#### [NEW] [.gitignore](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/.gitignore)
#### [NEW] [.env.example](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/.env.example)

- Configure **`pnpm` workspaces + Turborepo** covering `packages/*` and `apps/*`.
- Root scripts:
  - `pnpm test` — runs Vitest across `packages/shared` (and extension unit tests).
  - `pnpm typecheck` & `pnpm lint` — runs across all workspaces.
  - `pnpm dev:ext` — launches WXT Chrome MV3 HMR dev server (`localhost`).
  - `pnpm dev:mobile` — launches Expo Dev Client Metro bundler (`localhost:8081`).
  - `pnpm sync:memes` — copies `assets/memes/*.webp` into `apps/extension/public/memes/` and `apps/mobile/assets/memes/`.
- `.gitignore` explicitly excludes `.env`, `.env.local`, `apps/mobile/android/app/google-services.json`, `*.jks`, `*.keystore`, `apps/extension/.output`, `apps/extension/.wxt`, `node_modules`.

---

### Component 2: Shared Core Package (`packages/shared`)

Pure, side-effect-free TypeScript consumed identically by `apps/mobile`, `apps/extension`, and Edge Function tests.

```text
packages/shared/src/
├── tokens.ts           # Pop-Zine Neo-Brutalism tokens (colors, borders, shadows, radii, fonts, timing)
├── constants.ts        # Bounds, 5 preset excuses, 10 mediaKey manifest, 6 copy presets, chat templates
├── schemas.ts          # Zod schemas & TS interfaces mirroring Postgres tables and RPC payloads
├── budget.ts           # Group weekly cap, Monday 0–25% shrink ratchet (50% floor), pass clamping, refunds
├── voting.ts           # 3-tier governance, ⌊N/2⌋ + 1 majority, dynamic N, concurrency & 7d leave rules
├── sandClockLayout.ts  # Deterministic zero-bounce/zero-overlap orb stacking solver + tap hit-testing
├── stats.ts            # Today/Week/Month/All-Time sorting (least-to-most used) & streak calculators
└── supabaseClient.ts   # Typed Supabase factory + Realtime channel subscription helpers
```

#### [NEW] `packages/shared/src/tokens.ts` & `constants.ts`
- **Color Governance (60/30/10):** `#FAF7EE` canvas, `#FFFDF7` card, `#EAE4D3` muted, `#1E152A` ink/stroke/shadow, `#5C5468` muted text, `#FF5C00` Electric Tangerine, `#00C2FF` Acid Sky, `#10B981` Mint, `#F59E0B` Marigold, `#EF4444` Crimson, plus the exact **8-swatch Member Identity Palette**.
- **Motion & Geometry:** `90ms ease-out` press-down (`translate(3,3)`), `180ms cubic-bezier(0.2, 0.9, 0.3, 1)` sheets, `140ms` active tab snap, `160ms` clock tap ripple, `10_000ms` continuous hold (`1_000ms` haptic tick interval), `2.5px` / `2px` / `1.5px` strokes.
- **Exact Bounds & Copy:** `MIN_DAILY_LIMIT = 1800`, `MAX_DAILY_LIMIT = 14400`, `MIN_PASS = 60`, `MAX_PASS = 1200`, `SAFETY_FLOOR = 300`, `MAX_CUSTOM_NOTES = 9`, `MAX_NOTE_CHARS = 120`, `FOCUS_REQUEST_TTL_MS = 1800_000`, `LEAVE_INACTIVITY_DAYS = 7`, `SOLO_GROUP_DISBAND_DAYS = 7`, the 5 preset excuses (`quick_dm`, `work_school`, `looking_up`, `catch_up`, `just_bored`), the 10 `mediaKey` identifiers (`01_zuck_smile` … `10_cat_stare`), and all chat system microcopy templates from [SOCIAL_AND_COPY.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/SOCIAL_AND_COPY.md#L55-L61).

#### [NEW] `packages/shared/src/budget.ts`
```typescript
export function computeGroupWeeklyCapSeconds(
  dailyCapsSeconds: number[],
  groupCapPercent: number // 50..80
): number {
  const combinedWeekly = dailyCapsSeconds.reduce((sum, d) => sum + d * 7, 0);
  return Math.round((groupCapPercent / 100) * combinedWeekly);
}

export function computeMondayRatchet(
  currentDailySeconds: number,
  startingDailySeconds: number,
  priorWeekRemainingPersonalSeconds: number,
  priorWeekAllowanceSeconds: number,
  ratchetPercent: number // 0..25
): number {
  const floor = Math.max(900, Math.round(startingDailySeconds * 0.5)); // 50% floor (min 15m)
  if (priorWeekRemainingPersonalSeconds <= 0 || ratchetPercent <= 0) {
    return currentDailySeconds;
  }
  const unusedRatio = Math.min(1, priorWeekRemainingPersonalSeconds / Math.max(1, priorWeekAllowanceSeconds));
  const shrinkFraction = (ratchetPercent / 100) * unusedRatio;
  const nextDaily = Math.round(currentDailySeconds * (1 - shrinkFraction));
  return Math.max(floor, nextDaily);
}
```
- Also implements `clampPassSeconds(requested, personalRemaining, groupRemaining)` (`60..1200`, or `null` if `< 60`), `computeEarlyStopRefund(plannedSeconds, startedAtIso, stoppedAtIso)`, Focus-Hour schedule window evaluation (`isInFocusHours(now, timezone, schedules)` & `getActiveFocusWindowEnd`), and `selectBlockScreenItem(toneMode, customNotes, rng)`.

#### [NEW] `packages/shared/src/voting.ts`
- `majorityThreshold(memberCount) => Math.floor(memberCount / 2) + 1`.
- Evaluates request resolution (`evaluateVoteStatus(request, responses, memberCount, nowIso)`):
  - Tier 2 (`1` approval): any single `'approve'` from a non-requester resolves `'approved'` immediately.
  - Tier 3 (`⌊N/2⌋ + 1`): requester counts as `1` `'approve'` automatically; once `yesCount >= majorityThreshold(N)` → `'approved'`; once `noCount > N - majorityThreshold(N)` (majority impossible) → `'rejected'` (explicitly blocks 7-day auto-leave!).
  - Leave-group requests with `responses.length === 0` (excluding requester auto-vote) after 7 days → `'auto_completed'`.

#### [NEW] `packages/shared/src/sandClockLayout.ts`
- Deterministic circle-stacking solver shared by both **Skia** (`apps/mobile`) and **HTML5 Canvas/SVG** (`apps/extension`):
  - Maps `duration_seconds` (`60..1200`) to normalized orb radius `r`.
  - Constrained hourglass bottom-bulb polygon/curve geometry.
  - Iterative zero-bounce (`restitution = 0.0`) gravity & relaxation solver clamping every `(orb_i, orb_j)` and `(orb_i, wall)` distance so **orbs never overlap, jitter, or bounce**.
  - Computes smooth vertical landing column (`x_target, y_target`) for any newly settling orb, plus `hitTestOrb(x, y, layout)` for tap-to-inspect (`[Member Name] • [Duration]`).

#### [NEW] `packages/shared/src/stats.ts` & `test/*.test.ts`
- Aggregates `session_orbs` across `today`, `week`, `month`, and `all` in user/group timezone and ranks members least-to-most used.
- Full Vitest suite covering every boundary condition (`30m–4h`, `50%` ratchet floor, `N=1..10` `⌊N/2⌋+1` voting + dynamic `N`, rejected leave vs 7d inactive leave, zero-overlap orb coordinates).

---

### Component 3: Supabase Backend, Schema, RLS & Edge Functions (`supabase/`)

#### [NEW] [0001_initial_schema.sql](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/supabase/migrations/0001_initial_schema.sql)
Creates all 10+ tables defined in [ARCHITECTURE_AND_PRIVACY.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/ARCHITECTURE_AND_PRIVACY.md#L55-L152) (with `users.focus_hours` removed):
- `users`, `user_private_settings` (incl. `unlocked_swap_credits`), `user_notes` (plus trigger enforcing `COUNT(*) <= 9` per `recipient_id` and `char_length(body) <= 120`), `groups`, `group_members` (`user_id` PK enforces 1-group-max), `passes` (with partial unique index `CREATE UNIQUE INDEX passes_one_active_per_user ON passes(user_id) WHERE status = 'active'`), `session_orbs`, `chat_events`, `vote_requests` (with partial unique index enforcing max 1 pending `leave_group` vote per group), `vote_responses`, `device_tokens`.
- Trigger on `auth.users` insert or onboarding RPC to initialize default `users` + `user_private_settings` rows safely.

#### [NEW] [0002_rls_policies.sql](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/supabase/migrations/0002_rls_policies.sql)
- Enables RLS on all tables.
- Helper `SECURITY DEFINER` function `current_user_group_id()` for clean same-group membership checks without recursive RLS loops.
- Strict self-only policies on `user_private_settings` (`auth.uid() = user_id`), recipient-only read/delete on `user_notes` (`auth.uid() = recipient_id`), same-group read on `groups`, `group_members`, `passes`, `session_orbs`, `chat_events`, `vote_requests`, `vote_responses`, and strict self-only on `device_tokens`.
- Blocks direct client `UPDATE` on budget/streak/cap/blocked-list columns (`REVOKE UPDATE (personal_remaining_seconds, daily_limit_seconds, personal_streak, ...) ON users FROM authenticated` and `user_private_settings`) so mutations happen exclusively via atomic RPCs.

#### [NEW] [0003_rpcs_and_cron.sql](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/supabase/migrations/0003_rpcs_and_cron.sql)
All mutations execute atomically inside Postgres transactions with `SELECT ... FOR UPDATE`:
1. `ensure_rollovers(p_user_id, p_group_id)`:
   - Checks user local date (`now() AT TIME ZONE users.timezone`): if past `personal_reset_date`, updates `personal_streak`, resets `personal_remaining_seconds = daily_limit_seconds`, updates `personal_reset_date`.
   - Checks group Monday date (`date_trunc('week', now() AT TIME ZONE groups.timezone)::date`): if new week, evaluates `group_streak`, applies `0%–25%` shrink ratchet per member (respecting 50% floor), recomputes `group_weekly_cap_seconds` and resets `group_remaining_seconds`.
2. `complete_onboarding(...)`, `create_group(...)`, `join_group(p_invite_code)`, `rotate_invite_code(p_group_id)`.
3. `start_pass(p_planned_seconds, p_excuse_type, p_excuse_text)`:
   - Calls `ensure_rollovers`, checks no active pass exists, verifies `group_focus_hours` are not currently active (unless triggered by an approved `focus_unlock`), verifies `min(personal_remaining_seconds, group_remaining_seconds) >= p_planned_seconds`, deducts from both clocks, inserts `passes` (`status='active'`), inserts silent `unlock_log` in `chat_events`.
4. `stop_pass_early(p_pass_id)` & `finalize_expired_passes()`:
   - Computes `actual_seconds = GREATEST(1, EXTRACT(EPOCH FROM (now() - started_at))::int)`, refunds `planned_seconds - actual_seconds` to `users` and `groups` (clamped to current cap), sets pass status, and inserts `session_orbs` with `actual_seconds`.
5. `use_safety_floor()`:
   - Checks `floor_used_date IS DISTINCT FROM local_today`, updates `floor_used_date = local_today`, returns `{ expires_at: now() + 5m }`—zero clock deduction, zero orb, zero `chat_events`.
6. `add_blocked_items(...)`, `update_solo_blocked_items(...)`, `consume_app_swap(...)`.
7. `apply_tier1_tightening(...)`, `create_vote_request(...)`, `cast_vote(p_request_id, p_decision)`, `handle_uninstall(p_user_id)`:
   - Inserts requester's auto-`'approve'` into `vote_responses` upon request creation.
   - Evaluates Tier 2 (`1` approval) or Tier 3 (`⌊N/2⌋ + 1`) immediately on every `cast_vote`; executes approved action (`focus_unlock` auto-starts pass, `app_swap` increments `unlocked_swap_credits` for private client swap, `raise_personal_cap` updates `daily_limit_seconds`, `group_loosen` updates `groups`, `leave_group` removes member & rotates `invite_code`).
   - Recalculates open votes dynamically if `N` shrinks on leave/uninstall.
8. `add_user_note(...)`, `delete_user_note(...)`.
9. **`pg_cron` scheduled jobs:**
   - Every 1 min: `finalize_expired_passes()` + expire `focus_unlock` requests > 30m or past Focus Hours end (`status = 'rejected'`).
   - Daily: auto-complete `leave_group` requests with 0 non-requester responses for 7 days; auto-disband groups with `1` member for 7 consecutive days; invoke `check-device-health` Edge Function via `pg_net`.

#### [NEW] `supabase/functions/send-push/index.ts` & `check-device-health/index.ts`
- **`send-push`:** Signs short-lived OAuth2 JWT from `FCM_SERVICE_ACCOUNT_JSON` and calls **FCM HTTP v1** (`https://fcm.googleapis.com/v1/projects/<project>/messages:send`) for Focus-Hour requests, Vote cards, Uninstall notices, and optional muteable chat pings. Includes `APNs` HTTP/2 provider interface ready for post-MVP iOS.
- **`check-device-health`:** Triggered daily via `pg_cron`; sends silent data-only FCM pings (`android.priority = 'normal'`, empty notification block) to all `device_tokens` of grouped users. If FCM responds `UNREGISTERED` (and user has no fresh rotated token registered within the same check window), invokes `handle_uninstall(user_id)` which deletes the `group_members` row (preserving all `users`, `user_private_settings`, `user_notes`), rotates `groups.invite_code`, posts `system_notice`, and triggers `send-push` to remaining group members.

---

### Component 4: Bundled Local Meme Assets (`assets/memes/`)

#### [NEW] `assets/memes/01_zuck_smile.webp` … `10_cat_stare.webp` & `scripts/sync-memes.mjs`
- Package lightweight (`40–80KB` each) square/4:3 WebP images matching the exact 10 `mediaKey` entries in [DESIGN_AND_UI.md](file:///Users/hassanmetwally/Developer/Agentic_Projects/Passion_Projects/grain/docs/DESIGN_AND_UI.md#L186-L197).
- Shared/copied into both `apps/extension/public/memes/` and `apps/mobile/assets/memes/` at build time so Block Screens work instantaneously with zero external image network calls.

---

### Component 5: Chromium MV3 Browser Extension (`apps/extension`)

Built with **WXT + React + Vite** targeting `chrome-mv3` (and WXT config prepared for `safari-mv3` later). Runs a local `localhost` HMR dev server for fast UI iteration.

```text
apps/extension/
├── wxt.config.ts
├── entrypoints/
│   ├── background.ts          # Google PKCE auth, Realtime sync, declarativeNetRequest rules, alarms
│   ├── block/
│   │   ├── index.html         # Full-tab 100vw×100vh block page (block.html)
│   │   └── App.tsx            # 3-zone BlockScreenItem + 5-Min Full-Color Floor countdown + redirect
│   └── popup/
│       ├── index.html         # 380×640px phone-sized popup shell
│       └── App.tsx            # 4-Tab router, Onboarding wizard, Settings, Unlock Sheet
└── components/
    ├── SandClockCanvas.tsx    # HTML5 Canvas/SVG Sand Clock driven by packages/shared/sandClockLayout
    ├── TabPersonalClock.tsx   # Tab 1 + Top-right own avatar Settings trigger + Stop Early banner
    ├── TabGroupClock.tsx      # Tab 2 + Top Member Avatar Strip + Member Inspection Sheet + Solo Create/Join
    ├── TabGroupChat.tsx       # Tab 3 + Silent unlock pills + Interactive Yes/No Vote Cards + Composer
    ├── TabStatistics.tsx      # Tab 4 + Segmented timeframe pills + Streak cards + Ranked fill-bar cards
    ├── SettingsView.tsx       # Profile/8-swatch color, Daily Limit, Roast/Supportive, Domains, Notes (X/9), Group Rules
    ├── UnlockPassSheet.tsx    # Side-by-side live-animated dual clocks, 1m–20m Acid Sky slider, 5 excuses + 120-char input
    └── OnboardingWizard.tsx   # 8-step Pop-Zine wizard (Google Sign-In → Name/Color → 3-beat How It Works → 2s demo → Limit → Tone → Domains)
```

- **Domain Blocking & Redirect Flow (`background.ts`):**
  - Syncs `user_private_settings.blocked_domains` and active `passes` / 5-min `floorExpiresAt` into `chrome.storage.local` + `chrome.declarativeNetRequest.updateDynamicRules`.
  - When locked: `declarativeNetRequest` redirects `main_frame` requests for any blocked domain to `chrome-extension://<id>/block.html?target=<encodedUrl>`.
  - When a pass or 5-min Safety Floor starts: removes/updates dynamic rules and sets a `chrome.alarms` timer for `expires_at`; when the alarm fires (or `Stop Early` is clicked), rules snap back immediately and active tabs matching blocked domains reload into `block.html`.
  - **Permissions:** Only `declarativeNetRequest`, `declarativeNetRequestWithHostAccess`, `storage`, `alarms`, `identity`. **Zero** `notifications`, `history`, `tabs`, or `<all_urls>` content scripts.
  - **Incognito Nudge:** Calls `chrome.extension.isAllowedIncognitoAccess()`; if `false`, displays a dismissible `#F59E0B` top strip prompting the user to enable *"Allow in Incognito"*.

---

### Component 6: Android Mobile App (`apps/mobile`)

Built with **React Native (Expo Dev Client)** + **React Native Skia** (`@shopify/react-native-skia`) + **Reanimated** + a thin **Kotlin Expo Native Module** (`modules/grain-shield`).

```text
apps/mobile/
├── app.json / app.config.ts   # Package com.grain.app, Android permissions, plugins
├── src/
│   ├── components/
│   │   ├── SkiaSandClock.tsx  # 60–120fps Skia hourglass, stipple grain shader, 160ms ripple, 10s outline sweep + 1s haptics, stacked orbs
│   │   ├── BlockScreenCard.tsx# Reusable 3-zone Pop-Zine BlockScreenItem (shared across RN & Native Overlay)
│   │   └── ...                # Tab 1–4 screens, SettingsView, UnlockPassSheet, 8-step Onboarding (incl. OS notification rationale)
│   ├── services/
│   │   ├── auth.ts            # Native Google Sign-In → Supabase signInWithIdToken
│   │   ├── push.ts            # FCM token sync to device_tokens + foreground/background notification routing
│   │   └── shieldBridge.ts    # Typed JS wrapper around native GrainShieldModule
└── modules/grain-shield/
    ├── android/src/main/java/com/grain/shield/
    │   ├── GrainShieldModule.kt      # Sync blocked packages, active pass expiry, floor expiry, permission checks
    │   ├── UsageMonitorService.kt    # Foreground service (only active while screen ON) polling UsageStatsManager every 500ms
    │   └── BlockOverlayManager.kt    # SYSTEM_ALERT_WINDOW full-screen Pop-Zine Block Screen overlay + 5m Floor + Open Grain deep link
    └── ios/
        └── README.md                 # Post-MVP stub for FamilyControls / ManagedSettings / DeviceActivity
```

- **Android Shielding & Minimal-Permission Enforcement:**
  - Uses **`PACKAGE_USAGE_STATS`** (`UsageStatsManager.queryEvents`) + **`SYSTEM_ALERT_WINDOW`** (`WindowManager` full-screen overlay) + **`POST_NOTIFICATIONS`** (`FCM`). Explicitly **no** `AccessibilityService`, Location, Contacts, Camera, Mic, or Storage permissions.
  - Foreground monitor runs a lightweight 500ms loop **only while `PowerManager.isInteractive` is true** (pauses via screen-off `BroadcastReceiver` to minimize battery impact).
  - When a blocked package enters the foreground and no active pass / 5-min Safety Floor covers `now`, `BlockOverlayManager` launches the full-screen 3-zone `BlockScreenItem` overlay (with bundled meme, centered quote + attribution, `5-Minute Safety Floor` button, and `Open Grain` deep link into Tab 2/Tab 1).
  - **Tapping `5-Minute Safety Floor`:** Calls `use_safety_floor()` (or verifies online session), closes the overlay for 5:00 with a subtle full-color countdown pill, and snaps the overlay back immediately when `0:00` hits.

---

## Verification Plan

### Automated Tests (`pnpm test` / `pnpm typecheck` / `pnpm lint`)
1. **`packages/shared` Unit Tests (Vitest):**
   - `budget.test.ts`: Verify `30m–4h` clamping, `50%–80%` group weekly cap math, Monday `0%–25%` shrink ratchet + `50%` hard floor, manual cap asymmetry, and early-stop refund precision.
   - `voting.test.ts`: Verify `⌊N/2⌋ + 1` for `N = 1..10`, requester auto-`Yes`, dynamic `N` recalculation mid-vote, Focus-Hour 30m/focus-end expiry, explicit-reject leave blocking, 7d zero-response auto-leave, and `9/9` note cap enforcement.
   - `sandClockLayout.test.ts`: Verify `restitution = 0.0` circle stacking produces `0` orb overlaps and `0` out-of-bounds orbs across 1–100 sessions.
   - `stats.test.ts`: Verify Today/Week/Month/All-Time windows, least-to-most sorting, and streak calculations.
2. **Supabase Backend Verification:**
   - Verify SQL migrations & Edge Functions cleanly, and when live `$0` Supabase credentials are wired, apply migrations (`npx supabase db push`) and run a Node/Vitest integration script against the free-tier dev Supabase project verifying RLS isolation (`user_private_settings` unreadable by groupmate, single-active-pass unique index rejects concurrent starts, `use_safety_floor` rejects 2nd daily call, `cast_vote` resolves atomically).
3. **Extension Automated Check:**
   - Build `apps/extension` (`chrome-mv3`) and run a Playwright smoke test loading the built `apps/extension` MV3 bundle, opening `block.html` and the `380×640px` popup, and verifying no console errors.

### Continuous Manual Testing Workflow (Physical Android Phone + Chrome Extension)
Once built, you will use this exact repeatable loop for testing every version:

1. **Chrome Extension (Instant `localhost` HMR Reload):**
   - Run `pnpm dev:ext` in terminal.
   - Open `chrome://extensions` → enable **Developer mode** → click **Load unpacked** → select `apps/extension/.output/chrome-mv3-dev` (once). Click **Details → Allow in Incognito** to test private mode.
   - Any UI/React/CSS edit hot-reloads automatically; click the extension's refresh icon only when `background.ts` changes.
2. **Physical Android Phone (Expo Dev Client + `localhost:8081` HMR):**
   - Connect phone via USB with **Developer Options → USB Debugging** enabled.
   - Run `adb reverse tcp:8081 tcp:8081` so the phone hits your Mac's `localhost:8081` Metro server.
   - Install the native Dev Client APK once (and re-run only when Kotlin native code or `google-services.json` / packages change): open `apps/mobile/android` in Android Studio or run `pnpm --filter @grain/mobile android`.
   - For daily UI/design/JS testing, run `pnpm dev:mobile` — edits appear instantly via Fast Refresh on your physical phone while talking live to the `$0` Supabase Cloud backend!
   - For away-from-laptop real-world testing with friends, build a standalone debug/release APK (`cd apps/mobile/android && ./gradlew assembleRelease` or EAS local build) and install via `adb install`.
3. **End-to-End Cross-Device Smoke Checklist (2 Google Accounts: Phone + Chrome):**
   - [ ] Sign in with Google on Chrome Extension & Android → verify avatar imports, name/color chosen, and `user_private_settings` blocked domains/notes sync between both.
   - [ ] Create a group on Phone → join via invite code on Chrome → verify Top Member Avatar Strip shows friend cleanly on Tab 2 and invite code rotates when someone leaves.
   - [ ] Open blocked domain in Chrome (`block.html` full-tab Pop-Zine screen) & blocked app on Android (`SYSTEM_ALERT_WINDOW` overlay) → verify random draw from 12-item pool (3 presets + up to 9 notes) + 10 bundled memes.
   - [ ] Hold the Sand Clock itself for `10.0s` (test early release `<10s` snap-back first) → drag `1m–20m` slider watching side-by-side Personal & Group sandfall drain → pick 1 of 5 excuses → verify silent `unlock_log` in Tab 3 (zero push notification) and both devices respect the active pass & block concurrent second passes.
   - [ ] Tap **Stop Early** → verify unused seconds refund to both clocks and orb size matches `actual_seconds`.
   - [ ] Trigger **5-Minute Safety Floor** → verify full color, `4:59` countdown, hard re-lock at `0:00`, zero chat log, and disabled `"USED TODAY"` button on 2nd attempt.
   - [ ] Trigger **Focus Hours** request → verify FCM push arrives on Phone, 1 approval unlocks pass, and `9/9` note cap rejects a 10th note politely.
