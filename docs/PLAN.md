# Living Product & Architecture Plan

*Last updated: Prompt 2 — Sand Clock, Default-Locked Flow & Privacy Model*

> **Note:** Ideation phase only — no application code will be written until Round 2+ decisions are finalized.

## Phase 0: Ideation & Product Definition (In Progress)
- [ ] **Identity & Naming:** Compare `Leash` against sand-clock name candidates; rename local folder & GitHub repo once finalized.
- [~] **Core Time-Budget Model:**
  - *Drafted:* Personal Daily + Group Shared Pool + 1x/day 5-min grayscale floor + 0–25% weekly shrink ratchet.
  - *Next:* Finalize rolling 7-day vs. fixed weekly alignment and anti-free-rider fairness rules.
- [x] **Group Governance:** No admins; majority vote to loosen rules, unilateral permission to harden rules; contextual approval requests only during protected windows (not when budget = 0).
- [~] **Intervention Engine:**
  - *Decided:* Default-locked (hold-to-unlock), Roast/Supportive screens + friend-planted notes, forced grayscale on 5-min floor.
  - *Next:* Finalize session duration mechanics (fixed pass vs. open stopwatch) and browser block-page UX.
- [x] **Cross-Device Scope:** iOS + Android mobile apps + Chromium & Safari browser extension (no macOS native companion). Double-counting accepted for simplicity.
- [x] **UI/UX & Visualization:** Sand Clock (top remaining, falling grains, bottom tap-to-inspect session orbs; Personal vs. Group toggle; tilt physics deferred to future backlog).

## Phase 1: Technical Architecture (Upcoming)
- [ ] **Privacy-Minimal Sync Design:** Timestamped session/lease protocol (avoiding fragile 1-min delta drift) with zero URL/app-name logging on server.
- [ ] **Mobile Enforcement:** iOS (`FamilyControls` / `ManagedSettings` / `DeviceActivity`) & Android (`UsageStatsManager` / `AccessibilityService` / Overlay).
- [ ] **Browser Extension:** Manifest V3 (Chromium) + Safari Web Extension with declarative/tab blocking, hold-to-unlock page, and CSS grayscale filter for 5-min floor.
- [ ] **Backend & Self-Hosting:** Lightweight open-source sync server (e.g., Supabase / PocketBase / lightweight Go or Node+SQLite) + MIT/AGPL license decision.

## Phase 2: MVP Implementation (Future)
- *TBD after Phase 0 & Phase 1.*
