# Living Product & Architecture Plan — Grain

*Last updated: Prompt 3*

> **Note:** Ideation phase only — no application code will be written until Round 3 confirms remaining edge cases.

## Phase 0: Ideation & Product Definition (Finalizing)
- [x] **Identity & Naming:** Named **Grain** (`Aetios2009/grain`).
- [~] **Core Time-Budget Model:**
  - *Locked:* Personal Daily Goal + Monday-resetting Group Weekly Cap (`50%–80%` slider) + `0%–25%` personal weekly shrink ratchet (50% floor) + no anti-free-rider cap + 1x/day 5-min full-color untracked floor.
  - *Finalizing in Round 3:* Exact onboarding min/max daily goal thresholds.
- [~] **Group Governance & Social Mechanics:**
  - *Locked:* No admins, no separate friends list; unilateral hardening; Focus Hours requests; blocked-app removal/swap requires approval.
  - *Finalizing in Round 3:* Confirm 1-person vs. majority vote split; unlock notifications/streaks/invite-leave flow.
- [~] **Intervention & Messaging:**
  - *Locked:* Default-locked, 1–2m default session, >5–10s hold-to-unlock, dual Sand Clock preview, early-stop refund, 3 equal-weight block message pools.
  - *Finalizing in Round 3:* Approve 3 Roast + 3 Supportive preset screens.
- [x] **Cross-Device & Cost Model:** iOS + Android + Chromium/Safari Web Extensions; double-counting accepted; $0 Supabase Free Tier (no self-hosting).

## Phase 1: Technical Architecture (Next After Ideation Sign-Off)
- [ ] **Monorepo & Shared Core:** TypeScript shared math/schema package + Supabase schema & RLS rules.
- [ ] **Mobile App (iOS + Android):** Sand Clock Canvas/Skia animation + native blocking (`FamilyControls`/`ManagedSettings` on iOS; `UsageStats` + `AccessibilityService` on Android).
- [ ] **Browser Extension (Chromium + Safari):** MV3 + Safari Web Extension with block page, Sand Clock preview, hold-to-unlock, and Incognito support.
- [ ] **Sync & Ephemeral Relay:** Timestamped session passes + local-saved group note delivery.

## Phase 2: MVP Implementation (Future)
- *TBD after Phase 1 Architecture Plan is approved.*
