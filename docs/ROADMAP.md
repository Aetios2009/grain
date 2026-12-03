# Roadmap, Snitch Comparison & Post-V1 Backlog

This file tracks **Grain's build phases, how Grain improves upon Snitch, and intentionally deferred post-V1 features**.

---

## 1. Grain vs. Snitch — Feature Delta

| Area | Snitch | Grain |
|---|---|---|
| **Core Visual** | Abstract orbs | **Sand Clock (Hourglass)** with top remaining sand, falling grains & tap-to-inspect bottom orbs |
| **Time Scale** | Daily limits + shared pot | **Personal Daily (`30m–4h`) + Fixed Monday Group Weekly (`50%–80%`) + `0%–25%` Weekly Shrink Ratchet** |
| **Relapse Safety** | Beg friends for more time | **1x/day 5-minute full-color untracked safety floor** (zero begging when sand hits `0`) |
| **Unlock Flow** | Hold-to-unlock + excuse | **10s hold → `1m–20m` slider (starts at `1m`) + live dual-clock sandfall preview → 5 preset excuses + Stop Early refund** |
| **Laptop Loophole** | Mobile only | **Chromium & Safari Extension** matching the exact 4-tab phone UI via Google Sign-In |
| **Pricing & Apps** | Free + Pro paywalls | **100% Free & Open Source**, unlimited blocked apps/domains |
| **Block Messages** | Friends' voice notes & roasts | **12-item pool**: `3` Preset (`Roast`/`Supportive` + images) + up to `9` Signed/Anonymous text+emoji notes |
| **Notifications** | Broadcasts unlock activity | **Silent normal unlocks in chat**; push alerts **only** on requests, votes & objective uninstalls |

---

## 2. Build Roadmap

### Phase 0: Ideation & Product Specification — **Complete**
- [x] Finalized brand, 4-tab UI parity, onboarding, dual-clock math, unlock flow, 3-tier voting, 12-item note pool, Google/Supabase sync, and objective uninstall design.

### Phase 1: Visual Design & Shared Architecture — **Complete**
- [x] **Implementation Plan ([docs/IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md)):** End-to-end architecture, dependency order, and verification plan locked.
- [x] **UI / Visual Design (`docs/DESIGN_AND_UI.md`):** Design system, Sand Clock & coalescing orb animations, Standard Block Screen class + Roast/Supportive artwork (incl. Mark Zuckerberg screen), and 4-tab phone/extension wireframes.
- [x] **Shared Core (`packages/shared`, `docs/MECHANICS_AND_MATH.md`):** Pure TypeScript budget math, Monday `0%–25%` ratchet (50% floor), pass state machine, `⌊N/2⌋ + 1` voting logic, and stats aggregators with unit tests.
- [x] **Supabase Schema (`supabase/`, `docs/ARCHITECTURE_AND_PRIVACY.md`):** Postgres tables, strict private-vs-group RLS policies, Google OAuth setup, invite code rotation, and `APNs`/`FCM` uninstall Edge Function.

### Phase 2: Client MVP Implementation *(Built & Locally Verified; Ready for Cloud Wiring & Physical Device Build)*
- [x] **Mobile App (`apps/mobile`):** **Android** (`UsageStats` + `SYSTEM_ALERT_WINDOW`) shielding + 4-tab UI + Skia Sand Clock + FCM push notifications. *(iOS deferred for MVP; React Native & backend remain iOS-ready.)*
- [x] **Browser Extension (`apps/extension`):** Chromium MV3 (and Safari-ready WXT structure) sharing the 4-tab corner view and Google Sign-In session.

### Phase 3: Group Dogfooding & Release
- [ ] Unpacked/TestFlight rollout for initial friend group testing, copy polish, and bug fixes.

---

## 3. Post-V1 Future Backlog (Explicitly Out of Scope for MVP)
- **iOS Client (`FamilyControls` / `ManagedSettings` / `DeviceActivity` + `APNs`):** Deferred from MVP to avoid the `$99/yr` Apple Developer Program gate during free friend-group rollout; backend schema, `APNs` hooks, and React Native layout remain iOS-ready.
- **Gyroscope / Accelerometer Sand Physics:** Tilting the phone causes sand and bottom session orbs inside the Sand Clock to tilt and settle dynamically with gravity.
