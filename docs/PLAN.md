# Living Product & Architecture Plan — Grain

*Last updated: Prompt 3 (Round 3)*

> **Note:** Ideation phase — no application code will be written until the final Round 3 pushbacks are resolved.

## Phase 0: Ideation & Product Definition (Final Round)
- [x] **Identity & Naming:** **Grain** (`Aetios2009/grain`), Google Sign-In + `$0` Supabase Free Tier.
- [x] **4-Tab App + Phone-Sized Extension:** Personal Clock (+ Settings), Group Clock (+ member clocks/notes), Group Chat, Statistics (Group or Solo fallback).
- [x] **Onboarding & Math:** "How It Works" + unlock demo + single daily limit (`30m–4h`), Roast/Supportive mode, Monday Group Cap (`50%–80%`), `0%–25%` Monday ratchet (50% floor), 1x/day untracked 5-min full-color floor, Personal + Group streaks.
- [x] **Unlock & Messaging Flow:** 10s hold → `1m–20m` slider + dual sandfall preview → 5 preset excuses → silent chat log + early refund; Standard Block Screen class with center text + preset images (incl. Zuckerberg meme); max note cap + signed/anonymous toggle + delete anytime.
- [ ] **Round 3 Final Checks:**
  - Resolve 1-person vs. majority ambiguity for app swaps & personal loosening.
  - Confirm phone↔extension sync for blocked domains/notes via Google account.
  - Confirm dead-group leave fallback & 48h/push-token uninstall detection.
  - Approve the 5 preset excuses & max note cap (e.g., `25`).

## Phase 1: Technical Architecture (Next)
- [ ] Shared TypeScript core (`packages/shared`): budget math, Monday ratchet, pass state machine, stats aggregation.
- [ ] Supabase Free Tier schema, Google OAuth, RLS policies, push notifications (`APNs`/`FCM`), and uninstall-detection Edge Function.
- [ ] Mobile App (`apps/mobile`): iOS `FamilyControls`/`ManagedSettings` + Android `UsageStats`/`AccessibilityService` + animated Sand Clock & tap-to-inspect orbs.
- [ ] Browser Extension (`apps/extension`): Chromium MV3 + Safari Web Extension mirroring the 4-tab phone UI in a compact corner view.

## Phase 2: MVP Implementation (Future)
- *Starts after Phase 1 Architecture Plan is reviewed and approved.*
