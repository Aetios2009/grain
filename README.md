# Grain

> **Phase 0 Ideation: Complete & Locked** — Ready for Design, Architecture, and Implementation threads.

**Grain** is an open-source, zero-paywall, privacy-minimal cross-device screen time & group accountability app inspired by [Snitch](https://getsnitch.co.uk/). It pairs a mobile app (**Android** for MVP; **iOS** architecture-ready but deferred post-MVP) with a matching desktop browser extension (**Chromium & Safari**) around a **Sand Clock** metaphor, **default-locked deliberate friction**, and **personal daily + shared Monday-to-Sunday group scarcity**.

---

## Core Design Principles

1. **Default-Locked Friction:** Blocked apps and sites never open freely—every session starts at `1 minute`, requires a physical `10s` hold, a dual-clock drain preview, and an honest excuse.
2. **Psychological Scarcity:** Pairing a personal daily limit (`30m–4h`) with a shared Monday-resetting group tank (`50%–80%` of combined limits) makes every minute visibly affect both you and your group.
3. **Minimal Intrusion & Zero Surveillance:** No paywalls, unlimited blocked apps/sites, and minimal OS permission requests. Specific app names and browsing URLs are never logged or visible to the group.
4. **Free & Simple to Run:** Powered by **$0 Supabase Free Tier** + **Google Sign-In** (zero self-hosting, zero macOS background daemons).

---

## Documentation Structure (Single Source of Truth)

Each document owns one distinct domain with **zero repetition** across files. Open the matching file below when starting a new T3 Code chat:

| File | Scope & Focus | Start Here When Launching a Thread For… |
|---|---|---|
| [docs/DESIGN_AND_UI.md](./docs/DESIGN_AND_UI.md) | Sand Clock animations, 4-tab phone & extension UI parity, top avatar strip, onboarding screens, reusable Block Screen class, 10s hold & slider visuals | **Visual Design, UI/UX Mockups, Component Library & Animations** |
| [docs/MECHANICS_AND_MATH.md](./docs/MECHANICS_AND_MATH.md) | Dual-clock budget formulas, Monday shrink ratchet, unlock pass state machine, early-stop refunds, 5-min safety floor, Focus Hours, 5 preset excuses, streaks & stats | **Shared Core Package (`packages/shared`), Budget Math & State Logic** |
| [docs/SOCIAL_AND_COPY.md](./docs/SOCIAL_AND_COPY.md) | 1-group-max rules, invite codes, 3-tier admin-free voting (`half + 1`), leave/dead-group rules, push notification policy, 12-item note pool (`3` preset + `9` custom), Roast & Supportive copy | **Group Governance, Chat Events, Moderation & Copywriting** |
| [docs/ARCHITECTURE_AND_PRIVACY.md](./docs/ARCHITECTURE_AND_PRIVACY.md) | $0 Supabase Free Tier stack, Google OAuth & cloud sync, privacy/RLS matrix, objective `APNs`/`FCM` uninstall detection, iOS/Android & Chromium/Safari enforcement specs | **Backend Schema, Auth/Sync, Mobile Native Shields & Browser Extension** |
| [docs/ROADMAP.md](./docs/ROADMAP.md) | Build phases (Phase 1 → MVP), Snitch vs. Grain feature delta, and Post-V1 future backlog (e.g., gyroscope sand physics) | **Project Planning, Scoping & Milestone Tracking** |

---

## Planned Monorepo Layout

```text
grain/
├── docs/                  # Locked product, design, math, social & architecture specs
├── packages/
│   └── shared/            # Pure TypeScript budget math, ratchet, state machine & schemas
├── supabase/              # Free-tier Postgres schema, RLS policies & Edge Functions
├── apps/
│   ├── mobile/            # iOS (FamilyControls) & Android (UsageStats/Accessibility) app
│   └── extension/         # Shared WebExtension (Chromium MV3 + Safari) in 4-tab corner UI
└── README.md
```
