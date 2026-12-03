# Technical Architecture, Sync & Privacy Specification

This file is the single source of truth for **Grain's $0 backend stack, Google Sign-In cloud sync, privacy/minimal-intrusion boundaries, objective uninstall detection, and mobile/browser enforcement platforms**.

---

## 1. $0 Hosted Stack & Account Sync

- **Backend Platform:** **Supabase Free Tier** (`$0/month` — 50,000 MAU, 500 MB Postgres, Realtime subscriptions, Auth, Edge Functions; zero self-hosting and trivial for open-source contributors to clone).
- **Authentication:** **Google Sign-In** (Supabase OAuth) shared across iOS, Android, Chromium, and Safari.
- **Cross-Device Account Sync (No Device-Local Silos):**
  - **Everything personal—settings, blocked apps/domains list, tone mode, Focus Hours, and the up-to-9 saved custom notes—saves directly to the user's Google-authenticated Supabase account** (protected by strict per-user Row-Level Security / encrypted user-owned rows).
  - **Result:** Signing into Google on the mobile app and the desktop browser extension immediately syncs your blocked domains, notes, and live dual-clock balances without local-only dead ends.

---

## 2. Privacy & Minimal-Intrusion Boundary

Grain enforces strict **minimum-necessary data collection**:

| Data Category | Visibility / Access | Notes |
|---|---|---|
| **Blocked app bundle IDs & website domains** | **Private to User Only** (RLS-locked / encrypted in user account) | Never readable by group members; app-swap requests never expose app names |
| **Personal & group-received notes (up to 9)** | **Private to Recipient** (stored in recipient's account row) | Sender chooses `Name` or `Anonymous` attribution; recipient can delete anytime |
| **Timers & active pass timestamps** | **User + Group Clock Sync** | Stores `started_at`, `planned_seconds`, `ended_at` (no app/URL attached) |
| **Session orbs (`user_id, color, duration_seconds`)** | **Group Visible** | Lets any group member tap an orb to see session length without knowing *which* app/site |
| **Group chat, excuses, requests, votes, streaks, stats** | **Group Visible** | Powers Tab 2, Tab 3, and Tab 4 |
| **Browsing history / app switch telemetry** | **Never Collected** | Zero background URL/app surveillance |

---

## 3. Objective Uninstall & Tamper Detection

Because iOS and Android do not emit a direct webhook when a user deletes an app, Grain avoids arbitrary inactivity timers *(explicitly **no** 48-hour inactivity kick)* and instead relies on **objective platform signals** with minimal privacy footprint:

1. **Silent Push-Token Health Check (`APNs` / `FCM`):**
   - A scheduled daily silent/invisible push check verifies registered device tokens without querying user activity.
   - When `APNs` returns `Unregistered` / `BadDeviceToken` or `FCM` returns `UNREGISTERED`, the platform has objectively confirmed the app was uninstalled or notifications/app registration were revoked.
2. **OS Enforcement Permission Checks:**
   - The mobile app and extension verify native blocking authorization (`FamilyControls` on iOS, `UsageStats`/`Accessibility` on Android, extension permissions in browser) on foreground/heartbeat events.
3. **Automated Accountability Response:**
   - Upon an objective uninstall signal, a Supabase Edge Function automatically:
     1. Removes the member from the group.
     2. Rotates the group's invite code.
     3. Posts a system notice in Group Chat and sends a push notification to all remaining members.

*(Engineering note for implementation: handle `APNs` token rotation cleanly so normal token refreshes update the stored token rather than triggering false positives.)*

---

## 4. Client Platform Specs

### A. Mobile App (`apps/mobile`)
- **Targets:** iOS & Android with strict Snitch-level native shielding.
- **iOS:** `FamilyControls`, `ManagedSettings`, and `DeviceActivity` (apps stay shielded by default; timed unlock passes temporarily lift the shield for `planned_seconds` and snap it shut at expiry or "Stop Early").
- **Android:** `UsageStats` + `AccessibilityService` + system block overlay.
- **Permission Discipline:** Request only the minimum permissions strictly required for shielding and request-approval push notifications.

### B. Browser Extension (`apps/extension`)
- **Targets:** **Chromium (MV3)** and **Safari Web Extension** (installable as unpacked/developer extensions first for fast group rollout; **no** macOS system menu-bar daemon).
- **Incognito / Private Mode:** Enforces domain blocking in Incognito/Private windows once the user enables the browser's *"Allow in Incognito"* toggle.
- **UI:** Renders the exact 4-tab phone-sized UI (`~380×640px`) in the extension popup / corner overlay, synced via the user's Google login.
